let currentPage = 1;
const limit = 10;

// Load books on page load
window.addEventListener('DOMContentLoaded', () => {
  checkAuth();
  loadBooks();
  
  // Show add book button for librarians
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'librarian' || user.role === 'admin') {
    document.getElementById('addBookSection').style.display = 'block';
  }
});

// Load books with filters
async function loadBooks(page = 1) {
  currentPage = page;
  
  const search = document.getElementById('searchInput')?.value || '';
  const category = document.getElementById('categoryFilter')?.value || '';
  const available = document.getElementById('availabilityFilter')?.value || '';
  
  // Build query string (NO HARDCODING)
  const params = new URLSearchParams({
    page,
    limit,
    ...(search && { search }),
    ...(category && { category }),
    ...(available && { available })
  });
  
  try {
    const response = await fetch(`${API_URL}/books?${params}`);
    const result = await response.json();
    
    if (result.success) {
      displayBooks(result.data);
      displayPagination(result.pagination);
    } else {
      document.getElementById('booksList').innerHTML = '<p>Error loading books</p>';
    }
  } catch (error) {
    document.getElementById('booksList').innerHTML = '<p>Error: ' + error.message + '</p>';
  }
}

// Display books
function displayBooks(books) {
  const container = document.getElementById('booksList');
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isLibrarian = user.role === 'librarian' || user.role === 'admin';
  
  if (books.length === 0) {
    container.innerHTML = '<div class="card"><p>No books found</p></div>';
    return;
  }
  
  container.innerHTML = books.map(book => `
    <div class="book-item">
      <h4>${book.title}</h4>
      <p><strong>Author:</strong> ${book.author_id?.name || 'Unknown'} (${book.author_id?.country || 'N/A'})</p>
      <p><strong>ISBN:</strong> ${book.isbn}</p>
      <p>
        <span class="badge badge-category">${book.category}</span>
        <span class="badge ${book.availability.available_copies > 0 ? 'badge-available' : 'badge-unavailable'}">
          ${book.availability.available_copies > 0 ? 'Available' : 'Not Available'}
        </span>
      </p>
      <p><strong>Copies:</strong> ${book.availability.available_copies} / ${book.availability.total_copies} available</p>
      <div>
        <button onclick="viewBookDetails('${book._id}')" class="btn btn-primary">View Details</button>
        ${isLibrarian ? `
          <button onclick="deleteBook('${book._id}', '${book.title.replace(/'/g, "\\'")}')" class="btn btn-danger">🗑️ Delete</button>
        ` : ''}
      </div>
    </div>
  `).join('');
}

// Display pagination 
function displayPagination(pagination) {
  const container = document.getElementById('pagination');
  
  if (pagination.pages <= 1) {
    container.innerHTML = '';
    return;
  }
  
  let html = '';
  
  // Previous button
  html += `<button onclick="loadBooks(${pagination.page - 1})" ${pagination.page === 1 ? 'disabled' : ''}>Previous</button>`;
  
  // Page numbers logic
  const currentPage = pagination.page;
  const totalPages = pagination.pages;
  
  // Always show first page
  if (currentPage > 3) {
    html += `<button onclick="loadBooks(1)">1</button>`;
    if (currentPage > 4) {
      html += `<span>...</span>`;
    }
  }
  
  // Show pages around current page
  const startPage = Math.max(1, currentPage - 2);
  const endPage = Math.min(totalPages, currentPage + 2);
  
  for (let i = startPage; i <= endPage; i++) {
    html += `<button onclick="loadBooks(${i})" class="${i === currentPage ? 'active' : ''}">${i}</button>`;
  }
  
  // Always show last page
  if (currentPage < totalPages - 2) {
    if (currentPage < totalPages - 3) {
      html += `<span>...</span>`;
    }
    html += `<button onclick="loadBooks(${totalPages})">${totalPages}</button>`;
  }
  
  // Next button
  html += `<button onclick="loadBooks(${pagination.page + 1})" ${pagination.page === pagination.pages ? 'disabled' : ''}>Next</button>`;
  
  container.innerHTML = html;
}

// Search books
function searchBooks() {
  loadBooks(1);
}

