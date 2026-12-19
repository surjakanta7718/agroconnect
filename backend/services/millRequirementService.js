const MillRequirement = require("../models/MillRequirement");
const Crop = require("../models/Crop");
const { requireCondition: check } = require("./errors");
const { crop, millOwner } = require("./populate");
const positive = value => typeof value === "number" && Number.isFinite(value) && value > 0;
async function create(userId, input) {
    const { cropId, quality, requiredTotalQuantity, expectedRate } = input;
    check(cropId && positive(quality) && positive(requiredTotalQuantity) && positive(expectedRate), 400, "Crop and positive numeric quality, quantity and rate required");
    check(await Crop.exists({ _id: cropId }), 404, "Crop not found");
    const requirement = await MillRequirement.create({ millOwnerId: userId, cropId, quality, requiredTotalQuantity, expectedRate });
    await requirement.populate([crop, millOwner]);
    return { message: "Requirement created", requirement };
}
const list = filter => MillRequirement.find(filter).sort({ createdAt: -1 }).populate([crop, millOwner]).lean();
async function updateStatus(userId, id, status) {
    check(["active", "closed"].includes(status), 400, "Invalid status");
    const requirement = await MillRequirement.findOneAndUpdate(
        { _id: id, millOwnerId: userId, ...(status === "active" ? { requiredTotalQuantity: { $gt: 0 } } : {}) },
        { $set: { status } }, { new: true, runValidators: true }).populate([crop, millOwner]);
    check(requirement, 404, "Requirement not found or cannot be reopened");
    return { message: "Requirement status updated", requirement };
}
module.exports = { create, list, updateStatus, positive };
