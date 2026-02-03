const express = require('express');
const router = express.Router(); 
const Book = require('../models/book'); 
const Author = require('../models/Author');
const { auth, isLibrarian } = require('../middleware/auth');

// GET ALL BOOKS - with pagination, filtering, sorting endpointt
router.get('/', async (req, res) => {
  try {
    // Extract query parameters 
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const category = req.query.category;
    const search = req.query.search;
    const available = req.query.available;
    const sortBy = req.query.sortBy || 'title';
    const sortOrder = req.query.sortOrder === 'desc' ? -1 : 1;
    
    // Build dynamic query object
    let query = {};
    
    // Filter by category
    if (category) {
      query.category = category;
    }
    
    // Search in title or ISBN
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { isbn: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Filter by availability
    if (available === 'true') {
      query['availability.available_copies'] = { $gt: 0 };
    } else if (available === 'false') {
      query['availability.available_copies'] = 0;
    }
    
    // Execute query with population
    const books = await Book.find(query)
      .populate('author_id', 'name country')
      .sort({ [sortBy]: sortOrder })
      .limit(limit)
      .skip(skip);
    
    // Get total count for pagination
    const total = await Book.countDocuments(query);
    
    res.json({
      success: true,
      data: books,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching books', 
      error: error.message 
    });
  }
});

// GET SINGLE BOOK with author details endpointtt
router.get('/:id', async (req, res) => {
  try {
    const book = await Book.findById(req.params.id)
      .populate('author_id', 'name country birth_year biography');
    
    if (!book) {
      return res.status(404).json({ 
        success: false, 
        message: 'Book not found' 
      });
    }
    
    res.json({
      success: true,
      data: book
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching book', 
      error: error.message 
    });
  }
});

// CREATE NEW BOOK Librarian only endpointtt
router.post('/', auth, isLibrarian, async (req, res) => {
  try {
    const { 
      title, 
      isbn, 
      category, 
      author_id, 
      publication_info, 
      availability 
    } = req.body;
    
    // Validation
    if (!title || !isbn || !category || !author_id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide title, isbn, category, and author_id' 
      });
    }
    
    // Check if author exists
    const author = await Author.findById(author_id);
    if (!author) {
      return res.status(404).json({ 
        success: false, 
        message: 'Author not found' 
      });
    }
    
    // Check if ISBN already exists
    const existingBook = await Book.findOne({ isbn });
    if (existingBook) {
      return res.status(400).json({ 
        success: false, 
        message: 'Book with this ISBN already exists' 
      });
    }
    
    // Create book with default values if not provided
    const book = new Book({
      title,
      isbn,
      category,
      author_id,
      publication_info: publication_info || {},
      availability: {
        total_copies: availability?.total_copies || 1,
        available_copies: availability?.available_copies || 1,
        borrowed_copies: 0
      }
    });
    
    await book.save();
    
    // Populate author before sending
    await book.populate('author_id', 'name country');
    
    res.status(201).json({
      success: true,
      message: 'Book created successfully',
      data: book
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error creating book', 
      error: error.message 
    });
  }
});

// 4. UPDATE BOOK - Advanced operators $set, $inc (Endpoint 4)
router.put('/:id', auth, isLibrarian, async (req, res) => {
  try {
    const { title, category, publication_info, availability } = req.body;
    
    // Build update object dynamically 
    const updateFields = {};
    
    // Update simple fields
    if (title) updateFields.title = title;
    if (category) updateFields.category = category;
    
    // Update nested publication_info fields
    if (publication_info) {
      if (publication_info.publisher !== undefined) {
        updateFields['publication_info.publisher'] = publication_info.publisher;
      }
      if (publication_info.year !== undefined) {
        updateFields['publication_info.year'] = publication_info.year;
      }
      if (publication_info.pages !== undefined) {
        updateFields['publication_info.pages'] = publication_info.pages;
      }
      if (publication_info.language !== undefined) {
        updateFields['publication_info.language'] = publication_info.language;
      }
    }
    
    // Update nested availability fields
    if (availability) {
      if (availability.total_copies !== undefined) {
        updateFields['availability.total_copies'] = availability.total_copies;
      }
      if (availability.available_copies !== undefined) {
        updateFields['availability.available_copies'] = availability.available_copies;
      }
    }
    
    // Update using $set operator
    const book = await Book.findByIdAndUpdate(
      req.params.id,
      { $set: updateFields },
      { new: true, runValidators: true }
    ).populate('author_id', 'name country');
    
    if (!book) {
      return res.status(404).json({ 
        success: false, 
        message: 'Book not found' 
      });
    }
    
    res.json({
      success: true,
      message: 'Book updated successfully',
      data: book
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error updating book', 
      error: error.message 
    });
  }
});

// DELETE BOOK Librarian Only (Advanced delete with validation)
router.delete('/:id', auth, isLibrarian, async (req, res) => {
  try {
    const Borrowing = require('../models/Borrowing');
    
    // Check if book exists
    const book = await Book.findById(req.params.id);
    
    if (!book) {
      return res.status(404).json({ 
        success: false, 
        message: 'Book not found' 
      });
    }
    
    // Advanced validation: Check active borrowings using $in operator
    const activeBorrowings = await Borrowing.countDocuments({
      book_id: req.params.id,
      status: { $in: ['borrowed', 'overdue'] }  // $in operator
    });
    
    if (activeBorrowings > 0) {
      return res.status(400).json({ 
        success: false, 
        message: `Cannot delete book. It has ${activeBorrowings} active borrowing(s). Please wait until all copies are returned.` 
      });
    }
    
    // Delete the book
    await Book.findByIdAndDelete(req.params.id);
    
    // Advanced: Cleanup, Delete all returned borrowing records for this book
    const deletedBorrowings = await Borrowing.deleteMany({
      book_id: req.params.id,
      status: 'returned'  // Only delete completed borrowings
    });
    
    res.json({
      success: true,
      message: 'Book deleted successfully',
      data: { 
        id: req.params.id, 
        title: book.title,
        cleaned_up_records: deletedBorrowings.deletedCount
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error deleting book', 
      error: error.message 
    });
  }
});

module.exports = router;