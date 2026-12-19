const respond = require("./respond");
const service = require("../services/inspectionService");
module.exports = {
    assignInspection: respond(req => service.assign(req.user.id, req.body), 201),
    getAllInspections: respond(() => service.list({})),
    getMyInspections: respond(req => service.list({ inspectorId: req.user.id })),
    getInspectionDetails: respond(req => service.details(req.user, req.params.inspectionId)),
    completeInspection: respond(req => service.complete(req.user.id, req.params.inspectionId, req.body))
};
