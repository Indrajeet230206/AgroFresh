// Import the tools we installed
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const flash = require("connect-flash");
const session = require("express-session");
const MongoStore = require("connect-mongo").MongoStore;
const rateLimit = require("express-rate-limit");
const multer = require("multer");

require("dotenv").config(); // Loads our hidden variables from the .env file

const requiredEnv = ["MONGODB_URI", "SESSION_SECRET"];
const missingEnv = requiredEnv.filter((key) => !process.env[key]);
if (missingEnv.length > 0) {
  console.error(`Missing required environment variable(s): ${missingEnv.join(", ")}`);
  process.exit(1);
}

// Only override DNS in local development; allow cloud providers to manage DNS in production
if (process.env.NODE_ENV !== "production") {
  const dns = require("dns");
  dns.setServers(["1.1.1.1", "8.8.8.8"]);
}

// Ensure database models are registered
require("./models/User");
require("./models/Product");
require("./models/Order");
require("./models/Review");

// Initialize Express
const app = express();
app.disable("x-powered-by");

// Basic security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// --- Configuration ---
// Tell Express to use EJS for our views
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Tell Express where to find static files (CSS, JS, images)
app.use(express.static(path.join(__dirname, "public")));

// Prevent browsers from caching dynamic HTML responses (avoids stale flash messages on Back navigation)
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

// Allow Express to read data sent from HTML forms
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Set up sessions with MongoDB store
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000,
    },
  }),
);

// Initialize flash messages
app.use(flash());

/// --- Make Session & Flash Data Available to All EJS Templates ---
app.use((req, res, next) => {
  res.locals.user = req.session;
  // Make flash messages available globally in HTML
  res.locals.success_msg = req.flash("success");
  res.locals.error_msg = req.flash("error");
  next();
});


// --- Import and Use Routes ---
const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const farmerRoutes = require("./routes/farmerRoutes");
const adminRoutes = require("./routes/adminRoutes");
const aiRoutes = require("./routes/aiRoutes");
const profileRoutes = require("./routes/profileRoutes");

// --- Rate Limiting (Brute-force and AI Quota Protection) ---
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20, // 20 attempts per window
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (req, res) => {
    req.flash("error", "Too many attempts from this IP. Please try again after 15 minutes.");
    res.redirect("/login");
  },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 5, // 5 requests per minute
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (req, res) => {
    req.flash("error", "AI analysis limit reached. Please wait a minute before analyzing another photo.");
    res.redirect(req.originalUrl || "/");
  },
});

app.post("/login", authLimiter);
app.post("/register", authLimiter);
app.post("/farmer/disease-ai", aiLimiter);
app.post("/farmer/soil-ai", aiLimiter);

// Use routes (mount aiRoutes before farmerRoutes so /farmer/disease-ai & /farmer/soil-ai match before /farmer/:id)
app.use("/", authRoutes);
app.use("/", productRoutes);
app.use("/", cartRoutes);
app.use("/", aiRoutes);
app.use("/", farmerRoutes);
app.use("/", adminRoutes);
app.use("/", profileRoutes);

// Health check endpoint for deployment probes
app.get("/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "degraded",
    db: dbReady ? "connected" : "disconnected",
  });
});

// --- 404 Handler (catch unmatched routes) ---
app.use((req, res) => {
  res.status(404).render("404", { title: "Page Not Found" });
});

// --- Global Error Handler ---
// Must have 4 parameters so Express recognises it as an error-handling middleware
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error("[Error]", err);

  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE"
      ? "Image is too large. Maximum allowed size is 5 MB."
      : "File upload error: " + err.message;
    if (req.flash) req.flash("error", msg);
    return res.redirect(req.get("Referrer") || "/");
  }

  if (err && err.status === 400 && req.flash) {
    req.flash("error", err.message || "Invalid request.");
    return res.redirect(req.get("Referrer") || "/");
  }

  const status = err.status || err.statusCode || 500;
  res.status(status).send("Something went wrong. Please try again later.");
});

// --- Database Connection & Start Server ---
const PORT = process.env.PORT || 3000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("Successfully connected to MongoDB!");
    console.log("Connected to:", mongoose.connection.host);
    console.log("Database:", mongoose.connection.name);

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database connection failed:", error);
    process.exit(1);
  });
