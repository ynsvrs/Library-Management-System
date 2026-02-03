const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Member = require('../models/member');


// REGISTER NEW MEMBER endpointtt
router.post('/register', async (req, res) => {
  try {
    const { 
      full_name, 
      email, 
      phone, 
      address, 
      password, 
      membership_type 
    } = req.body;
    
    // Validation
    if (!full_name || !email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide full_name, email, and password' 
      });
    }
    
    // Check if member already exists
    const existingMember = await Member.findOne({ 'contact_info.email': email });
    if (existingMember) {
      return res.status(400).json({ 
        success: false, 
        message: 'Member with this email already exists' 
      });
    }
    
    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    // limit based on membership type
    const limits = {
      'Standard': 5,
      'Premium': 10,
      'Student': 5,
      'Senior': 7,
      'Family': 15
    };
    
    const memberType = membership_type || 'Standard';
    const borrowingLimit = limits[memberType] || 5;
    
    // Create member
    const member = new Member({
      full_name,
      contact_info: {
        email,
        phone: phone || '',
        address: address || ''
      },
      membership_details: {
        type: memberType,
        join_date: new Date(),
        status: 'active',
        borrowing_limit: borrowingLimit
      },
      password: hashedPassword,
      role: 'member',
      borrowing_history: []
    });
    
    await member.save();
    
    // Create JWT token
    const token = jwt.sign(
      { id: member._id, role: member.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      success: true,
      message: 'Member registered successfully',
      data: {
        token,
        member: {
          id: member._id,
          full_name: member.full_name,
          email: member.contact_info.email,
          role: member.role
        }
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error registering member', 
      error: error.message 
    });
  }
});

// LOGIN MEMBER bonusss
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide email and password' 
      });
    }
    
    // Find member
    const member = await Member.findOne({ 'contact_info.email': email });
    
    if (!member) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }
    
    // Check password
    const isMatch = await bcrypt.compare(password, member.password);
    
    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }
    
    // Check if account is active
    if (member.membership_details.status !== 'active') {
      return res.status(403).json({ 
        success: false, 
        message: 'Account is not active' 
      });
    }
    
    // Create token
    const token = jwt.sign(
      { id: member._id, role: member.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        member: {
          id: member._id,
          full_name: member.full_name,
          email: member.contact_info.email,
          role: member.role,
          membership_type: member.membership_details.type
        }
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error logging in', 
      error: error.message 
    });
  }
});

module.exports = router;