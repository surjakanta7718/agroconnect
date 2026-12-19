const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const corsOptions = require("../config/cors");
const { requireCsrfHeader, CSRF_HEADER } = require("../middleware/csrf");
const { SESSION_COOKIE, cookieOptions } = require("../config/session");
const routes = require("../routes/authRoutes");

test("HTTP cookie login, registration, authentication, logout and CSRF (mocked database)", async t => {
    process.env.JWT_SECRET = "test-only-cookie-signing-secret";
    const id = "507f1f77bcf86cd799439011";
    const user = {
        _id: id, name: "Test Farmer", email: "farmer@example.test", isActive: true,
        password: await bcrypt.hash("test-password", 4),
        roles: [{ role: "farmer", status: "approved" }]
    };
    t.mock.method(User, "findOne", () => ({ select: async () => user }));
    t.mock.method(User, "findById", async () => user);
    t.mock.method(User, "create", async input => ({ ...input, _id: id, isActive: true }));
    const app = express();
    app.use(cors(corsOptions({ NODE_ENV: "production", APP_ORIGINS: "https://app.example.test" })));
    app.use("/api", requireCsrfHeader, express.json(), routes);
    app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const base = "http://127.0.0.1:" + server.address().port + "/api";
    const writes = { "Content-Type": "application/json", [CSRF_HEADER]: "1" };
    const data = { email: user.email, password: "test-password" };

    const blocked = await fetch(base + "/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    assert.equal(blocked.status, 403);

    const bad = await fetch(base + "/login", { method: "POST", headers: writes, body: JSON.stringify({ ...data, password: "wrong" }) });
    assert.equal(bad.status, 401);
    assert.equal(bad.headers.get("set-cookie"), null);

    const login = await fetch(base + "/login", { method: "POST", headers: writes, body: JSON.stringify(data) });
    assert.equal(login.status, 200);
    const json = await login.json();
    assert.equal(json.user.id, id);
    assert.equal(json.token, undefined);
    assert.equal(json.user.password, undefined);
    const setCookie = login.headers.get("set-cookie");
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Strict/i);
    assert.match(setCookie, /Max-Age=86400/i);
    assert.equal(/; Secure/i.test(setCookie), cookieOptions.secure);
    const cookie = setCookie.split(";")[0];
    const token = cookie.slice(SESSION_COOKIE.length + 1);
    assert.equal(jwt.verify(token, process.env.JWT_SECRET).id, id);

    assert.equal((await fetch(base + "/me")).status, 401);
    assert.equal((await fetch(base + "/me", { headers: { Authorization: "Bearer " + token } })).status, 401);
    const me = await fetch(base + "/me", { headers: { Cookie: cookie } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).user.roles[0].role, "farmer");
    const expired = jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: -1 });
    assert.equal((await fetch(base + "/me", { headers: { Cookie: SESSION_COOKIE + "=" + expired } })).status, 401);
    user.isActive = false;
    assert.equal((await fetch(base + "/me", { headers: { Cookie: cookie } })).status, 401);
    user.isActive = true;

    const register = await fetch(base + "/register", { method: "POST", headers: writes, body: JSON.stringify({
        ...data, name: "New Farmer", phone: "1234567890", address: "Test", role: "farmer"
    }) });
    assert.equal(register.status, 201);
    assert.match(register.headers.get("set-cookie"), /HttpOnly/i);
    assert.equal((await register.json()).token, undefined);

    assert.equal((await fetch(base + "/logout", { method: "POST", headers: { Cookie: cookie } })).status, 403);
    const logout = await fetch(base + "/logout", { method: "POST", headers: { Cookie: cookie, [CSRF_HEADER]: "1" } });
    assert.equal(logout.status, 204);
    assert.ok(logout.headers.get("set-cookie").startsWith(SESSION_COOKIE + "=;"));
    assert.match(logout.headers.get("set-cookie"), /Expires=Thu, 01 Jan 1970/i);
    assert.equal((await fetch(base + "/me")).status, 401);

    for (const origin of ["https://evil.example.test", "https://app.example.test"]) {
        const preflight = await fetch(base + "/logout", { method: "OPTIONS", headers: {
            Origin: origin, "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": CSRF_HEADER
        }});
        assert.equal(preflight.headers.get("access-control-allow-origin"),
            origin === "https://app.example.test" ? origin : null);
    }
});
