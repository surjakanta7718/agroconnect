// MVC adapter: controllers translate HTTP input/output; services own business rules.
module.exports = (handler, status = 200) => async (req, res, next) => {
    try { res.status(status).json(await handler(req)); }
    catch (error) { next(error); }
};
