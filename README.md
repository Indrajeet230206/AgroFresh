# AgroFresh — Farm-to-Table Marketplace

AgroFresh is a full-stack agricultural e-commerce web application connecting local farmers directly with buyers. Built with **Node.js**, **Express**, **MongoDB (Mongoose)**, **EJS**, **Cloudinary**, and **Google Gemini AI**, it features a responsive frosted-glass UI, role-based dashboards, verified farmer ratings, and AI crop/soil diagnostics.

---

## Key Features

### Marketplace & Buyers
- **Category & Search Filtering**: Browse produce across **Vegetables**, **Fruits**, **Grains**, **Spices**, **Dairy**, and **Pulses** with live keyword search and client-side sorting (Featured, Price Low/High, Name A–Z/Z–A).
- **3-Column Borderless Produce Grid**: Responsive layout (3 columns on desktop, 2 on tablet, 1 horizontal row per item on mobile) with frosted sticky navigation and parallax hero layering.
- **Session Shopping Cart & Atomic Checkout**: Quantity validation against live stock, automatic stock deduction with rollback protection on checkout failures, and saved delivery addresses for one-click checkout.
- **Order Tracking & Verified Farmer Reviews**: View order history (`/my-orders`) and submit/update 1–5 star ratings and reviews on farmer storefronts (`/farmer/:id`) after an order is marked `Delivered`.

### Farmers
- **Farmer Dashboard (`/farmer/dashboard`)**: View order and listing stats, inspect incoming customer orders, and update statuses (`Pending`, `Confirmed`, `Shipped`, `Delivered`, `Cancelled`). Finalized orders (`Delivered` / `Cancelled`) are locked against further edits, and cancelling an order automatically restores product stock.
- **Product Management**: Create, edit, and delete listings with Cloudinary image uploads (5 MB max, image mimetype validation), pricing, units (`kg`, `g`, `litre`, `dozen`, `piece`, `bunch`, `quintal`), and stock counts.
- **AI Farming Tools**:
  - **Plant Disease Detector (`/farmer/disease-ai`)**: Upload crop/leaf photos for Gemini AI diagnosis and treatment suggestions (rate-limited, sanitized HTML output).
  - **Soil & pH Analyzer (`/farmer/soil-ai`)**: Upload soil photos for Gemini AI soil type estimation, pH range, and crop recommendations.
- **Public Storefront & Profile**: Manage farm location, bio, contact details, and saved addresses (`/profile`).

### Admin & Security
- **Admin Dashboard (`/admin/dashboard`)**: View platform stats, all orders, all products, and registered users, with protected user/farmer deletion (`POST /admin/delete-user/:id`) that cascades to remove associated listings and reviews.
- **Security**: `bcrypt` password hashing, MongoDB-backed sessions (`connect-mongo`) with session regeneration on login/signup, `express-rate-limit` on auth and AI routes, ReDoS-safe search regex escaping, security headers, and `/health` endpoint for deployment probes.

---

## Tech Stack

- **Backend**: Node.js (`>=20`), Express 5, Mongoose 9
- **Templating & UI**: EJS, custom CSS (frosted glass aesthetic, parallax scroll), vanilla JavaScript
- **Database & Sessions**: MongoDB Atlas, `express-session`, `connect-mongo`
- **Media & AI**: Cloudinary (`multer` + `multer-storage-cloudinary`), `@google/generative-ai`

---

## Project Structure

```text
AgroFresh/
├── config/
│   └── cloudinary.js        # Multer + Cloudinary image upload config (5 MB limit)
├── controllers/             # Auth, Product, Cart, Farmer, Admin, AI, Profile logic
├── middleware/
│   └── auth.js              # Session auth & role guards (buyer, farmer, admin)
├── models/
│   ├── User.js              # Users, saved addresses & cascade delete hooks
│   ├── Product.js           # Product schema (category, unit, price, stock, farmerId)
│   ├── Order.js             # Order schema & delivery statuses
│   └── Review.js            # Verified farmer reviews (unique per buyer-farmer pair)
├── public/
│   ├── css/style.css        # Responsive styles & frosted glass UI
│   └── js/main.js           # Navbar drawer, toasts, confirm dialogs, sort & parallax
├── routes/                  # Express route definitions
├── views/                   # EJS templates (products, farmer, cart, orders, profile, admin, auth)
├── init.js                  # Database seed script (--reset supported)
├── server.js                # Express app entry point & middleware setup
└── package.json
```

---

## Local Setup

### 1. Prerequisites
- **Node.js** `>= 20`
- **MongoDB Atlas** (or local MongoDB URI)
- **Cloudinary** account (for product/AI image uploads)
- **Google Gemini API Key** (for Plant Disease & Soil AI tools)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory:

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=your_mongodb_connection_string
SESSION_SECRET=your_long_random_session_secret
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
GEMINI_API_KEY=your_gemini_api_key
```

### 4. Seed Sample Data (Optional)
Populate sample farmers, a buyer account, produce listings, sample orders, and reviews:

```bash
node init.js
```

To reset and re-seed test `@testfarmer.com` and `@testbuyer.com` accounts cleanly:

```bash
node init.js --reset
```

### 5. Run the Server
```bash
npm start
```
Open `http://localhost:3000` in your browser (or `http://localhost:3000/health` to verify database connectivity).

---

## Demo Test Accounts (from `init.js`)

Password for all seeded test accounts: `password123`

- **Farmers**: `ramesh@testfarmer.com`, `suresh@testfarmer.com`, `anita@testfarmer.com`, `priya@testfarmer.com`, `vijay@testfarmer.com`, `meena@testfarmer.com`, `harish@testfarmer.com`
- **Buyer**: `buyer@testbuyer.com`

---

## Deployment (Railway)

1. Push the repository to GitHub (`.env` and `node_modules/` are ignored via `.gitignore`).
2. Allow cloud access (`0.0.0.0/0`) in **MongoDB Atlas → Network Access**.
3. Create a **New Project → Deploy from GitHub Repo** on Railway.
4. Set all environment variables in Railway (**Variables** tab), setting `NODE_ENV=production` *(do not set `PORT` manually; Railway injects it automatically)*.
5. Generate a public domain under **Settings → Networking** and verify `/health` returns `{"status":"ok","db":"connected"}`.
