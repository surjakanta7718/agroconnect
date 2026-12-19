const User = require("../models/User");
const Crop = require("../models/Crop");
const MillRequirement = require("../models/MillRequirement");
const { requireCondition: check } = require("./errors");
const { clean, verifyRole } = require("./roleService");
async function getAllUsers() {
    return User.find().select("name email phone isActive roles millProfile").lean();
}
async function createCrop(input) {
    const data = Object.fromEntries(["name", "season", "type"].map(k => [k, clean(input[k])]));
    check(Object.values(data).every(Boolean), 400, "Name, season and type required");
    return { message: "Crop created", crop: await Crop.create(data) };
}
async function deleteCrop(id) {
    check(!await MillRequirement.exists({ cropId: id }), 409, "Crop is referenced by requirements");
    check(await Crop.findByIdAndDelete(id), 404, "Crop not found");
    return { message: "Crop deleted" };
}
module.exports = { getAllUsers, verifyRole, createCrop, getAllCrops: () => Crop.find().lean(), deleteCrop };
