const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const session = require("../config/session");
const { CSRF_HEADER, requireCsrfHeader } = require("../middleware/csrf");
const corsOptions = require("../config/cors");

test("cookie reader accepts only a single well-formed session JWT", () => {
    const name = session.SESSION_COOKIE;
    assert.equal(session.readSessionCookie("unrelated=x; " + name + "=a.b.c"), "a.b.c");
    for (const header of [undefined, "", name + "=invalid", name + "=a.b.c; " + name + "=d.e.f",
        "other_" + name + "=a.b.c", name + "=a.b.c%20"]) {
        assert.equal(session.readSessionCookie(header), null);
    }
});

test("cookie write and clear use the same name and security attributes", () => {
    let written, cleared;
    const response = {
        cookie(...args) { written = args; },
        clearCookie(...args) { cleared = args; }
    };
    session.setSessionCookie(response, "a.b.c");
    session.clearSessionCookie(response);
    assert.deepEqual(written, [session.SESSION_COOKIE, "a.b.c", {
        ...session.cookieOptions, maxAge: 86400000
    }]);
    assert.deepEqual(cleared, [session.SESSION_COOKIE, session.cookieOptions]);
    assert.equal(session.cookieOptions.httpOnly, true);
    assert.equal(session.cookieOptions.sameSite, "strict");
    assert.equal("domain" in session.cookieOptions, false);
});

test("production session cookie is Secure and host-only", () => {
    const config = JSON.parse(execFileSync(process.execPath, ["-e",
        "const s=require(" + JSON.stringify(require.resolve("../config/session")) + ");console.log(JSON.stringify({name:s.SESSION_COOKIE,options:s.cookieOptions}))"
    ], { env: { ...process.env, NODE_ENV: "production" }, encoding: "utf8" }));
    assert.deepEqual(config, { name: "__Host-agroconnect_session", options: {
        httpOnly: true, secure: true, sameSite: "strict", path: "/"
    }});
});

test("all unsafe HTTP methods need the custom CSRF header", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
        let code, nextCalled = false;
        const response = { status(value) { code = value; return this; }, json() {} };
        requireCsrfHeader({ method, get: () => undefined }, response, () => { nextCalled = true; });
        assert.equal(code, 403);
        assert.equal(nextCalled, false);
        requireCsrfHeader({ method, get: name => name === CSRF_HEADER ? "1" : undefined }, response, () => { nextCalled = true; });
        assert.equal(nextCalled, true);
    }
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
        let nextCalled = false;
        requireCsrfHeader({ method, get: () => undefined }, {}, () => { nextCalled = true; });
        assert.equal(nextCalled, true);
    }
});

test("credentialed CORS only allows exact trusted origins", () => {
    const opts = corsOptions({ NODE_ENV: "production", APP_ORIGINS: "https://app.example.com" });
    assert.deepEqual(opts.origin, ["https://app.example.com"]);
    assert.equal(opts.credentials, true);
    assert.ok(opts.allowedHeaders.includes(CSRF_HEADER));
    assert.deepEqual(corsOptions({ NODE_ENV: "production" }).origin, []);
    assert.throws(() => corsOptions({ APP_ORIGINS: "*" }));
    assert.throws(() => corsOptions({ NODE_ENV: "production", APP_ORIGINS: "http://app.example.com" }));
    assert.throws(() => corsOptions({ APP_ORIGINS: "https://app.example.com/path" }));
    assert.ok(corsOptions({ NODE_ENV: "development" }).origin.includes("http://localhost:5173"));
});
