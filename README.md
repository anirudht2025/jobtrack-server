# JobTrack server

The server is the JobTrack REST API. It is an Express 5 application backed by MongoDB and uses session-based authentication, CSRF protection, rate limiting, validation, and secure HTTP defaults.

## Responsibilities

- Register and authenticate users with passwords or Google Sign-In.
- Store user profiles, job applications, status history, and saved resumes.
- Provide dashboard, insights, calendar, and reminder data.
- Manage authenticated sessions in MongoDB.
- Validate request bodies and query parameters with Zod.

## Prerequisites

- Node.js 20 or newer is recommended.
- A MongoDB database, such as MongoDB Atlas, accessible from the server.
- A Google OAuth web client ID if Google Sign-In is enabled.

## Setup

From this directory:

```bash
npm install
```

Create a `.env` file in `server/`:

```dotenv
MONGODB_URI=mongodb+srv://username:password@cluster.example.mongodb.net/jobtrack
SESSION_SECRET=replace-with-a-long-random-secret
GOOGLE_CLIENT_ID=your-google-web-client-id

# Optional locally; these have defaults in the application.
PORT=5001
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
```

Required variables are `MONGODB_URI` and `SESSION_SECRET`. In production, `CLIENT_ORIGIN` is also required. Keep `.env` out of version control and use a strong, unique session secret.

## Running the server

```bash
npm run dev      # Start with nodemon
npm start        # Start with Node.js
```

The server listens on port `5001` by default. It connects to MongoDB before opening the HTTP listener.

## API areas

All API routes are mounted below `/api`:

| Area | Base path | Purpose |
| --- | --- | --- |
| Auth | `/api/auth` | CSRF token, registration, login, Google Sign-In, current user, profile, logout |
| Applications | `/api/applications` | List, create, update, read, and delete applications |
| Dashboard | `/api/dashboard` | Dashboard summary data |
| Resumes | `/api/resumes` | List, upload, download, and delete PDF/DOCX resumes |
| Calendar | `/api/calendar` | Monthly calendar data and reminders |

Most application, dashboard, resume, and calendar endpoints require an authenticated session. State-changing requests also require the CSRF token returned by `GET /api/auth/csrf`.

## Project structure

```text
├── controllers/    Request handlers and response shaping
├── dbConnect/      MongoDB connection helper
├── middlewares/    Auth, CSRF, upload, rate-limit, and validation middleware
├── models/         Mongoose schemas
├── routes/         Express route definitions
├── services/       Shared domain services
├── validators/     Zod request schemas
├── app.js          Express middleware and route setup
└── index.js        Environment loading, DB connection, and server startup
```

## Client integration

For local development, run the client on `http://localhost:5173` and the server on `http://localhost:5001`. Set the client's `VITE_API_BASE_URL` to `http://localhost:5001`. The server enables credentials and allows the Vite origin in development.

In production, set `NODE_ENV=production`, configure `CLIENT_ORIGIN` to the exact client origin, and serve the client over HTTPS. Production sessions use secure, cross-site cookies and the server trusts the first reverse proxy.

## Security notes

- Do not commit `.env` files or credentials.
- Use HTTPS in production.
- Use a different long random `SESSION_SECRET` for each environment.
- Configure Google OAuth authorized origins and redirect settings for the deployed client.
- Resume uploads are limited to PDF and DOCX files and are stored with their user records in MongoDB.

