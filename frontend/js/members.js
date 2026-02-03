let currentMemberId = null;

window.addEventListener('DOMContentLoaded', () => {
  checkAuth();
  
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  // Check if user is librarian
  if (user.role === 'librarian' || user.role === 'admin') {
    // Show member management for librarians
    document.getElementById('memberManagementSection').style.display = 'block';
    // Don't load all members by default - wait for search
  } else {
    // Show only profile for regular members
    loadProfile();
  }
  
  // Also load librarian's own profile
  currentMemberId = user.id;
  if (currentMemberId) {
    loadProfile();
  }
});

// Search members
async function searchMembers() {
  const searchTerm = document.getElementById('memberSearch').value.trim();
  
  if (!searchTerm || searchTerm.length < 2) {
    document.getElementById('allMembersList').innerHTML = '<p>Please enter at least 2 characters to search</p>';
    return;
  }
  
  try {
    const response = await fetch(`${API_URL}/members/search?q=${encodeURIComponent(searchTerm)}`, {
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      displayAllMembers(result.data);
    } else {
      document.getElementById('allMembersList').innerHTML = '<p>Error loading members</p>';
    }
  } catch (error) {
    document.getElementById('allMembersList').innerHTML = '<p>Error: ' + error.message + '</p>';
  }
}

// Display all members
function displayAllMembers(members) {
  const container = document.getElementById('allMembersList');
  
  if (members.length === 0) {
    container.innerHTML = '<p>No members found matching your search</p>';
    return;
  }
  
  container.innerHTML = `
    <p>Found ${members.length} member(s)</p>
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Email</th>
          <th>Membership Type</th>
          <th>Status</th>
          <th>Borrowing Limit</th>
          <th>Join Date</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${members.map(member => `
          <tr>
            <td>${member.full_name}</td>
            <td>${member.contact_info.email}</td>
            <td>${member.membership_details.type}</td>
            <td>
              <span class="badge ${member.membership_details.status === 'active' ? 'badge-available' : 'badge-unavailable'}">
                ${member.membership_details.status}
              </span>
            </td>
            <td>${member.membership_details.borrowing_limit} books</td>
            <td>${new Date(member.membership_details.join_date).toLocaleDateString()}</td>
            <td>
              <button onclick="viewMemberDetails('${member._id}')" class="btn btn-primary">View</button>
              <button onclick="deleteMember('${member._id}', '${member.full_name.replace(/'/g, "\\'")}')" class="btn btn-danger">Delete</button>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

// View member details
async function viewMemberDetails(memberId) {
  try {
    const response = await fetch(`${API_URL}/members/${memberId}`, {
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      const member = result.data;
      
      document.getElementById('memberDetailsContent').innerHTML = `
        <h4>${member.full_name}</h4>
        <p><strong>Email:</strong> ${member.contact_info.email}</p>
        <p><strong>Phone:</strong> ${member.contact_info.phone || 'Not provided'}</p>
        <p><strong>Address:</strong> ${member.contact_info.address || 'Not provided'}</p>
        <hr>
        <h4>Membership Details</h4>
        <p><strong>Type:</strong> ${member.membership_details.type}</p>
        <p><strong>Status:</strong> <span class="badge ${member.membership_details.status === 'active' ? 'badge-available' : 'badge-unavailable'}">${member.membership_details.status}</span></p>
        <p><strong>Borrowing Limit:</strong> ${member.membership_details.borrowing_limit} books</p>
        <p><strong>Member Since:</strong> ${new Date(member.membership_details.join_date).toLocaleDateString()}</p>
        <p><strong>Member ID:</strong> <code>${member._id}</code></p>
        <hr>
        <h4>Borrowing History</h4>
        ${member.borrowing_history && member.borrowing_history.length > 0 ? `
          <ul>
            ${member.borrowing_history.map(item => `
              <li>
                ${item.book_title} - 
                Borrowed: ${new Date(item.borrow_date).toLocaleDateString()} - 
                ${item.return_date ? 'Returned: ' + new Date(item.return_date).toLocaleDateString() : 'Not returned yet'}
              </li>
            `).join('')}
          </ul>
        ` : '<p>No borrowing history</p>'}
      `;
      
      document.getElementById('memberDetailsModal').style.display = 'block';
    }
  } catch (error) {
    alert('Error loading member details: ' + error.message);
  }
}

// Close member details modal
function closeMemberDetailsModal() {
  document.getElementById('memberDetailsModal').style.display = 'none';
}

// Delete member
async function deleteMember(memberId, memberName) {
  if (!confirm(`⚠️ Delete member "${memberName}"?\n\nThis will also delete their borrowing history.`)) {
    return;
  }
  
  try {
    const response = await fetch(`${API_URL}/members/${memberId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      alert('✅ ' + result.message);
      searchMembers(); // Reload search results
    } else {
      alert('❌ ' + (result.message || 'Failed to delete member'));
    }
  } catch (error) {
    alert('❌ Error: ' + error.message);
  }
}

// Load member profile (for regular members or librarian viewing their own)
async function loadProfile() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  currentMemberId = user.id;
  
  if (!currentMemberId) {
    document.getElementById('profileSection').innerHTML = '<p>Please login to view profile</p>';
    return;
  }
  
  try {
    const response = await fetch(`${API_URL}/members/${currentMemberId}`, {
      headers: getAuthHeaders()
    });
    
    const result = await response.json();
    
    if (result.success) {
      displayProfile(result.data);
      displayBorrowingHistory(result.data.borrowing_history);
    } else {
      document.getElementById('profileSection').innerHTML = '<p>Error loading profile</p>';
    }
  } catch (error) {
    document.getElementById('profileSection').innerHTML = '<p>Error: ' + error.message + '</p>';
  }
}

// Display profile
function displayProfile(member) {
  document.getElementById('profileSection').innerHTML = `
    <h4>${member.full_name}</h4>
    <p><strong>Email:</strong> ${member.contact_info.email}</p>
    <p><strong>Phone:</strong> ${member.contact_info.phone || 'Not provided'}</p>
    <p><strong>Address:</strong> ${member.contact_info.address || 'Not provided'}</p>
    <hr>
    <h4>Membership Details</h4>
    <p><strong>Type:</strong> ${member.membership_details.type}</p>
    <p><strong>Status:</strong> <span class="badge ${member.membership_details.status === 'active' ? 'badge-available' : 'badge-unavailable'}">${member.membership_details.status}</span></p>
    <p><strong>Borrowing Limit:</strong> ${member.membership_details.borrowing_limit} books</p>
    <p><strong>Member Since:</strong> ${new Date(member.membership_details.join_date).toLocaleDateString()}</p>
    <p><strong>Member ID:</strong> <code>${member._id}</code></p>
  `;
  
  // Fill edit form
  document.getElementById('editName').value = member.full_name;
  document.getElementById('editEmail').value = member.contact_info.email;
  document.getElementById('editPhone').value = member.contact_info.phone || '';
  document.getElementById('editAddress').value = member.contact_info.address || '';
}

// Display borrowing history
function displayBorrowingHistory(history) {
  const container = document.getElementById('historyList');
  
  if (!history || history.length === 0) {
    container.innerHTML = '<p>No borrowing history</p>';
    return;
  }
  
  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Book Title</th>
          <th>Borrow Date</th>
          <th>Return Date</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${history.map(item => `
          <tr>
            <td>${item.book_title}</td>
            <td>${new Date(item.borrow_date).toLocaleDateString()}</td>
            <td>${item.return_date ? new Date(item.return_date).toLocaleDateString() : 'Not returned'}</td>
            <td>
              <span class="badge ${item.return_date ? 'badge-available' : 'badge-unavailable'}">
                ${item.return_date ? 'Returned' : 'Borrowed'}
              </span>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

// Show edit form
function showEditProfile() {
  document.getElementById('editProfileForm').style.display = 'block';
}

// Hide edit form
function hideEditProfile() {
  document.getElementById('editProfileForm').style.display = 'none';
}

// Update profile
async function updateProfile(event) {
  event.preventDefault();
  
  const data = {
    full_name: document.getElementById('editName').value,
    contact_info: {
      email: document.getElementById('editEmail').value,
      phone: document.getElementById('editPhone').value,
      address: document.getElementById('editAddress').value
    }
  };
  
  try {
    const response = await fetch(`${API_URL}/members/${currentMemberId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    
    const result = await response.json();
    
    if (result.success) {
      showMessage('profileMessage', 'Profile updated successfully!', 'success');
      
      // Update stored user info
      const user = JSON.parse(localStorage.getItem('user'));
      user.full_name = result.data.full_name;
      user.email = result.data.contact_info.email;
      localStorage.setItem('user', JSON.stringify(user));
      
      setTimeout(() => {
        hideEditProfile();
        loadProfile();
      }, 2000);
    } else {
      showMessage('profileMessage', result.message || 'Failed to update profile', 'error');
    }
  } catch (error) {
    showMessage('profileMessage', 'Error: ' + error.message, 'error');
  }
}