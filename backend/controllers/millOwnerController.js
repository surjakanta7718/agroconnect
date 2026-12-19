const respond = require("./respond");
const service = require("../services/millRequirementService");
module.exports = {
    createMillRequirement: respond(req => service.create(req.user.id, req.body), 201),
    getMyRequirements: respond(req => service.list({ millOwnerId: req.user.id })),
    getAllActiveRequirements: respond(req => service.list({ status: "active", millOwnerId: { $ne: req.user.id } })),
    updateRequirementStatus: respond(req => service.updateStatus(req.user.id, req.params.requirementId, req.body.status))
};
