const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema({
  full_name: { type: String, required: true },
  
  contact_info: {
    email: { type: String, required: true, unique: true },
    phone: String,
    address: String
  },
  
  membership_details: {
    type: { type: String, enum: ['Standard', 'Premium', 'Student', 'Senior', 'Family'], default: 'Standard' },
    join_date: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },
    borrowing_limit: { type: Number, default: 5 }
  },
  
  borrowing_history: [{
    book_title: String,
    borrow_date: Date,
    return_date: Date
  }],
  
  password: { type: String, required: true }, // For authentication
  role: { type: String, enum: ['member', 'librarian', 'admin'], default: 'member' },
  
  created_at: { type: Date, default: Date.now }
});

// Index for search
memberSchema.index({ 'contact_info.email': 1 });
memberSchema.index({ full_name: 'text' });

module.exports = mongoose.model('Member', memberSchema);