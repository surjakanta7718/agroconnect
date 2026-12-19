const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const { readSessionCookie } = require("../config/session");
module.exports = async (req, res, next) => {
    const token = readSessionCookie(req.get("Cookie"));
    if (!token) return res.status(401).json({ error: "Authentication required" });
    let decoded;
    try { decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }); }
    catch { return res.status(401).json({ error: "Invalid or expired token" }); }
    if (!mongoose.isValidObjectId(decoded.id)) return res.status(401).json({ error: "Invalid token" });
    try {
        const user = await User.findById(decoded.id);
        if (!user || !user.isActive) return res.status(401).json({ error: "Account unavailable" });
        req.user = user;
        next();
    } catch (error) { next(error); }
};
