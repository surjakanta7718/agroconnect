const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { SESSION_TTL_SECONDS } = require("../config/session");
const { requireCondition: check } = require("./errors");
const { clean, makeAssignment } = require("./roleService");
const publicUser = user => ({
    id: user._id, name: user.name, email: user.email, isActive: user.isActive,
    roles: user.roles.map(({ role, status }) => ({ role, status }))
});
const session = user => ({
    token: jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: SESSION_TTL_SECONDS, algorithm: "HS256" }),
    user: publicUser(user)
});
async function register(input) {
    const name = clean(input.name), email = clean(input.email).toLowerCase(),
        phone = clean(input.phone), address = clean(input.address), password = input.password;
    check(name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && phone && address, 400, "Valid name, email, phone and address required");
    check(typeof password === "string" && password.length >= 8 && Buffer.byteLength(password) <= 72, 400, "Password must be at least 8 characters and at most 72 bytes");
    const { assignment, millProfile } = makeAssignment(input.role, input);
    const user = await User.create({ name, email, phone, address, password: await bcrypt.hash(password, 10), roles: [assignment], millProfile });
    return session(user);
}
async function login(input) {
    check(typeof input.password === "string" && clean(input.email), 400, "Email and password required");
    const user = await User.findOne({ email: clean(input.email).toLowerCase() }).select("+password");
    check(user && user.isActive && await bcrypt.compare(input.password, user.password), 401, "Invalid credentials");
    return session(user);
}
module.exports = { register, login, publicUser };
