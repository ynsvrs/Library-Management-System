const mongoose = require('mongoose');

const borrowingSchema = new mongoose.Schema({
  book_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  member_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
  
  borrow_date: { type: Date, default: Date.now },
  due_date: { type: Date, required: true },
  return_date: { type: Date },
  
  status: { 
    type: String, 
    enum: ['borrowed', 'returned', 'overdue', 'lost'], 
    default: 'borrowed' 
  },
  
  fine_amount: { type: Number, default: 0 },
  
  created_at: { type: Date, default: Date.now }
});

// Compound indexes for queries
borrowingSchema.index({ member_id: 1, status: 1 });
borrowingSchema.index({ book_id: 1, status: 1 });
borrowingSchema.index({ due_date: 1 });

module.exports = mongoose.model('Borrowing', borrowingSchema);