import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middleware/auth.js";
import {
  getActiveCrops,
  getAllCrops,
  postCrop,
  patchCrop,
  removeCrop,
} from "./crop.controller.js";

const router = Router();

// Public: active crops only
router.get("/", getActiveCrops);

// Admin: all crops including inactive
router.get("/all", verifyToken, verifyAdmin, getAllCrops);

// Admin CRUD
router.post("/", verifyToken, verifyAdmin, postCrop);
router.patch("/:id", verifyToken, verifyAdmin, patchCrop);
router.delete("/:id", verifyToken, verifyAdmin, removeCrop);

export default router;
