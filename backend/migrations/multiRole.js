// Run offline after backing up MongoDB; legacy apps must be stopped.
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
async function migrate() {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!adminEmail) throw new Error("ADMIN_EMAIL is required");
    await mongoose.connect(process.env.MONGODB_URI);
    const users = User.collection;
    // Prevent normalized emails from colliding before performing writes.
    const seen = new Set();
    for await (const user of users.find({}, { projection: { email: 1 } })) {
        const email = user.email?.trim().toLowerCase();
        if (!email || seen.has(email)) throw new Error("Resolve missing/duplicate normalized emails before migration");
        seen.add(email);
    }
    let count = 0;
    for await (const user of users.find({ role: { $exists: true } })) {
        if (!["farmer", "mill_owner", "inspector", "admin"].includes(user.role)) throw new Error("Unexpected legacy role");
        const email = user.email.trim().toLowerCase();
        const status = user.role === "admin"
            ? (email === adminEmail && user.isVerified === true ? "approved" : "suspended")
            : (user.isVerified === true ? "approved" : "pending");
        const update = { email, isActive: user.isActive !== false, roles: [{ role: user.role, status, requestedAt: user.createdAt || new Date() }] };
        if (user.role === "mill_owner") {
            if (![user.licenseNo, user.millName, user.millLocation].every(Boolean)) throw new Error("Incomplete legacy mill profile; repair before migration");
            update.millProfile = { licenseNo: user.licenseNo, millName: user.millName, millLocation: user.millLocation };
        }
        const result = await users.updateOne({ _id: user._id, role: user.role, roles: { $exists: false } },
            { $set: update, $unset: { role: "", isVerified: "", licenseNo: "", millName: "", millLocation: "" } });
        if (!result.modifiedCount) throw new Error("Mixed schema or concurrent update; inspect before retry");
        count++;
    }
    await User.init();
    console.log("Migrated users:", count);
}
migrate().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
