const express = require('express');
const router = express.Router();
const Borrowing = require('../models/Borrowing');
const Book = require('../models/book');
const Member = require('../models/member');
const { auth, isLibrarian } = require('../middleware/auth');

// ISSUE BOOK Create borrowing endpointtt
//    Uses: $inc, $push operators
router.post('/', auth, isLibrarian, async (req, res) => {
  try {
    const { book_id, member_id, due_days } = req.body;
    
    // Validation
    if (!book_id || !member_id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide book_id and member_id' 
      });
    }
    
    // Check book exists and available
    const book = await Book.findById(book_id);
    if (!book) {
      return res.status(404).json({ 
        success: false, 
        message: 'Book not found' 
      });
    }
    
    if (book.availability.available_copies <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Book is not available for borrowing' 
      });
    }
    
    // Check member exists and eligible
    const member = await Member.findById(member_id);
    if (!member) {
      return res.status(404).json({ 
        success: false, 
        message: 'Member not found' 
      });
    }
    
    if (member.membership_details.status !== 'active') {
      return res.status(400).json({ 
        success: false, 
        message: 'Member account is not active' 
      });
    }
    
    // Check borrowing limit
    const activeBorrowings = await Borrowing.countDocuments({
      member_id,
      status: 'borrowed'
    });
    
    if (activeBorrowings >= member.membership_details.borrowing_limit) {
      return res.status(400).json({ 
        success: false, 
        message: `Member has reached borrowing limit of ${member.membership_details.borrowing_limit} books` 
      });
    }
    
    // Calculate due date (default 14 days)
    const daysToAdd = due_days || 14;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + daysToAdd);
    
    // Create borrowing record
    const borrowing = new Borrowing({
      book_id,
      member_id,
      borrow_date: new Date(),
      due_date: dueDate,
      status: 'borrowed',
      fine_amount: 0
    });
    
    await borrowing.save();
    
    // Update book availability using $inc operator
    await Book.findByIdAndUpdate(book_id, {
      $inc: { 
        'availability.available_copies': -1,
        'availability.borrowed_copies': 1
      }
    });
    
    // Add to member borrowing history using $push operator
    await Member.findByIdAndUpdate(member_id, {
      $push: {
        borrowing_history: {
          book_title: book.title,
          borrow_date: new Date(),
          return_date: null
        }
      }
    });
    
    // Populate and return
    await borrowing.populate([
      { path: 'book_id', select: 'title isbn category' },
      { path: 'member_id', select: 'full_name contact_info.email' }
    ]);
    
    res.status(201).json({
      success: true,
      message: 'Book issued successfully',
      data: borrowing
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error issuing book', 
      error: error.message 
    });
  }
});

// RETURN BOOK, Update borrowing endpointtt
//    Uses: $set, $inc, positional $ operator
router.put('/:id/return', auth, isLibrarian, async (req, res) => {
  try {
    const borrowing = await Borrowing.findById(req.params.id)
      .populate('book_id', 'title')
      .populate('member_id', 'full_name');
    
    if (!borrowing) {
      return res.status(404).json({ 
        success: false, 
        message: 'Borrowing record not found' 
      });
    }
    
    if (borrowing.status === 'returned') {
      return res.status(400).json({ 
        success: false, 
        message: 'Book already returned' 
      });
    }
    
    const returnDate = new Date();
    let fine = 0;
    let status = 'returned';
    
    // Calculate fine if overdue (500 tenge per day)
    if (returnDate > borrowing.due_date) {
      const daysOverdue = Math.ceil((returnDate - borrowing.due_date) / (1000 * 60 * 60 * 24));
      fine = daysOverdue * 500;
      status = 'overdue';
    }
    
    // Update borrowing using $set operator
    await Borrowing.findByIdAndUpdate(req.params.id, {
      $set: {
        return_date: returnDate,
        status: status,
        fine_amount: fine
      }
    });
    
    // Update book availability using $inc operator
    await Book.findByIdAndUpdate(borrowing.book_id._id, {
      $inc: { 
        'availability.available_copies': 1,
        'availability.borrowed_copies': -1
      }
    });
    
    // Update member history using positional $ operator 
    await Member.findOneAndUpdate(
      { 
        _id: borrowing.member_id._id,
        'borrowing_history.book_title': borrowing.book_id.title,
        'borrowing_history.return_date': null
      },
      {
        $set: {
          'borrowing_history.$.return_date': returnDate
        }
      }
    );
    
    // Get updated borrowing
    const updatedBorrowing = await Borrowing.findById(req.params.id)
      .populate('book_id', 'title isbn')
      .populate('member_id', 'full_name contact_info.email');
    
    res.json({
      success: true,
      message: fine > 0 
        ? `Book returned. Fine: ${fine} tenge for ${Math.ceil((returnDate - borrowing.due_date) / (1000 * 60 * 60 * 24))} days overdue` 
        : 'Book returned successfully',
      data: updatedBorrowing
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error processing return', 
      error: error.message 
    });
  }
});

