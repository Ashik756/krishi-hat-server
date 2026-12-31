import { Router } from "express";
import multer from "multer";
import { verifyToken } from "../../middleware/auth.js";
import { uploadImage } from "./upload.controller.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "image"));
    }
    cb(null, true);
  },
});

const router = Router();

router.post("/", verifyToken, upload.single("image"), uploadImage);

export default router;
