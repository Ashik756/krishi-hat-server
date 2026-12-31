import { Router } from "express";
import { verifyToken, verifyUser } from "../../middleware/auth.js";
import {
  handleSuccess,
  handleFail,
  handleCancel,
  handleIpn,
  getMyPayments,
} from "./payment.controller.js";

// SSLCommerz callbacks (mounted at /api/payment). No JWT: SSLCommerz calls these
// directly, and every payment is validated with SSLCommerz before it is trusted.
export const paymentCallbackRouter = Router();
paymentCallbackRouter.post("/success", handleSuccess);
paymentCallbackRouter.get("/success", handleSuccess);
paymentCallbackRouter.post("/fail", handleFail);
paymentCallbackRouter.get("/fail", handleFail);
paymentCallbackRouter.post("/cancel", handleCancel);
paymentCallbackRouter.get("/cancel", handleCancel);
paymentCallbackRouter.post("/ipn", handleIpn);
paymentCallbackRouter.get("/ipn", handleIpn);

// Buyer payment history (mounted at /api/payments).
export const paymentsRouter = Router();
paymentsRouter.get("/my", verifyToken, verifyUser, getMyPayments);
