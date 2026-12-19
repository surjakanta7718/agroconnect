const { CSRF_HEADER } = require("../middleware/csrf");

// Same-origin production requests need no CORS allowlist. A separate frontend
// must be same-site and explicitly configured with exact trusted origin(s).
function corsOptions(env = process.env) {
    const trusted = new Set(env.NODE_ENV === "production" ? [] : [
        "http://localhost:5050", "http://localhost:5173", "http://localhost:5174"
    ]);
    for (const value of (env.APP_ORIGINS || "").split(",").map(v => v.trim()).filter(Boolean)) {
        const parsed = new URL(value);
        if (parsed.origin !== value || !["https:", "http:"].includes(parsed.protocol) ||
            (env.NODE_ENV === "production" && parsed.protocol !== "https:")) {
            throw new Error("APP_ORIGINS must contain exact trusted HTTP(S) origins (HTTPS in production)");
        }
        trusted.add(value);
    }
    return {
        origin: [...trusted],
        methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", CSRF_HEADER],
        credentials: true
    };
}

module.exports = corsOptions;
