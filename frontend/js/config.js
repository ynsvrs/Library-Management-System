// API Configuration
const API_URL = 'http://localhost:5000/api';

// Helper function to get auth headers
function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    'Authorization': token ? `Bearer ${token}` : ''
  };
}

// Helper function to show messages
function showMessage(elementId, message, type = 'success') {
  const el = document.getElementById(elementId);
  if (el) {
    el.textContent = message;
    el.className = `message ${type}`;
    el.style.display = 'block';
    
    setTimeout(() => {
      el.style.display = 'none';
    }, 5000);
  }
}