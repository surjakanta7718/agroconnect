const User = require("../models/User");
const bcrypt = require("bcryptjs");
const { hasRole } = require("../services/roleService");
module.exports = async () => {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
    const existing = await User.findOne({ email });
    if (existing) {
        if (!hasRole(existing, "admin")) throw new Error("Configured admin account exists without approved admin role; resolve manually");
        return;
    }
    try {
        await User.create({ name: "Admin", email, phone: "0000000000", address: "Admin Address",
            password: await bcrypt.hash(password, 10), roles: [{ role: "admin", status: "approved" }] });
    } catch (error) {
        if (error.code !== 11000 || !hasRole(await User.findOne({ email }), "admin")) throw error;
    }
};
