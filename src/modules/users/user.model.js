import mongoose from "mongoose";

// BetterAuth stores its users in the "users" collection (usePlural: true).
const userSchema = new mongoose.Schema(
  {
    name: String,
    email: { type: String, required: true },
    role: { type: String, enum: ["user", "operator", "admin"], default: "user" },
    phone: String,
    district: String,
    address: String,
    farmName: String,
    isVerified: { type: Boolean, default: false },
    image: String,
  },
  { collection: "users", timestamps: true, strict: false },
);

export default mongoose.models.User || mongoose.model("User", userSchema);
