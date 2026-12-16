const { hasRole } = require("../services/roleService");
module.exports = allowedRoles => (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Authentication required" });
    if (!allowedRoles.some(role => hasRole(req.user, role))) {
        return res.status(403).json({ error: "Approved role required" });
    }
    next();
};
