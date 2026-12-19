module.exports = (err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === 11000) return res.status(409).json({ error: "Email, phone or record already exists" });
    if (err.name === "ValidationError" || err.name === "CastError") {
        return res.status(400).json({ error: "Invalid input" });
    }
    const status = err.status || 500;
    if (status >= 500) console.error(err.name, err.message);
    res.status(status).json({ error: status >= 500 ? "Internal server error" : err.message });
};
