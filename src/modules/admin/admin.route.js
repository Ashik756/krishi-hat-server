import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middleware/auth.js";
import { getUsers, verifyUser } from "./admin.controller.js";

const router = Router();

router.get("/users", verifyToken, verifyAdmin, getUsers);
router.patch("/users/:id/verify", verifyToken, verifyAdmin, verifyUser);

export default router;
