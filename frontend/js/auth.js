function checkAuth() {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  // Update navbar based on auth status
  if (token && user.role) {
    // Show logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.style.display = 'inline-block';
    }
    
    // Show/hide navigation links based on role
    if (user.role === 'librarian' || user.role === 'admin') {
      const membersLink = document.getElementById('membersLink');
      const borrowingsLink = document.getElementById('borrowingsLink');
      
      if (membersLink) membersLink.style.display = 'inline-block';
      if (borrowingsLink) borrowingsLink.style.display = 'inline-block';
    }
  } else {
    // Not authenticated - hide protected links
    const logoutBtn = document.getElementById('logoutBtn');
    const membersLink = document.getElementById('membersLink');
    const borrowingsLink = document.getElementById('borrowingsLink');
    
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (membersLink) membersLink.style.display = 'none';
    if (borrowingsLink) borrowingsLink.style.display = 'none';
  }
}

// REGISTER NEW MEMBER
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Get form data 
    const data = {
      full_name: document.getElementById('regName').value.trim(),
      email: document.getElementById('regEmail').value.trim(),
      phone: document.getElementById('regPhone').value.trim(),
      address: document.getElementById('regAddress').value.trim(),
      password: document.getElementById('regPassword').value,
      membership_type: document.getElementById('regMembershipType').value
    };
    
    // Validation
    if (!data.full_name || !data.email || !data.password) {
      showMessage('registerMessage', 'Please fill in all required fields', 'error');
      return;
    }
    
    if (data.password.length < 6) {
      showMessage('registerMessage', 'Password must be at least 6 characters', 'error');
      return;
    }
    
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify(data)
      });
      
      const result = await response.json();
      
      if (result.success) {
        showMessage('registerMessage', 'Registration successful! You can now login.', 'success');
        
        // Reset form and switch to login after 2 seconds
        setTimeout(() => {
          registerForm.reset();
          
          // Switch to login view if function exists
          if (typeof showLogin === 'function') {
            showLogin();
          }
        }, 2000);
      } else {
        showMessage('registerMessage', result.message || 'Registration failed', 'error');
      }
    } catch (error) {
      showMessage('registerMessage', 'Network error: ' + error.message, 'error');
    }
  });
}
// LOGIN MEMBER
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Get form data 
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    // Validation
    if (!email || !password) {
      showMessage('loginMessage', 'Please provide email and password', 'error');
      return;
    }
    
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({ email, password })
      });
      
      const result = await response.json();
      
      if (result.success) {
        // Save authentication data to localStorage
        localStorage.setItem('token', result.data.token);
        localStorage.setItem('user', JSON.stringify(result.data.member));
        
        showMessage('loginMessage', 'Login successful! Redirecting...', 'success');
        
        // Redirect after short delay
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        showMessage('loginMessage', result.message || 'Login failed. Please check your credentials.', 'error');
      }
    } catch (error) {
      showMessage('loginMessage', 'Network error: ' + error.message, 'error');
    }
  });
}

// LOGOUT
function logout() {
  // Confirm logout
  if (!confirm('Are you sure you want to logout?')) {
    return;
  }
  
  // Clear authentication data
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  
  // Redirect to home page
  window.location.href = 'index.html';
}

// CHECK IF USER IS AUTHENTICATED (for protected pages)
function requireAuth() {
  const token = localStorage.getItem('token');
  
  if (!token) {
    alert('You must be logged in to access this page');
    window.location.href = 'index.html';
    return false;
  }
  
  return true;
}

// CHECK IF USER IS LIBRARIAN (for admin pages)
function requireLibrarian() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  if (user.role !== 'librarian' && user.role !== 'admin') {
    alert('Access denied. Librarian privileges required.');
    window.location.href = 'index.html';
    return false;
  }
  
  return true;
}

// GET CURRENT USER INFO
function getCurrentUser() {
  return JSON.parse(localStorage.getItem('user') || '{}');
}

// CHECK IF TOKEN IS EXPIRED 
function isTokenExpired() {
  const token = localStorage.getItem('token');
  
  if (!token) return true;
  
  try {
    // Decode JWT 
    const payload = JSON.parse(atob(token.split('.')[1]));
    
    // Check if expired
    return payload.exp * 1000 < Date.now();
  } catch (error) {
    return true;
  }
}

// AUTO-LOGOUT IF TOKEN EXPIRED
function checkTokenExpiration() {
  if (isTokenExpired()) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    
    if (window.location.pathname !== '/index.html' && window.location.pathname !== '/') {
      alert('Your session has expired. Please login again.');
      window.location.href = 'index.html';
    }
  }
}

// Check token expiration every 5 minutes
setInterval(checkTokenExpiration, 5 * 60 * 1000);

// Check on page load
window.addEventListener('DOMContentLoaded', checkTokenExpiration);