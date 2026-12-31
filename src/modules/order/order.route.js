import { Router } from "express";
import { verifyToken, verifyUser } from "../../middleware/auth.js";
import { postOrder, getMyOrders, getMyStats, getOrderByTran } from "./order.controller.js";

const router = Router();

router.post("/", verifyToken, verifyUser, postOrder);
router.get("/my", verifyToken, verifyUser, getMyOrders);
router.get("/my/stats", verifyToken, verifyUser, getMyStats);
router.get("/tran/:tranId", verifyToken, verifyUser, getOrderByTran);

export default router;
