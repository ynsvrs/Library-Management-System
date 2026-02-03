const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  title: { type: String, required: true },
  isbn: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  author_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Author', required: true },
  
  publication_info: {
    publisher: String,
    year: Number,
    pages: Number,
    language: String
  },
  
  availability: {
    total_copies: { type: Number, default: 1 },
    available_copies: { type: Number, default: 1 },
    borrowed_copies: { type: Number, default: 0 }
  },
  
  created_at: { type: Date, default: Date.now }
});

// Compound index for search optimization
bookSchema.index({ title: 'text', category: 1 });
bookSchema.index({ author_id: 1 });

module.exports = mongoose.model('Book', bookSchema);