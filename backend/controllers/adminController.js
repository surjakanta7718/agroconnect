const respond = require("./respond");
const service = require("../services/adminService");
module.exports = {
    getAllUsers: respond(() => service.getAllUsers()),
    verifyUser: respond(async req => ({ message: "Role status updated", user: await service.verifyRole(req.user.id, req.params.userId, req.params.role, req.body.status) })),
    createCrop: respond(req => service.createCrop(req.body), 201),
    getAllCrops: respond(() => service.getAllCrops()),
    deleteCrop: respond(req => service.deleteCrop(req.params.cropId))
};
