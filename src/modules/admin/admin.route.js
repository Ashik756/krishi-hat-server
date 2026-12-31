import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middleware/auth.js";
import {
  getUsers,
  verifyUser,
  getStats,
  getBatches,
  getPayments,
} from "./admin.controller.js";

const router = Router();

router.get("/stats", verifyToken, verifyAdmin, getStats);
router.get("/users", verifyToken, verifyAdmin, getUsers);
router.patch("/users/:id/verify", verifyToken, verifyAdmin, verifyUser);
router.get("/batches", verifyToken, verifyAdmin, getBatches);
router.get("/payments", verifyToken, verifyAdmin, getPayments);

export default router;
