# Library Management System

A comprehensive web-based library management system built with MongoDB, Express.js, and vanilla JavaScript. The system provides complete functionality for managing books, members, and borrowing operations with role-based access control.

## Project Overview

### Purpose

The Library Management System is designed to digitize and streamline library operations, enabling efficient management of books, member registrations, and borrowing transactions. The system implements business rules such as borrowing limits, fine calculations, and inventory tracking.

### Key Features

- User authentication and authorization with JWT tokens
- Role-based access control (Member, Librarian, Admin)
- Complete CRUD operations for books, members, and borrowings
- Advanced search and filtering capabilities
- Real-time inventory tracking
- Automated fine calculation for overdue books
- Statistical reporting and analytics
- Responsive web interface

## Tech Stack
- Backend: Node.js, Express.js
- Database: MongoDB (Mongoose)
- Frontend: HTML, CSS, JavaScript
- Tools: Postman, MongoDB Compass

### Target Users

1. **Library Members**: Browse books, manage profile, view borrowing history
2. **Librarians**: Manage inventory, issue/return books, generate reports
3. **Administrators**: Full system access and user management

### Component Description

#### Frontend Layer
- **Technology**: Vanilla JavaScript, HTML5, CSS3
- **Responsibilities**: 
  - User interface rendering
  - Client-side validation
  - HTTP request handling
  - Local state management (JWT tokens)
  - Dynamic content updates

#### Backend Layer
- **Technology**: Node.js with Express.js framework
- **Responsibilities**:
  - RESTful API endpoints
  - Request validation and sanitization
  - Business logic implementation
  - Authentication and authorization
  - Database operations orchestration
  - Error handling and logging

#### Database Layer
- **Technology**: MongoDB with Mongoose ODM
- **Responsibilities**:
  - Data persistence
  - Data integrity enforcement
  - Query optimization
  - Index management
  - Aggregation operations

### Data Flow

1. **Request Flow**:
   - User interacts with frontend interface
   - Frontend sends HTTP request with JWT token
   - Backend validates token and permissions
   - Business logic processes request
   - Database operations executed
   - Response returned to frontend
   - UI updated with new data

2. **Authentication Flow**:
   - User submits credentials
   - Backend validates against database
   - Password verified using bcrypt
   - JWT token generated and returned
   - Token stored in localStorage
   - Token included in subsequent requests
   - Middleware validates token on protected routes

---


## Setup
```bash
npm install
npm start

## API Documentation

### Base URL

```
http://localhost:5000/api
```

### Authentication

All protected endpoints require a JWT token in the Authorization header:

```
Authorization: Bearer <token>
```

Token obtained from `/auth/login` or `/auth/register` endpoints.