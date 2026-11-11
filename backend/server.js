require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const connectDB = require("./config/db");
const initializeAdmin = require("./config/initializeAdmin");

// Import routes
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const millRequirementRoutes = require("./routes/millRequirementRoutes");
const sellOfferRoutes = require("./routes/sellOfferRoutes");
const inspectionRoutes = require("./routes/inspectionRoutes");

const app = express();

// Connect to database
connectDB();

// Middleware
app.use(cors({
  origin: [
    'http://localhost:5050',
    'http://localhost:5173',
    'http://localhost:5174'
  ],
  methods: ['GET','POST','PUT','DELETE'],
  credentials: true
}));
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/mill-requirements", millRequirementRoutes);
app.use("/api/sell-offers", sellOfferRoutes);
app.use("/api/inspections", inspectionRoutes);

app.get("/health", (req, res) => {
  res.status(200).json({ message: "AgroConnect Backend running" });
});

const frontendDistPath = path.join(__dirname, "..", "frontend", "dist");
app.use(express.static(frontendDistPath));
app.get(/.*/, (req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ message: "API route not found" });
  }
  return res.sendFile(path.join(frontendDistPath, "index.html"));
});

// Initialize admin on startup
initializeAdmin();

const PORT = process.env.PORT || 5050;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
