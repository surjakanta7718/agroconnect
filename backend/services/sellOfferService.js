const { randomInt } = require("node:crypto");
const SellOffer = require("../models/SellOffer");
const MillRequirement = require("../models/MillRequirement");
const Inspection = require("../models/Inspection");
const { requireCondition: check } = require("./errors");
const { hasRole } = require("./roleService");
const { positive } = require("./millRequirementService");
const { requirement, farmer } = require("./populate");
async function create(userId, input) {
    const { requirementId, approxQuantitySell } = input;
    check(requirementId && positive(approxQuantitySell), 400, "Requirement and positive quantity required");
    const req = await MillRequirement.findById(requirementId);
    check(req, 404, "Requirement not found");
    check(String(req.millOwnerId) !== String(userId), 403, "Cannot sell to your own mill");
    check(req.status === "active" && approxQuantitySell <= req.requiredTotalQuantity, 400, "Requirement closed or quantity unavailable");
    const otp = String(randomInt(100000, 1000000));
    const offer = await SellOffer.create({ requirementId, farmerId: userId, approxQuantitySell, otp });
    await offer.populate([requirement, farmer]);
    const data = offer.toObject();
    delete data.otp;
    return { message: "Offer created", offer: data, otp };
}
const list = (filter, includeOtp = false) => SellOffer.find(filter)
    .select(includeOtp ? "+otp" : "-otp").sort({ createdAt: -1 }).populate([requirement, farmer]).lean();
async function details(user, id) {
    const offer = await SellOffer.findById(id).populate([requirement, farmer]);
    check(offer, 404, "Offer not found");
    const owner = hasRole(user, "farmer") && String(offer.farmerId?._id) === user.id;
    const mill = hasRole(user, "mill_owner") && String(offer.requirementId?.millOwnerId?._id) === user.id;
    const assigned = hasRole(user, "inspector") && await Inspection.exists({ offerId: id, inspectorId: user.id });
    check(owner || mill || assigned || hasRole(user, "admin"), 404, "Offer not found");
    return offer;
}
module.exports = { create, list, details };
