const mongoose = require('mongoose');

const authorSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true 
  },
  country: { 
    type: String, 
    required: true 
  },
  birth_year: { 
    type: Number 
  },
  biography: { 
    type: String 
  },
  created_at: { 
    type: Date, 
    default: Date.now 
  }
});

authorSchema.index({ name: 'text' });

module.exports = mongoose.model('Author', authorSchema);