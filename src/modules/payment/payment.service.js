import Order from "../order/order.model.js";
import Batch from "../batch/batch.model.js";
import Payment from "./payment.model.js";
import { validateSslcommerzPayment } from "./sslcommerz.js";
import { env } from "../../config/env.js";

export function listMyPayments(email) {
  return Payment.find({ buyerEmail: email }).sort({ createdAt: -1 }).lean();
}

function clientUrl(pathname, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const qs = query.toString();
  return `${env.clientUrl}${pathname}${qs ? `?${qs}` : ""}`;
}

function readField(payload, ...keys) {
  for (const key of keys) {
    const value = payload?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value).trim();
    }
  }
  return "";
}

// Saves exactly one record per (tranId, status); repeated callbacks are ignored.
async function recordPayment(order, status, { valId, cardType, amount } = {}) {
  const setOnInsert = {
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    amount: amount ?? order.totalAmount,
    currency: "BDT",
    status,
    cardType: cardType || "",
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  };
  if (typeof valId === "string" && valId) setOnInsert.valId = valId;

  try {
    await Payment.updateOne({ tranId: order.tranId, status }, { $setOnInsert: setOnInsert }, { upsert: true });
  } catch (err) {
    // Concurrent duplicate callback hit the unique (tranId, status) index: fine, record already exists.
    if (err?.code !== 11000) throw err;
  }
}

export async function processSuccess(payload = {}) {
  const tranId = readField(payload, "tran_id", "tranId");
  if (!tranId) return { outcome: "fail", reason: "missing_tran" };

  const order = await Order.findOne({ tranId });
  if (!order) return { outcome: "fail", reason: "order_not_found", tranId };

  const base = { tranId: order.tranId, batchId: String(order.batchId) };

  // Idempotency: repeated callbacks for an already finalized payment never touch stock again.
  if (order.paymentStatus === "paid") return { outcome: "success", ...base };
  if (order.paymentStatus === "refund_pending") return { outcome: "refund_pending", ...base };

  const valId = readField(payload, "val_id", "valId");
  if (!valId) return { outcome: "fail", reason: "missing_val", ...base };

  // Trust only SSLCommerz's validation API response, never the posted amount/status.
  const validated = await validateSslcommerzPayment(valId);
  const valStatus = String(validated.status || "").toUpperCase();
  const isValid = valStatus === "VALID" || valStatus === "VALIDATED";
  const tranMatches = String(validated.tran_id || "") === order.tranId;
  const amountMatches = Math.abs(Number(validated.amount) - Number(order.totalAmount)) < 0.01;
  const currencyOk =
    !validated.currency || String(validated.currency).toUpperCase() === "BDT";

  if (!isValid || !tranMatches || !amountMatches || !currencyOk) {
    await recordPayment(order, "FAILED", {
      cardType: readField(validated, "card_type") || readField(payload, "card_type", "card_brand"),
    });
    await Order.updateOne(
      { _id: order._id, paymentStatus: "unpaid", status: { $in: ["pending", "failed"] } },
      { $set: { status: "failed" } },
    );
    return { outcome: "fail", reason: "validation_mismatch", ...base };
  }

  // Keep the VALID record even when stock is gone, so the buyer can be refunded.
  await recordPayment(order, "VALID", {
    valId: readField(validated, "val_id") || valId,
    cardType: readField(validated, "card_type") || readField(payload, "card_type", "card_brand"),
    amount: order.totalAmount,
  });

  // Claim the order atomically so concurrent callbacks can never process it twice.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: "unpaid", status: { $in: ["pending", "failed"] } },
    { $set: { status: "confirmed", paymentStatus: "paid" } },
    { new: true },
  );

  if (!claimed) {
    const fresh = await Order.findById(order._id).lean();
    if (fresh?.paymentStatus === "paid") return { outcome: "success", ...base };
    return { outcome: "refund_pending", ...base };
  }

  // Challenge 4: ONE atomic, conditional update — never read, subtract in JS and save.
  const updated = await Batch.findOneAndUpdate(
    { _id: order.batchId, status: "open", availableKg: { $gte: order.quantityKg } },
    { $inc: { availableKg: -order.quantityKg } },
    { new: true },
  );

  if (!updated) {
    // Kg is gone (or the batch is no longer open): cancel the order and mark it for refund.
    await Order.updateOne(
      { _id: order._id },
      { $set: { status: "cancelled", paymentStatus: "refund_pending" } },
    );
    return { outcome: "refund_pending", ...base };
  }

  return { outcome: "success", ...base };
}

async function processFailure(payload = {}, kind) {
  const paymentStatus = kind === "cancel" ? "CANCELLED" : "FAILED";
  const tranId = readField(payload, "tran_id", "tranId");
  if (!tranId) return { outcome: kind, reason: "missing_tran" };

  const order = await Order.findOne({ tranId });
  if (!order) return { outcome: kind, reason: "order_not_found", tranId };

  const base = { tranId: order.tranId, batchId: String(order.batchId) };

  // A confirmed/paid order is never downgraded by a late fail/cancel callback.
  if (order.paymentStatus === "paid") return { outcome: "success", ...base };
  if (order.paymentStatus === "refund_pending") return { outcome: "refund_pending", ...base };

  await recordPayment(order, paymentStatus, {
    cardType: readField(payload, "card_type", "card_brand"),
  });
  await Order.updateOne(
    { _id: order._id, paymentStatus: "unpaid", status: { $in: ["pending", "failed"] } },
    { $set: { status: "failed" } },
  );
  return { outcome: kind, ...base };
}

export const processFail = (payload) => processFailure(payload, "fail");
export const processCancel = (payload) => processFailure(payload, "cancel");

export async function processIpn(payload = {}) {
  const status = readField(payload, "status").toUpperCase();
  if (status === "VALID" || status === "VALIDATED") return processSuccess(payload);
  if (status === "FAILED") return processFail(payload);
  if (status === "CANCELLED") return processCancel(payload);
  return { outcome: "ignored", status };
}

export function buildResultRedirect(result = {}) {
  const { outcome, tranId, batchId, reason } = result;

  if (outcome === "success") {
    return clientUrl("/payment/success", { tranId, status: "confirmed" });
  }
  if (outcome === "refund_pending") {
    return clientUrl("/payment/success", { tranId, status: "refund_pending" });
  }
  if (outcome === "cancel") {
    return clientUrl("/payment/cancel", { tranId, batchId });
  }
  const params = { tranId, batchId };
  if (reason === "validation_unavailable") params.reason = "unconfirmed";
  return clientUrl("/payment/fail", params);
}
