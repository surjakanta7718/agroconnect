const User = require("../models/User");
const { requireCondition: check } = require("./errors");
const PUBLIC_ROLES = ["farmer", "mill_owner", "inspector"];
const hasRole = (user, role) => !!user?.isActive && user.roles?.some(r => r.role === role && r.status === "approved");
const clean = value => typeof value === "string" ? value.trim() : "";
function makeAssignment(role, input) {
    check(PUBLIC_ROLES.includes(role), 400, "Invalid public role");
    const assignment = { role, status: role === "farmer" ? "approved" : "pending", requestedAt: new Date() };
    let millProfile;
    if (role === "mill_owner") {
        millProfile = Object.fromEntries(["licenseNo", "millName", "millLocation"].map(k => [k, clean(input[k])]));
        check(Object.values(millProfile).every(Boolean), 400, "Mill license, name and location are required");
    }
    return { assignment, millProfile };
}
async function requestRole(userId, input) {
    const { assignment, millProfile } = makeAssignment(input.role, input);
    // The predicate and push execute atomically, including concurrent duplicate requests.
    const update = { $push: { roles: assignment } };
    if (millProfile) update.$set = { millProfile };
    const user = await User.findOneAndUpdate(
        { _id: userId, isActive: true, "roles.role": { $ne: assignment.role } },
        update, { new: true, runValidators: true }
    );
    check(user, 409, "Role already requested or account unavailable");
    return user;
}
async function verifyRole(adminId, userId, role, status) {
    check(PUBLIC_ROLES.includes(role), 400, "Cannot change administrative role here");
    check(["approved", "rejected", "suspended"].includes(status), 400, "Invalid role status");
    check(String(adminId) !== String(userId), 403, "Cannot review your own roles");
    const user = await User.findOneAndUpdate(
        { _id: userId, roles: { $elemMatch: { role } } },
        { $set: { "roles.$.status": status, "roles.$.verifiedBy": adminId, "roles.$.verifiedAt": new Date() } },
        { new: true, runValidators: true }
    );
    check(user, 404, "Role assignment not found");
    return user;
}
module.exports = { PUBLIC_ROLES, hasRole, makeAssignment, requestRole, verifyRole, clean };