// View book details
async function viewBookDetails(bookId) {
  try {
    const response = await fetch(`${API_URL}/books/${bookId}`);
    const result = await response.json();
    
    if (result.success) {
      const book = result.data;
      
      document.getElementById('bookDetails').innerHTML = `
        <h3>${book.title}</h3>
        <p><strong>ISBN:</strong> ${book.isbn}</p>
        <p><strong>Category:</strong> ${book.category}</p>
        <p><strong>Author:</strong> ${book.author_id?.name || 'Unknown'}</p>
        <p><strong>Country:</strong> ${book.author_id?.country || 'N/A'}</p>
        ${book.author_id?.biography ? `<p><strong>About Author:</strong> ${book.author_id.biography}</p>` : ''}
        <hr>
        <h4>Publication Info</h4>
        <p><strong>Publisher:</strong> ${book.publication_info?.publisher || 'N/A'}</p>
        <p><strong>Year:</strong> ${book.publication_info?.year || 'N/A'}</p>
        <p><strong>Pages:</strong> ${book.publication_info?.pages || 'N/A'}</p>
        <p><strong>Language:</strong> ${book.publication_info?.language || 'N/A'}</p>
        <hr>
        <h4>Availability</h4>
        <p><strong>Total Copies:</strong> ${book.availability.total_copies}</p>
        <p><strong>Available:</strong> ${book.availability.available_copies}</p>
        <p><strong>Borrowed:</strong> ${book.availability.borrowed_copies}</p>
        <p><strong>Book ID:</strong> <code>${book._id}</code></p>
      `;
      
      document.getElementById('bookModal').style.display = 'block';
    }
  } catch (error) {
    alert('Error loading book details: ' + error.message);
  }
}

// Close modal
function closeBookModal() {
  document.getElementById('bookModal').style.display = 'none';
}

// Show add book form
function showAddBookForm() {
  document.getElementById('addBookForm').style.display = 'block';
}

// Hide add book form
function hideAddBookForm() {
  document.getElementById('addBookForm').style.display = 'none';
  document.getElementById('bookForm').reset();
}

// Create book
async function createBook(event) {
  event.preventDefault();
  
  const data = {
    title: document.getElementById('bookTitle').value,
    isbn: document.getElementById('bookISBN').value,
    category: document.getElementById('bookCategory').value,
    author_id: document.getElementById('bookAuthorId').value,
    publication_info: {
      publisher: document.getElementById('bookPublisher').value,
      year: parseInt(document.getElementById('bookYear').value) || undefined,
      pages: parseInt(document.getElementById('bookPages').value) || undefined,
      language: document.getElementById('bookLanguage').value
    },
    availability: {
      total_copies: parseInt(document.getElementById('bookCopies').value) || 1,
      available_copies: parseInt(document.getElementById('bookCopies').value) || 1
    }
  };
  
  try {
    const response = await fetch(`${API_URL}/books`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    
    const result = await response.json();
    
    if (result.success) {
      showMessage('bookFormMessage', 'Book added successfully!', 'success');
      document.getElementById('bookForm').reset();
      
      setTimeout(() => {
        hideAddBookForm();
        loadBooks();
      }, 2000);
    } else {
      showMessage('bookFormMessage', result.message || 'Failed to add book', 'error');
    }
  } catch (error) {
    showMessage('bookFormMessage', 'Error: ' + error.message, 'error');
  }
}

// DELETE BOOK - Librarian Only
async function deleteBook(bookId, bookTitle) {
  if (!confirm(`⚠️ Are you sure you want to delete "${bookTitle}"?\n\nThis action cannot be undone.`)) {
    return;
  }
  
  try {
    const response = await fetch(`${API_URL}/books/${bookId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      alert('✅ Book deleted successfully!\n\n' + 
            `Cleaned up ${result.data.cleaned_up_records} borrowing records.`);
      
      // Reload current page or go to page 1 if current page becomes empty
      loadBooks(currentPage);
    } else {
      alert('❌ Failed to delete book\n\n' + result.message);
    }
  } catch (error) {
    alert('❌ Network error\n\n' + error.message);
  }
}