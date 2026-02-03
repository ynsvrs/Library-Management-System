const express = require('express');
const router = express.Router();
const Member = require('../models/member');
const { auth, isLibrarian } = require('../middleware/auth');

// SEARCH MEMBERS, Librarian Only
router.get('/search', auth, isLibrarian, async (req, res) => {
  try {
    const searchTerm = req.query.q;
    
    if (!searchTerm || searchTerm.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search term must be at least 2 characters'
      });
    }
    
    // Search by name, email, or ID
    const query = {
      $or: [
        { full_name: { $regex: searchTerm, $options: 'i' } },
        { 'contact_info.email': { $regex: searchTerm, $options: 'i' } }
      ]
    };
    
    // If search term looks like an ObjectId, also search by ID
    if (searchTerm.match(/^[0-9a-fA-F]{24}$/)) {
      query.$or.push({ _id: searchTerm });
    }
    
    const members = await Member.find(query)
      .select('-password')
      .limit(50) // Limit results to 50
      .sort({ 'membership_details.join_date': -1 });
    
    res.json({
      success: true,
      data: members
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error searching members', 
      error: error.message 
    });
  }
});

// GET MEMBER PROFILE endpointtt
router.get('/:id', auth, async (req, res) => {
  try {
    // Authorization: members can only view own profile unless librarian
    if (req.user.role !== 'librarian' && req.user.role !== 'admin') {
      if (req.user._id.toString() !== req.params.id) {
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied. You can only view your own profile.' 
        });
      }
    }
    
    const member = await Member.findById(req.params.id).select('-password');
    
    if (!member) {
      return res.status(404).json({ 
        success: false, 
        message: 'Member not found' 
      });
    }
    
    res.json({
      success: true,
      data: member
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching member', 
      error: error.message 
    });
  }
});

// UPDATE MEMBER, Advanced $set, $push operators endpointtt
router.put('/:id', auth, async (req, res) => {
  try {
    // Authorization check
    if (req.user.role !== 'librarian' && req.user.role !== 'admin') {
      if (req.user._id.toString() !== req.params.id) {
        return res.status(403).json({ 
          success: false, 
          message: 'Access denied. You can only update your own profile.' 
        });
      }
    }
    
    const { full_name, contact_info, membership_details } = req.body;
    
    // Build update object dynamically 
    const updateFields = {};
    
    // Update full name
    if (full_name) {
      updateFields.full_name = full_name;
    }
    
    // Update nested contact_info fields
    if (contact_info) {
      if (contact_info.email !== undefined) {
        // Check if email already exists
        const existingMember = await Member.findOne({ 
          'contact_info.email': contact_info.email,
          _id: { $ne: req.params.id }
        });
        
        if (existingMember) {
          return res.status(400).json({ 
            success: false, 
            message: 'Email already in use' 
          });
        }
        
        updateFields['contact_info.email'] = contact_info.email;
      }
      if (contact_info.phone !== undefined) {
        updateFields['contact_info.phone'] = contact_info.phone;
      }
      if (contact_info.address !== undefined) {
        updateFields['contact_info.address'] = contact_info.address;
      }
    }
    
    // Only librarians can update membership details
    if (membership_details && (req.user.role === 'librarian' || req.user.role === 'admin')) {
      if (membership_details.type !== undefined) {
        updateFields['membership_details.type'] = membership_details.type;
        
        // Update borrowing limit based on new type
        const limits = {
          'Standard': 5,
          'Premium': 10,
          'Student': 5,
          'Senior': 7,
          'Family': 15
        };
        updateFields['membership_details.borrowing_limit'] = limits[membership_details.type] || 5;
      }
      if (membership_details.status !== undefined) {
        updateFields['membership_details.status'] = membership_details.status;
      }
    }
    
    // Update using $set operator
    const member = await Member.findByIdAndUpdate(
      req.params.id,
      { $set: updateFields },
      { new: true, runValidators: true }
    ).select('-password');
    
    if (!member) {
      return res.status(404).json({ 
        success: false, 
        message: 'Member not found' 
      });
    }
    
    res.json({
      success: true,
      message: 'Member updated successfully',
      data: member
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error updating member', 
      error: error.message 
    });
  }
});

// DELETE MEMBER - Librarian Only (Advanced delete with cleanup)
router.delete('/:id', auth, isLibrarian, async (req, res) => {
  try {
    const Borrowing = require('../models/Borrowing');
    
    // Prevent librarian from deleting themselves
    if (req.user._id.toString() === req.params.id) {
      return res.status(400).json({ 
        success: false, 
        message: 'You cannot delete your own account' 
      });
    }
    
    // Check if member exists
    const member = await Member.findById(req.params.id);
    
    if (!member) {
      return res.status(404).json({ 
        success: false, 
        message: 'Member not found' 
      });
    }
    
    // Advanced validation: Check active borrowings
    const activeBorrowings = await Borrowing.countDocuments({
      member_id: req.params.id,
      status: { $in: ['borrowed', 'overdue'] }
    });
    
    if (activeBorrowings > 0) {
      return res.status(400).json({ 
        success: false, 
        message: `Cannot delete member. They have ${activeBorrowings} active borrowing(s). Please ensure all books are returned first.` 
      });
    }
    
    // Delete member
    await Member.findByIdAndDelete(req.params.id);
    
    // Advanced cleanup: Delete all borrowing history
    const deletedBorrowings = await Borrowing.deleteMany({
      member_id: req.params.id,
      status: 'returned'
    });
    
    res.json({
      success: true,
      message: 'Member account deleted successfully',
      data: { 
        id: req.params.id, 
        name: member.full_name,
        cleaned_up_records: deletedBorrowings.deletedCount
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error deleting member', 
      error: error.message 
    });
  }
});

module.exports = router;