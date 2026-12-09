const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const {
  csrfSynchronisedProtection,
  invalidCsrfTokenError,
} = require("./middlewares/csrfProtection");
const authRoutes = require("./routes/authRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const calendarRoutes = require("./routes/calendarRoutes");

const app = express();
const isProduction = process.env.NODE_ENV === "production";

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is not configured.");
}

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is not configured.");
}

if (isProduction && !process.env.CLIENT_ORIGIN) {
  throw new Error("CLIENT_ORIGIN is not configured for production.");
}

const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (!isProduction) {
  allowedOrigins.push("http://localhost:5173");
}

if (isProduction) {
  app.set("trust proxy", 1);
}

app.use(helmet());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(express.json({ limit: "100kb" }));

app.use(
  session({
    name: "jobtrack.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store: MongoStore.create({
      mongoUrl: process.env.MONGODB_URI,
      collectionName: "sessions",
      ttl: 24 * 60 * 60,
    }),
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000,
    },
  }),
);

app.use(csrfSynchronisedProtection);
app.use("/api/auth", authRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/calendar", calendarRoutes);

app.use((error, req, res, next) => {
  if (error === invalidCsrfTokenError) {
    return res.status(403).json({
      error: "Invalid or missing CSRF token.",
    });
  }

  return next(error);
});

module.exports = app;
