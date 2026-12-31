import { getMyProfile, updateMyProfile } from "./user.service.js";

export async function getMe(req, res, next) {
  try {
    const user = await getMyProfile(req.user.email);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    const user = await updateMyProfile(req.user.email, req.body || {});
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    next(err);
  }
}
