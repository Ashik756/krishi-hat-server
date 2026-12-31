import User from "./user.model.js";

export async function getMyProfile(email) {
  return User.findOne({ email }).select("-password").lean();
}

export async function updateMyProfile(email, data) {
  const user = await User.findOne({ email });
  if (!user) return null;

  const allowed = ["name", "image", "phone", "district", "address"];
  if (user.role === "operator") allowed.push("farmName");

  for (const key of allowed) {
    if (data[key] !== undefined) user[key] = data[key];
  }
  await user.save();
  return user.toObject();
}
