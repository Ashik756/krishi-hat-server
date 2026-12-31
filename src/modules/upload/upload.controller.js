import { uploadImageToImgbb } from "./upload.service.js";

export async function uploadImage(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: "Image file is required" });
    const result = await uploadImageToImgbb(req.file);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
