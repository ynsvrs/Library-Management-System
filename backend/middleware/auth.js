const jwt = require('jsonwebtoken');
const Member = require('../models/member');

// AUTHENTICATION MIDDLEWARE
// Verifies JWT token and attaches user to request
const auth = async (req, res, next) => {
  try {
    const authHeader = req.header('Authorization');
    
    if (!authHeader) {
      return res.status(401).json({ 
        success: false,
        message: 'No authentication token provided. Access denied.' 
      });
    }
    
    // Extract token (format: "Bearer TOKEN")
    const token = authHeader.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ 
        success: false,
        message: 'Invalid token format. Access denied.' 
      });
    }
    
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Find user by ID from token
    const member = await Member.findById(decoded.id).select('-password');
    
    if (!member) {
      return res.status(401).json({ 
        success: false,
        message: 'User not found. Token is invalid.' 
      });
    }
    
    // Check if account is active
    if (member.membership_details.status !== 'active') {
      return res.status(403).json({ 
        success: false,
        message: 'Account is not active. Access denied.' 
      });
    }
    
    // Attach user to request object
    req.user = member;
    
    // Continue to next middleware/route
    next();
    
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        success: false,
        message: 'Invalid token. Access denied.' 
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        success: false,
        message: 'Token expired. Please login again.' 
      });
    }
    
    res.status(500).json({ 
      success: false,
      message: 'Authentication error',
      error: error.message 
    });
  }
};

// LIBRARIAN AUTHORIZATION MIDDLEWARE
// Checks if authenticated user is a librarian or admin
const isLibrarian = (req, res, next) => {
  // Check if user exists (should be attached by auth middleware)
  if (!req.user) {
    return res.status(401).json({ 
      success: false,
      message: 'Authentication required.' 
    });
  }
  
  // Check user role
  if (req.user.role !== 'librarian' && req.user.role !== 'admin') {
    return res.status(403).json({ 
      success: false,
      message: 'Access denied. Librarian or Admin role required.' 
    });
  }
  
  // User is authorized, continue
  next();
};

// ADMIN AUTHORIZATION MIDDLEWARE (Optional - for future use)
// Checks if authenticated user is an admin
const isAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false,
      message: 'Authentication required.' 
    });
  }
  
  if (req.user.role !== 'admin') {
    return res.status(403).json({ 
      success: false,
      message: 'Access denied. Admin role required.' 
    });
  }
  
  next();
};

module.exports = { auth, isLibrarian, isAdmin };