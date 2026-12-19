const test = require("node:test");
const assert = require("node:assert/strict");
const { hasRole, makeAssignment } = require("../services/roleService");
const roleCheck = require("../middleware/roleCheck");
test("same account has independently approved roles", () => {
    const user = { isActive: true, roles: [{ role: "farmer", status: "approved" }, { role: "mill_owner", status: "pending" }, { role: "inspector", status: "approved" }] };
    assert.equal(hasRole(user, "farmer"), true);
    assert.equal(hasRole(user, "mill_owner"), false);
    assert.equal(hasRole(user, "inspector"), true);
    assert.equal(hasRole({ ...user, isActive: false }, "farmer"), false);
});
test("public role assignment cannot request admin or override status", () => {
    assert.throws(() => makeAssignment("admin", {}), { status: 400 });
    assert.equal(makeAssignment("inspector", { status: "approved" }).assignment.status, "pending");
    assert.equal(makeAssignment("farmer", {}).assignment.status, "approved");
    assert.throws(() => makeAssignment("mill_owner", {}), { status: 400 });
    const result = makeAssignment("mill_owner", { licenseNo: "L1", millName: "Mill", millLocation: "Town" });
    assert.equal(result.assignment.status, "pending");
    assert.equal(result.millProfile.licenseNo, "L1");
});
test("middleware denies a pending role even when another role is approved", () => {
    const req = { user: { isActive: true, roles: [{ role: "farmer", status: "approved" }, { role: "mill_owner", status: "pending" }] } };
    const res = { status(code) { assert.equal(code, 403); return this; }, json(body) { assert.equal(body.error, "Approved role required"); } };
    roleCheck(["mill_owner"])(req, res, () => assert.fail("pending role granted"));
    let called = false;
    roleCheck(["farmer"])(req, res, () => { called = true; });
    assert.equal(called, true);
});
