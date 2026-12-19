const mongoose = require("mongoose");

const ROLES = ["farmer", "mill_owner", "inspector", "admin"];
const roleSchema = new mongoose.Schema({
    role: { type: String, enum: ROLES, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], required: true },
    requestedAt: { type: Date, default: Date.now },
    verifiedAt: Date,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
}, { _id: false });
const millProfileSchema = new mongoose.Schema({
    licenseNo: { type: String, required: true, trim: true },
    millName: { type: String, required: true, trim: true },
    millLocation: { type: String, required: true, trim: true }
}, { _id: false });

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    address: { type: String, required: true, trim: true },
    password: { type: String, required: true, select: false },
    isActive: { type: Boolean, default: true },
    roles: {
        type: [roleSchema],
        validate: {
            validator: roles => roles.length > 0 && new Set(roles.map(r => r.role)).size === roles.length,
            message: "Roles must be nonempty and unique"
        }
    },
    millProfile: { type: millProfileSchema, default: undefined }
}, { timestamps: true });
userSchema.index({ "roles.role": 1, "roles.status": 1 });
module.exports = mongoose.model("User", userSchema);
