import User from "./user.model.js";
import { DISTRICTS } from "../order/districts.js";
import { httpError } from "../../lib/http-error.js";

export async function getMyProfile(email) {
  return User.findOne({ email }).select("-password").lean();
}

function cleanText(value, label, { max = 200, required = false } = {}) {
  const text = String(value ?? "").trim();
  if (required && !text) throw httpError(400, `${label} is required`);
  if (text.length > max) throw httpError(400, `${label} is too long`);
  return text;
}

export async function updateMyProfile(email, data = {}) {
  const user = await User.findOne({ email });
  if (!user) return null;

  // Email, role and verification are never editable from the profile (even if sent).
  if (data.name !== undefined) {
    user.name = cleanText(data.name, "Full name", { max: 80, required: true });
  }

  if (data.image !== undefined) {
    const image = String(data.image ?? "").trim();
    if (image && !/^https?:\/\/\S+$/i.test(image)) {
      throw httpError(400, "Profile photo must be a valid image URL");
    }
    if (image.length > 500) throw httpError(400, "Profile photo URL is too long");
    user.image = image;
  }

  if (data.phone !== undefined) {
    const phone = cleanText(data.phone, "Phone number", { max: 30 });
    if (phone && !/^[0-9+\-\s()]{6,25}$/.test(phone)) {
      throw httpError(400, "Enter a valid phone number");
    }
    user.phone = phone;
  }

  if (data.district !== undefined) {
    const district = cleanText(data.district, "District", { max: 80 });
    if (district && !DISTRICTS.includes(district)) {
      throw httpError(400, "Select a valid district");
    }
    user.district = district;
  }

  if (data.address !== undefined) {
    user.address = cleanText(data.address, "Address", { max: 400 });
  }

  if (user.role === "operator" && data.farmName !== undefined) {
    user.farmName = cleanText(data.farmName, "Farm / Group name", {
      max: 120,
      required: true,
    });
  }

  await user.save();
  const result = user.toObject();
  delete result.password;
  return result;
}
