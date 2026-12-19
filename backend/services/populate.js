// Only project the data required by the existing views.
const millOwner = { path: "millOwnerId", select: "name millProfile.millName millProfile.millLocation" };
const crop = { path: "cropId", select: "name season type" };
const requirement = { path: "requirementId", populate: [crop, millOwner] };
const farmer = { path: "farmerId", select: "name email phone address" };
const inspector = { path: "inspectorId", select: "name email" };
const offer = { path: "offerId", select: "-otp", populate: [requirement, farmer] };
module.exports = { millOwner, crop, requirement, farmer, inspector, offer };
