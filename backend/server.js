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

const User = require('./models/User');
const errorHandler = require('./middleware/errorHandler');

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

app.use(errorHandler);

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

const PORT = process.env.PORT || 5050;
async function start() {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET required");
    await connectDB();
    if (await User.collection.findOne({ role: { $exists: true } })) throw new Error("Run the multi-role migration before starting");
    await User.init();
    await initializeAdmin();
    app.listen(PORT, () => console.log("Server running on port " + PORT));
}
start().catch(error => { console.error(error.message); process.exit(1); });
