import { Router } from "express";
import {
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
} from "../../middleware/auth.js";
import {
  getBatches,
  getBatch,
  getMyBatches,
  postBatch,
  patchBatch,
  removeBatch,
  patchBatchStatus,
  getOrdersOfBatch,
} from "./batch.controller.js";

const router = Router();

// Public
router.get("/", getBatches);
router.get("/:id", getBatch);

// Operator
router.get("/mine/list", verifyToken, verifyOperator, getMyBatches);
router.post("/", verifyToken, verifyOperator, requireVerifiedOperator, postBatch);
router.patch("/:id", verifyToken, verifyOperator, requireVerifiedOperator, patchBatch);
router.delete("/:id", verifyToken, verifyOperator, requireVerifiedOperator, removeBatch);
router.patch(
  "/:id/status",
  verifyToken,
  verifyOperator,
  requireVerifiedOperator,
  patchBatchStatus,
);
router.get("/:id/orders", verifyToken, verifyOperator, getOrdersOfBatch);

export default router;
