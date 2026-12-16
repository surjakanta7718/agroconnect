const SellOffer = require("../models/SellOffer");
const Inspection = require("../models/Inspection");
const User = require("../models/User");
const MillRequirement = require("../models/MillRequirement");
const { requireCondition: check } = require("./errors");
const { hasRole } = require("./roleService");
const { positive } = require("./millRequirementService");
const { inspector, offer } = require("./populate");
const list = filter => Inspection.find(filter).sort({ createdAt: -1 }).populate([inspector, offer]).lean();
async function assign(adminId, input) {
    const { offerId, inspectorId } = input;
    check(offerId && inspectorId, 400, "Offer and inspector required");
    const assignee = await User.findById(inspectorId);
    check(hasRole(assignee, "inspector"), 400, "Inspector must have an approved role");
    check(String(adminId) !== String(inspectorId), 403, "Cannot assign yourself");
    const current = await SellOffer.findById(offerId);
    check(current, 404, "Offer not found");
    const requirement = await MillRequirement.findById(current.requirementId);
    check(requirement?.status === "active", 409, "Requirement unavailable");
    check(![current.farmerId, requirement.millOwnerId].some(id => String(id) === String(inspectorId)), 403, "Inspector cannot inspect their own sale or mill");
    check(![current.farmerId, requirement.millOwnerId].some(id => String(id) === String(adminId)), 403, "Cannot assign inspection for your own transaction");
    const claimed = await SellOffer.findOneAndUpdate({ _id: offerId, status: "pending" }, { $set: { status: "assignedToInspector" } });
    check(claimed, 409, "Offer already assigned or completed");
    let inspection;
    try { inspection = await Inspection.create({ inspectorId, offerId }); }
    catch (error) {
        // Standalone MongoDB: best-effort compensation, not a multi-document transaction.
        await SellOffer.updateOne({ _id: offerId, status: "assignedToInspector" }, { $set: { status: "pending" } });
        throw error;
    }
    await inspection.populate([inspector, offer]);
    return { message: "Inspection assigned", inspection };
}
async function details(user, id) {
    const inspection = await Inspection.findById(id).populate([inspector, offer]);
    check(inspection, 404, "Inspection not found");
    const owned = hasRole(user, "inspector") && String(inspection.inspectorId?._id) === user.id;
    const farmer = hasRole(user, "farmer") && String(inspection.offerId?.farmerId?._id) === user.id;
    const mill = hasRole(user, "mill_owner") && String(inspection.offerId?.requirementId?.millOwnerId?._id) === user.id;
    check(owned || farmer || mill || hasRole(user, "admin"), 404, "Inspection not found");
    return inspection;
}
async function complete(userId, id, input) {
    const { quantityReal, finalRate, otpFromFarmer, transactionStatus } = input;
    check(["accept", "reject"].includes(transactionStatus), 400, "Invalid transaction status");
    const accepted = transactionStatus === "accept";
    check(!accepted || (positive(quantityReal) && positive(finalRate) && Number.isFinite(quantityReal * finalRate) && typeof otpFromFarmer === "string"), 400, "Positive quantity, rate and OTP required");
    const inspection = await Inspection.findOne({ _id: id, inspectorId: userId, isTransactionCompleted: false });
    check(inspection, 404, "Assigned incomplete inspection not found");
    const current = await SellOffer.findOne({ _id: inspection.offerId, status: "assignedToInspector" }).select("+otp");
    check(current, 409, "Offer is not awaiting inspection");
    const requirement = await MillRequirement.findById(current.requirementId);
    check(requirement, 404, "Requirement not found");
    check(![current.farmerId, requirement.millOwnerId].some(x => String(x) === String(userId)), 403, "Conflict of interest");
    check(!accepted || current.otp === otpFromFarmer, 400, "OTP does not match");
    // Claim completion atomically to prevent repeat execution.
    const updated = await Inspection.findOneAndUpdate(
        { _id: id, inspectorId: userId, isTransactionCompleted: false },
        { $set: { isTransactionCompleted: true, transactionStatus, quantityReal: accepted ? quantityReal : 0,
            finalRate: accepted ? finalRate : 0, amount: accepted ? quantityReal * finalRate : 0 } }, { new: true, runValidators: true });
    check(updated, 409, "Inspection already completed");
    if (accepted) {
        const reduced = await MillRequirement.findOneAndUpdate(
            { _id: requirement._id, status: "active", requiredTotalQuantity: { $gte: quantityReal } },
            [{ $set: { requiredTotalQuantity: { $subtract: ["$requiredTotalQuantity", quantityReal] } } },
             { $set: { status: { $cond: [{ $lte: ["$requiredTotalQuantity", 0] }, "closed", "active"] } } }],
            { new: true });
        if (!reduced) {
            await Inspection.updateOne({ _id: id }, { $set: { isTransactionCompleted: false, transactionStatus: "pending", quantityReal: null, finalRate: null, amount: null } });
            check(false, 409, "Insufficient remaining quantity or requirement closed");
        }
    }
    await SellOffer.updateOne({ _id: current._id, status: "assignedToInspector" }, { $set: { status: transactionStatus } });
    await updated.populate([inspector, offer]);
    return { message: "Inspection completed", inspection: updated };
}
module.exports = { assign, list, details, complete };
