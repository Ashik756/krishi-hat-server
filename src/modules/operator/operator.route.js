import { Router } from "express";
import { verifyToken, verifyOperator } from "../../middleware/auth.js";
import { getStats } from "./operator.controller.js";

const router = Router();

router.get("/stats", verifyToken, verifyOperator, getStats);

export default router;
