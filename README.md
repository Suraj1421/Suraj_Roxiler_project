# Store Rating Platform

A full-stack coding challenge implementation with Express.js, MySQL, and React.

## Features

- Single login for System Admin, Normal User, and Store Owner roles
- Normal user signup, store search, rating submit/update
- Admin dashboard totals, user/store management, filters, sorting
- Store owner dashboard with average rating and raters list
- Server-side validation for name, email, address, and password rules
- MySQL schema with role, store, and rating relationships

## Setup

1. Make sure MySQL is running.
2. Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials.
3. Install dependencies:

```bash
npm install
```

4. Run migrations and seed demo accounts:

```bash
npm run migrate
npm run seed
```

5. Start the app:

```bash
npm run dev
```

Frontend: `http://localhost:5173`

Backend: `http://localhost:4000`

## Demo Accounts

All seeded passwords are `Password@123`.

- Admin: `admin@example.com`
- Store owner: `owner@example.com`
- Normal user: `user@example.com`

## Deployment

This repository is ready to deploy as a monorepo.

### Frontend

Deploy the `frontend` workspace to Vercel or Netlify.

- Build command: `npm run build --workspace frontend`
- Output directory: `frontend/dist`
- Environment variable:

```bash
VITE_API_URL=https://your-backend-domain.com
```

### Backend

Deploy the `backend` workspace to Railway, Render, or another Node.js host.

- Start command: `npm run start --workspace backend`
- Run migrations after provisioning MySQL: `npm run migrate`
- Optional demo data: `npm run seed`

Production backend environment variables:

```bash
PORT=4000
MYSQL_HOST=your-db-host
MYSQL_PORT=3306
MYSQL_USER=your-db-user
MYSQL_PASSWORD=your-db-password
MYSQL_DATABASE=store_rating_platform
JWT_SECRET=use-a-long-random-secret
FRONTEND_URL=https://your-frontend-domain.com
```

Do not commit `backend/.env`; use the hosting provider's environment variable settings instead.
