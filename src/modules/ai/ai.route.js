import { Router } from "express";
import { verifyToken, verifyUser } from "../../middleware/auth.js";
import { postChat } from "./ai.controller.js";

const router = Router();

// Buyer-facing Harvest Assistant (Gemini key stays server-side).
router.post("/chat", verifyToken, verifyUser, postChat);

export default router;
