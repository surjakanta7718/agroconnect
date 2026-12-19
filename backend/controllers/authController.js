const respond = require("./respond");
const auth = require("../services/authService");
const roles = require("../services/roleService");
const { setSessionCookie, clearSessionCookie } = require("../config/session");

// Keep the signed JWT on the server-to-browser Set-Cookie path only.
const establishSession = (handler, status = 200) => async (req, res, next) => {
    try {
        const { token, user } = await handler(req.body);
        setSessionCookie(res, token);
        res.status(status).json({ user });
    } catch (error) { next(error); }
};

module.exports = {
    register: establishSession(auth.register, 201),
    login: establishSession(auth.login),
    logout: (req, res) => {
        clearSessionCookie(res);
        res.status(204).end();
    },
    me: respond(req => ({ user: auth.publicUser(req.user) })),
    requestRole: respond(async req => ({ user: auth.publicUser(await roles.requestRole(req.user.id, req.body)) }), 201)
};
