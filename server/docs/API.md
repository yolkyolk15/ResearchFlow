# ScholarTrack API Documentation

Base URL: `http://localhost:3000/api`

## Authentication

### Register
- **Endpoint:** `POST /auth/register`
- **Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "password123",
    "name": "John Doe"
  }
  ```
- **Response:** `201 Created`
  ```json
  {
    "token": "jwt_token_here",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe"
    }
  }
  ```

### Login
- **Endpoint:** `POST /auth/login`
- **Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "password123"
  }
  ```
- **Response:** `200 OK`
  ```json
  {
    "token": "jwt_token_here",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe"
    }
  }
  ```

## Papers

### Get Papers
- **Endpoint:** `GET /papers`
- **Query Parameters:**
  - `status` (optional): `PUBLISHED`, `UNDER_REVIEW`, `IN_PREPARATION`
  - `page` (optional): Page number (default: 1)
  - `limit` (optional): Items per page (default: 50)
- **Response:** `200 OK`
  ```json
  {
    "data": [
      {
        "id": 1,
        "title": "Paper Title",
        "journal": "Journal Name",
        "status": "PUBLISHED",
        "date": "2023-01-01",
        "updatedAt": "2023-01-01T00:00:00.000Z",
        "history": []
      }
    ],
    "pagination": {
      "total": 10,
      "page": 1,
      "limit": 50,
      "totalPages": 1
    }
  }
  ```

### Batch Delete Papers
- **Endpoint:** `POST /papers/batch-delete`
- **Body:**
  ```json
  {
    "ids": [1, 2, 3]
  }
  ```
- **Response:** `200 OK`
  ```json
  {
    "message": "Papers deleted successfully"
  }
  ```

### Create Paper
- **Endpoint:** `POST /papers`
- **Body:**
  ```json
  {
    "title": "New Paper",
    "journal": "Target Journal",
    "status": "IN_PREPARATION",
    "date": "2023-01-01"
  }
  ```
- **Response:** `201 Created`

### Update Paper
- **Endpoint:** `PUT /papers/:id`
- **Body:** (Partial update allowed)
  ```json
  {
    "title": "Updated Title",
    "status": "UNDER_REVIEW"
  }
  ```
- **Response:** `200 OK`

### Delete Paper
- **Endpoint:** `DELETE /papers/:id`
- **Response:** `200 OK`

### Add Submission History
- **Endpoint:** `POST /papers/:id/history`
- **Body:**
  ```json
  {
    "journal": "Nature",
    "status": "REJECTED",
    "date": "2023-01-01",
    "reason": "Out of scope"
  }
  ```
- **Response:** `201 Created`

## Projects

### Get Projects
- **Endpoint:** `GET /projects`
- **Query Parameters:**
  - `page` (optional): Page number (default: 1)
  - `limit` (optional): Items per page (default: 50)
- **Response:** `200 OK`
  ```json
  {
    "data": [
      {
        "id": 1,
        "title": "Project Alpha",
        "role": "PI",
        "source": "NSF",
        "code": "12345",
        "startDate": "2023-01-01",
        "endDate": "2025-12-31",
        "budget": 500000,
        "status": "ONGOING"
      }
    ],
    "pagination": {
      "total": 5,
      "page": 1,
      "limit": 50,
      "totalPages": 1
    }
  }
  ```

### Batch Delete Projects
- **Endpoint:** `POST /projects/batch-delete`
- **Body:**
  ```json
  {
    "ids": [1, 2, 3]
  }
  ```
- **Response:** `200 OK`
  ```json
  {
    "message": "Projects deleted successfully"
  }
  ```

### Create Project
- **Endpoint:** `POST /projects`
- **Body:**
  ```json
  {
    "title": "New Project",
    "role": "PI",
    "source": "NSF",
    "code": "12345",
    "startDate": "2023-01-01",
    "endDate": "2025-12-31",
    "budget": 500000,
    "status": "ONGOING"
  }
  ```
- **Response:** `201 Created`

### Update Project
- **Endpoint:** `PUT /projects/:id`
- **Body:** (Partial update allowed)
  ```json
  {
    "progress": 50,
    "status": "COMPLETED"
  }
  ```
- **Response:** `200 OK`

### Delete Project
- **Endpoint:** `DELETE /projects/:id`
- **Response:** `200 OK`

## Statistics

### Get Dashboard Stats
- **Endpoint:** `GET /stats`
- **Response:** `200 OK`
  ```json
  {
    "totalPapers": 15,
    "publishedCount": 5,
    "underReviewCount": 3,
    "inPreparationCount": 7,
    "totalProjects": 4,
    "totalBudget": 2000000
  }
  ```
