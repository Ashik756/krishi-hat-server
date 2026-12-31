import mongoose from "mongoose";
import User from "../users/user.model.js";
import { httpError } from "../../lib/http-error.js";

const USER_FIELDS =
  "name email image role phone district address farmName isVerified createdAt";

export async function listUsers(role) {
  const query = {};
  if (role && role !== "all") {
    if (!["user", "operator", "admin"].includes(role)) {
      throw httpError(400, "Invalid role filter");
    }
    query.role = role;
  }
  return User.find(query).select(USER_FIELDS).sort({ createdAt: -1 }).lean();
}

export async function setOperatorVerification(userId, isVerified) {
  if (!mongoose.isValidObjectId(userId)) throw httpError(404, "User not found");
  if (typeof isVerified !== "boolean") {
    throw httpError(400, "isVerified must be true or false");
  }

  const user = await User.findById(userId);
  if (!user) throw httpError(404, "User not found");
  if (user.role !== "operator") {
    throw httpError(400, "Only operator accounts can be verified");
  }

  user.isVerified = isVerified;
  await user.save();

  const result = user.toObject();
  delete result.password;
  return result;
}
