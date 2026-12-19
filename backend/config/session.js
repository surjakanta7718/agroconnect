// One-day JWT and browser cookie share the same lifetime.
const SESSION_TTL_SECONDS = 24 * 60 * 60;
const production = process.env.NODE_ENV === "production";
const SESSION_COOKIE = production ? "__Host-agroconnect_session" : "agroconnect_session";
const cookieOptions = Object.freeze({
    httpOnly: true,
    secure: production,
    sameSite: "strict",
    path: "/"
});

function setSessionCookie(res, token) {
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_SECONDS * 1000 });
}
function clearSessionCookie(res) {
    res.clearCookie(SESSION_COOKIE, cookieOptions);
}

// Express can write cookies natively. Read only our JWT cookie, without
// accepting Authorization headers or ambiguous duplicate cookie names.
function readSessionCookie(header = "") {
    const matches = String(header).split(";").map(part => part.trim())
        .filter(part => part.startsWith(SESSION_COOKIE + "="));
    if (matches.length !== 1) return null;
    const token = matches[0].slice(SESSION_COOKIE.length + 1);
    return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) ? token : null;
}

module.exports = { SESSION_TTL_SECONDS, SESSION_COOKIE, cookieOptions,
    setSessionCookie, clearSessionCookie, readSessionCookie };