// GET ALL BORROWINGS For current user or all (if librarian)
// Endpoint for frontend to list borrowings
router.get('/', auth, async (req, res) => {
  try {
    const user = req.user;
    
    // Build query based on role
    let query = {};
    
    // Regular members only see their own borrowings
    if (user.role !== 'librarian' && user.role !== 'admin') {
      query.member_id = user._id;
    }
    
    // Librarians see all borrowings, can filter by status
    const status = req.query.status;
    if (status) {
      query.status = status;
    }
    
    // Get borrowings with population
    const borrowings = await Borrowing.find(query)
      .populate('book_id', 'title isbn category')
      .populate('member_id', 'full_name contact_info.email')
      .sort({ borrow_date: -1 }); // Most recent first
    
    res.json({
      success: true,
      data: borrowings
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching borrowings', 
      error: error.message 
    });
  }
});

// GET STATISTICS, Multi-stage aggregation endpointtt
router.get('/statistics', auth, isLibrarian, async (req, res) => {
  try {
    const statistics = await Borrowing.aggregate([
      // Stage 1: Group by status and count
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          total_fines: { $sum: '$fine_amount' }
        }
      },
      
      // Stage 2: Sort by count descending
      {
        $sort: { count: -1 }
      },
      
      // Stage 3: Reshape output
      {
        $project: {
          _id: 0,
          status: '$_id',
          count: 1,
          total_fines: 1
        }
      }
    ]);
    
    // Additional aggregation: Most borrowed books
    const popularBooks = await Borrowing.aggregate([
      {
        $group: {
          _id: '$book_id',
          borrow_count: { $sum: 1 }
        }
      },
      {
        $sort: { borrow_count: -1 }
      },
      {
        $limit: 5
      },
      {
        $lookup: {
          from: 'books',
          localField: '_id',
          foreignField: '_id',
          as: 'book_details'
        }
      },
      {
        $unwind: '$book_details'
      },
      {
        $project: {
          _id: 0,
          book_id: '$_id',
          book_title: '$book_details.title',
          book_category: '$book_details.category',
          times_borrowed: '$borrow_count'
        }
      }
    ]);
    
    // Additional aggregation: Active members
    const activeMembers = await Borrowing.aggregate([
      {
        $match: { status: 'borrowed' }
      },
      {
        $group: {
          _id: '$member_id',
          active_borrowings: { $sum: 1 }
        }
      },
      {
        $sort: { active_borrowings: -1 }
      },
      {
        $limit: 5
      },
      {
        $lookup: {
          from: 'members',
          localField: '_id',
          foreignField: '_id',
          as: 'member_details'
        }
      },
      {
        $unwind: '$member_details'
      },
      {
        $project: {
          _id: 0,
          member_id: '$_id',
          member_name: '$member_details.full_name',
          active_borrowings: 1
        }
      }
    ]);
    
    // Get total counts
    const totalBooks = await Book.countDocuments();
    const totalMembers = await Member.countDocuments({ 'membership_details.status': 'active' });
    const totalBorrowings = await Borrowing.countDocuments();
    
    res.json({
      success: true,
      data: {
        overview: {
          total_books: totalBooks,
          total_active_members: totalMembers,
          total_borrowings: totalBorrowings
        },
        borrowing_status: statistics,
        popular_books: popularBooks,
        active_members: activeMembers
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching statistics', 
      error: error.message 
    });
  }
});

// CANCEL BORROWING, Librarian Only (Advanced delete with rollback)
router.delete('/:id', auth, isLibrarian, async (req, res) => {
  try {
    const borrowing = await Borrowing.findById(req.params.id)
      .populate('book_id', 'title')
      .populate('member_id', 'full_name');
    
    if (!borrowing) {
      return res.status(404).json({ 
        success: false, 
        message: 'Borrowing record not found' 
      });
    }
    
    // Can only cancel active borrowings
    if (borrowing.status === 'returned') {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot cancel. Book already returned. Use regular delete for cleanup if needed.' 
      });
    }
    
    // Advanced: Rollback operations
    // Restore book availability using $inc
    await Book.findByIdAndUpdate(borrowing.book_id._id, {
      $inc: { 
        'availability.available_copies': 1,
        'availability.borrowed_copies': -1
      }
    });
    
    // Remove from member history using $pull operator
    await Member.findOneAndUpdate(
      { _id: borrowing.member_id._id },
      {
        $pull: {
          borrowing_history: {
            book_title: borrowing.book_id.title,
            return_date: null 
          }
        }
      }
    );
    
    // Delete the borrowing record
    await Borrowing.findByIdAndDelete(req.params.id);
    
    res.json({
      success: true,
      message: 'Borrowing cancelled successfully. Book availability restored.',
      data: {
        borrowing_id: req.params.id,
        book: borrowing.book_id.title,
        member: borrowing.member_id.full_name
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error cancelling borrowing', 
      error: error.message 
    });
  }
});

module.exports = router;