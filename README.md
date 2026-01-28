# ResearchFlow - Academic Research Management System

ResearchFlow is a comprehensive academic research management system designed to help researchers track their papers, projects, and journal selections.

## Features

- **Paper Management**: Track papers through various stages (In Preparation, Under Review, Published).
- **Project Management**: Manage research projects, funding, and timelines.
- **Journal Selection**: Analyze and select target journals with impact factor and quartile data.
- **Statistics**: Visual analytics of your research output.
- **Notifications**: Stay updated on deadlines and submission statuses.

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, Recharts
- **Backend**: Node.js, Express, Prisma (SQLite)
- **Language**: TypeScript

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/researchflow.git
   cd researchflow
   ```

2. Install dependencies (root, frontend, and backend):
   ```bash
   npm install
   cd server
   npm install
   cd ..
   ```

### Configuration

1. **Backend Environment**:
   - Navigate to the `server` directory.
   - Copy the example environment file:
     ```bash
     cp .env.example .env
     ```
   - Edit `.env` and set your `JWT_SECRET`. The default port is 3001.

2. **Database Setup**:
   - Initialize the SQLite database:
     ```bash
     cd server
     npx prisma migrate dev
     npx prisma db seed  # Optional: Seed initial journal data
     ```

### Running the Application

You can start both the frontend and backend with a single command from the root directory:

```bash
start_app.bat
```

Or manually:

1. **Backend**:
   ```bash
   cd server
   npm run dev
   # Runs on http://localhost:3001
   ```

2. **Frontend**:
   ```bash
   npm run dev:client
   # Runs on http://localhost:5174
   ```

## Default Accounts

For testing purposes, you can use the seed script to create a demo user:

```bash
cd server
npx ts-node src/scripts/seed_demo_user.ts
```

- **Email**: `yolkyolk@666.com`
- **Password**: `yolkyolk`

> **Note**: Do not use these credentials in a production environment.

## License

MIT
