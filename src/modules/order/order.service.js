import crypto from "node:crypto";
import mongoose from "mongoose";
import Order from "./order.model.js";
import Batch from "../batch/batch.model.js";
import { DISTRICTS } from "./districts.js";
import { initSslcommerzPayment } from "../payment/sslcommerz.js";
import { httpError } from "../../lib/http-error.js";

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function requiredText(value, label, max = 500) {
  const text = String(value ?? "").trim();
  if (!text) throw httpError(400, `${label} is required`);
  if (text.length > max) throw httpError(400, `${label} is too long`);
  return text;
}

function parseQuantity(value, { minOrderKg, availableKg }) {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw httpError(400, "Quantity is required");
  }
  const num = Number(value);
  if (!Number.isFinite(num)) throw httpError(400, "Quantity must be a whole number");
  if (!Number.isInteger(num)) {
    throw httpError(400, "Quantity must be a whole number of kg");
  }
  if (num < minOrderKg) {
    throw httpError(400, `Minimum order for this harvest is ${minOrderKg} kg`);
  }
  if (num > availableKg) {
    throw httpError(400, `Only ${availableKg} kg is available for this harvest`);
  }
  return num;
}

function makeTranId() {
  return `KH${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createOrder(user, data = {}) {
  if (!mongoose.isValidObjectId(data.batchId)) {
    throw httpError(400, "Select a valid harvest batch");
  }
  const batch = await Batch.findById(data.batchId);
  if (!batch) throw httpError(404, "Harvest batch not found");

  if (batch.status !== "open") {
    throw httpError(400, "This harvest is not open for pre-orders");
  }
  if (new Date(batch.harvestDate).getTime() <= Date.now()) {
    throw httpError(400, "The harvest date for this batch has passed");
  }
  if (batch.availableKg <= 0) throw httpError(400, "This harvest is sold out");

  const quantityKg = parseQuantity(data.quantityKg, {
    minOrderKg: batch.minOrderKg,
    availableKg: batch.availableKg,
  });

  const buyerPhone = requiredText(data.buyerPhone, "Phone number", 30);
  if (!/^[0-9+\-\s()]{6,25}$/.test(buyerPhone)) {
    throw httpError(400, "Enter a valid phone number");
  }
  const deliveryDistrict = requiredText(data.deliveryDistrict, "Delivery district", 80);
  if (!DISTRICTS.includes(deliveryDistrict)) {
    throw httpError(400, "Select a valid delivery district");
  }
  const deliveryAddress = requiredText(data.deliveryAddress, "Delivery address", 400);

  // Price, delivery charge and totalAmount always come from the batch on the server.
  const totalAmount = roundMoney(quantityKg * batch.pricePerKg + batch.deliveryCharge);

  const orderFields = {
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: user.name || "",
    buyerEmail: user.email,
    buyerPhone,
    deliveryAddress,
    deliveryDistrict,
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: "pending",
    paymentStatus: "unpaid",
  };

  let order = null;
  for (let attempt = 0; attempt < 3 && !order; attempt++) {
    try {
      order = await Order.create({ ...orderFields, tranId: makeTranId() });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  if (!order) throw httpError(500, "Could not create order. Please try again.");

  try {
    const gatewayUrl = await initSslcommerzPayment(order);
    return {
      gatewayUrl,
      tranId: order.tranId,
      orderId: order._id,
      totalAmount: order.totalAmount,
    };
  } catch (err) {
    // No payment session was created, so remove the pending order instead of leaving it behind.
    await Order.deleteOne({ _id: order._id }).catch(() => {});
    throw err;
  }
}

export function listMyOrders(email) {
  return Order.find({ buyerEmail: email }).sort({ createdAt: -1 }).lean();
}

export async function getMyOrderByTranId(email, tranId) {
  const order = await Order.findOne({
    buyerEmail: email,
    tranId: String(tranId || "").trim(),
  }).lean();
  if (!order) throw httpError(404, "Order not found");
  return order;
}

// Buyer overview numbers built from one aggregation over their own orders.
export async function getMyOrderStats(email) {
  const [stats = {}] = await Order.aggregate([
    { $match: { buyerEmail: email } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        activeOrders: {
          $sum: { $cond: [{ $in: ["$status", ["confirmed", "dispatched"]] }, 1, 0] },
        },
        confirmedOrders: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
        dispatchedOrders: { $sum: { $cond: [{ $eq: ["$status", "dispatched"] }, 1, 0] } },
        paidOrders: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0] } },
        totalKgPurchased: {
          $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$quantityKg", 0] },
        },
        totalSpent: {
          $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0] },
        },
        refundPending: {
          $sum: { $cond: [{ $eq: ["$paymentStatus", "refund_pending"] }, 1, 0] },
        },
      },
    },
  ]);

  return {
    totalOrders: stats.totalOrders || 0,
    activeOrders: stats.activeOrders || 0,
    confirmedOrders: stats.confirmedOrders || 0,
    dispatchedOrders: stats.dispatchedOrders || 0,
    paidOrders: stats.paidOrders || 0,
    totalKgPurchased: stats.totalKgPurchased || 0,
    totalSpent: stats.totalSpent || 0,
    refundPending: stats.refundPending || 0,
  };
}
