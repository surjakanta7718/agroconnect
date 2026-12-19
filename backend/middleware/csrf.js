// A non-simple request header forces cross-origin browser requests through
// CORS preflight. Do not allow untrusted origins in the credentialed CORS policy.
const CSRF_HEADER = "X-AgroConnect-CSRF";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function requireCsrfHeader(req, res, next) {
    if (SAFE_METHODS.has(req.method) || req.get(CSRF_HEADER) === "1") return next();
    return res.status(403).json({ error: "CSRF protection: required request header missing" });
}

module.exports = { CSRF_HEADER, requireCsrfHeader };
