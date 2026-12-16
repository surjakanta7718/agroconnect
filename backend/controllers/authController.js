const respond = require("./respond");
const auth = require("../services/authService");
const roles = require("../services/roleService");
module.exports = {
    register: respond(req => auth.register(req.body), 201),
    login: respond(req => auth.login(req.body)),
    me: respond(req => ({ user: auth.publicUser(req.user) })),
    requestRole: respond(async req => ({ user: auth.publicUser(await roles.requestRole(req.user.id, req.body)) }), 201)
};
