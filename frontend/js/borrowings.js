window.addEventListener('DOMContentLoaded', () => {
  checkAuth();
  
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  // Show sections based on role
  if (user.role === 'librarian' || user.role === 'admin') {
    document.getElementById('issueBookSection').style.display = 'block';
    document.getElementById('statisticsSection').style.display = 'block';
    loadStatistics();
  }
  
  loadBorrowings();
});

// Load borrowings
async function loadBorrowings() {
  try {
    const response = await fetch(`${API_URL}/borrowings`, {
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      displayBorrowings(result.data);
    } else {
      document.getElementById('borrowingsList').innerHTML = '<p>Error loading borrowings</p>';
    }
  } catch (error) {
    document.getElementById('borrowingsList').innerHTML = '<p>Error: ' + error.message + '</p>';
  }
}

// Display borrowings
function displayBorrowings(borrowings) {
  const container = document.getElementById('borrowingsList');
  
  if (borrowings.length === 0) {
    container.innerHTML = '<p>No borrowings found</p>';
    return;
  }
  
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isLibrarian = user.role === 'librarian' || user.role === 'admin';
  
  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Book</th>
          ${isLibrarian ? '<th>Member</th>' : ''}
          <th>Borrow Date</th>
          <th>Due Date</th>
          <th>Return Date</th>
          <th>Status</th>
          <th>Fine</th>
          ${isLibrarian ? '<th>Action</th>' : ''}
        </tr>
      </thead>
      <tbody>
        ${borrowings.map(b => `
          <tr>
            <td>${b.book_id?.title || 'N/A'}</td>
            ${isLibrarian ? `<td>${b.member_id?.full_name || 'N/A'}</td>` : ''}
            <td>${new Date(b.borrow_date).toLocaleDateString()}</td>
            <td>${new Date(b.due_date).toLocaleDateString()}</td>
            <td>${b.return_date ? new Date(b.return_date).toLocaleDateString() : 'Not returned'}</td>
            <td>
              <span class="badge ${b.status === 'returned' ? 'badge-available' : 'badge-unavailable'}">
                ${b.status}
              </span>
            </td>
            <td>${b.fine_amount > 0 ? b.fine_amount + ' ₸' : '—'}</td>
            ${isLibrarian && b.status === 'borrowed' ? `
  <td>
    <button onclick="returnBook('${b._id}')" class="btn btn-success">Return</button>
    <button onclick="cancelBorrowing('${b._id}', '${b.book_id?.title?.replace(/'/g, "\\'") || "this book"}')" class="btn btn-danger">Cancel</button>
  </td>
` : isLibrarian ? '<td>—</td>' : ''}
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

// Issue book
async function issueBook(event) {
  event.preventDefault();
  
  const data = {
    book_id: document.getElementById('issueBookId').value,
    member_id: document.getElementById('issueMemberId').value,
    due_days: parseInt(document.getElementById('issueDueDays').value)
  };
  
  try {
    const response = await fetch(`${API_URL}/borrowings`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    
    const result = await response.json();
    
    if (result.success) {
      showMessage('issueMessage', result.message, 'success');
      document.getElementById('issueForm').reset();
      
      setTimeout(() => {
        loadBorrowings();
        loadStatistics();
      }, 2000);
    } else {
      showMessage('issueMessage', result.message || 'Failed to issue book', 'error');
    }
  } catch (error) {
    showMessage('issueMessage', 'Error: ' + error.message, 'error');
  }
}

// Return book
async function returnBook(borrowingId) {
  if (!confirm('Confirm book return?')) return;
  
  try {
    const response = await fetch(`${API_URL}/borrowings/${borrowingId}/return`, {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      alert(result.message);
      loadBorrowings();
      loadStatistics();
    } else {
      alert(result.message || 'Failed to return book');
    }
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

// Load statistics
async function loadStatistics() {
  try {
    const response = await fetch(`${API_URL}/borrowings/statistics`, {
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      displayStatistics(result.data);
    }
  } catch (error) {
    console.error('Error loading statistics:', error);
  }
}

// Display statistics
function displayStatistics(data) {
  // Display status stats
  const statsGrid = document.getElementById('statsGrid');
  statsGrid.innerHTML = data.borrowing_status.map(stat => `
    <div class="stat-card">
      <h4>${stat.count}</h4>
      <p>${stat.status.toUpperCase()}</p>
      ${stat.total_fines > 0 ? `<small>Fines: ${stat.total_fines} ₸</small>` : ''}
    </div>
  `).join('');
  
  // Display popular books
  const popularList = document.getElementById('popularBooksList');
  if (data.popular_books && data.popular_books.length > 0) {
    popularList.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Book Title</th>
            <th>Category</th>
            <th>Times Borrowed</th>
          </tr>
        </thead>
        <tbody>
          ${data.popular_books.map(book => `
            <tr>
              <td>${book.book_title}</td>
              <td><span class="badge badge-category">${book.book_category}</span></td>
              <td>${book.times_borrowed}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } else {
    popularList.innerHTML = '<p>No data available</p>';
  }
}

// Cancel borrowing - Librarian only
async function cancelBorrowing(borrowingId, bookTitle) {
  if (!confirm(`⚠️ Cancel borrowing for "${bookTitle}"?\n\nThis will restore book availability.`)) {
    return;
  }
  
  try {
    const response = await fetch(`${API_URL}/borrowings/${borrowingId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      alert('✅ ' + result.message);
      loadBorrowings();
      if (typeof loadStatistics === 'function') {
        loadStatistics();
      }
    } else {
      alert('❌ ' + (result.message || 'Failed to cancel borrowing'));
    }
  } catch (error) {
    alert('❌ Error: ' + error.message);
  }
}