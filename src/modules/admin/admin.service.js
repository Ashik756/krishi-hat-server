import mongoose from "mongoose";
import User from "../users/user.model.js";
import Batch from "../batch/batch.model.js";
import Order from "../order/order.model.js";
import Payment from "../payment/payment.model.js";
import { CROP_CATEGORIES } from "../crop/crop.model.js";
import { httpError } from "../../lib/http-error.js";

const USER_FIELDS =
  "name email image role phone district address farmName isVerified createdAt";

const BATCH_STATUSES = ["open", "dispatched", "delivered", "cancelled"];
const PAYMENT_STATUSES = ["VALID", "FAILED", "CANCELLED"];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listUsers(role) {
  const query = {};
  if (role && role !== "all") {
    if (!["user", "operator", "admin"].includes(role)) {
      throw httpError(400, "Invalid role filter");
    }
    query.role = role;
  }
  return User.find(query).select(USER_FIELDS).sort({ createdAt: -1 }).lean();
}

export async function setOperatorVerification(userId, isVerified) {
  if (!mongoose.isValidObjectId(userId)) throw httpError(404, "User not found");
  if (typeof isVerified !== "boolean") {
    throw httpError(400, "isVerified must be true or false");
  }

  const user = await User.findById(userId);
  if (!user) throw httpError(404, "User not found");
  if (user.role !== "operator") {
    throw httpError(400, "Only operator accounts can be verified");
  }

  user.isVerified = isVerified;
  await user.save();

  const result = user.toObject();
  delete result.password;
  return result;
}

// Admin overview analytics: every number comes from a MongoDB aggregation pipeline.
export async function getAdminStats() {
  const [[userAgg = {}], [batchAgg = {}], [paymentAgg = {}], categoryRows, pendingOperatorList] =
    await Promise.all([
      User.aggregate([
        {
          $group: {
            _id: null,
            totalUsers: { $sum: 1 },
            totalBuyers: { $sum: { $cond: [{ $eq: ["$role", "user"] }, 1, 0] } },
            totalOperators: { $sum: { $cond: [{ $eq: ["$role", "operator"] }, 1, 0] } },
            verifiedOperators: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ["$role", "operator"] }, { $eq: ["$isVerified", true] }] },
                  1,
                  0,
                ],
              },
            },
            pendingOperators: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ["$role", "operator"] }, { $ne: ["$isVerified", true] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Batch.aggregate([
        {
          $group: {
            _id: null,
            totalBatches: { $sum: 1 },
            openBatches: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
            dispatchedBatches: { $sum: { $cond: [{ $eq: ["$status", "dispatched"] }, 1, 0] } },
            deliveredBatches: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] } },
            cancelledBatches: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { status: "VALID" } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$amount" },
            validPayments: { $sum: 1 },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { status: "VALID" } },
        {
          $lookup: {
            from: "batches",
            localField: "batchId",
            foreignField: "_id",
            as: "batch",
          },
        },
        { $unwind: { path: "$batch", preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ["$batch.category", "Other"] },
            revenue: { $sum: "$amount" },
            payments: { $sum: 1 },
          },
        },
      ]),
      User.find({ role: "operator", isVerified: { $ne: true } })
        .select("name email farmName district createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

  const categoryMap = new Map(categoryRows.map((row) => [row._id, row]));
  const revenueByCategory = CROP_CATEGORIES.map((category) => ({
    category,
    revenue: categoryMap.get(category)?.revenue || 0,
    payments: categoryMap.get(category)?.payments || 0,
  })).sort((a, b) => b.revenue - a.revenue);

  return {
    totalUsers: userAgg.totalUsers || 0,
    totalBuyers: userAgg.totalBuyers || 0,
    totalOperators: userAgg.totalOperators || 0,
    verifiedOperators: userAgg.verifiedOperators || 0,
    pendingOperators: userAgg.pendingOperators || 0,
    totalBatches: batchAgg.totalBatches || 0,
    openBatches: batchAgg.openBatches || 0,
    dispatchedBatches: batchAgg.dispatchedBatches || 0,
    deliveredBatches: batchAgg.deliveredBatches || 0,
    cancelledBatches: batchAgg.cancelledBatches || 0,
    totalRevenue: paymentAgg.totalRevenue || 0,
    validPayments: paymentAgg.validPayments || 0,
    revenueByCategory,
    pendingOperatorList,
  };
}

export async function listAllBatches({ status = "all", search = "" } = {}) {
  const query = {};
  const statusValue = String(status || "all").trim().toLowerCase();
  if (statusValue !== "all") {
    if (!BATCH_STATUSES.includes(statusValue)) throw httpError(400, "Invalid status filter");
    query.status = statusValue;
  }

  const q = String(search || "").trim();
  if (q) {
    const regex = { $regex: escapeRegex(q), $options: "i" };
    query.$or = [
      { title: regex },
      { cropName: regex },
      { operatorName: regex },
      { farmName: regex },
      { district: regex },
    ];
  }

  return Batch.find(query).sort({ createdAt: -1 }).lean();
}

export async function listAllPayments({ status = "all", search = "" } = {}) {
  const query = {};
  const statusValue = String(status || "all").trim().toUpperCase();
  if (statusValue !== "ALL") {
    if (!PAYMENT_STATUSES.includes(statusValue)) {
      throw httpError(400, "Invalid payment status filter");
    }
    query.status = statusValue;
  }

  const q = String(search || "").trim();
  if (q) {
    const regex = { $regex: escapeRegex(q), $options: "i" };
    query.$or = [
      { tranId: regex },
      { buyerEmail: regex },
      { operatorEmail: regex },
      { cropName: regex },
      { cardType: regex },
    ];
  }

  const [paymentDocs, [summary = {}]] = await Promise.all([
    Payment.find(query).sort({ createdAt: -1 }).lean(),
    Payment.aggregate([
      {
        $group: {
          _id: null,
          totalValidRevenue: {
            $sum: { $cond: [{ $eq: ["$status", "VALID"] }, "$amount", 0] },
          },
          validCount: { $sum: { $cond: [{ $eq: ["$status", "VALID"] }, 1, 0] } },
          failedCount: { $sum: { $cond: [{ $eq: ["$status", "FAILED"] }, 1, 0] } },
          cancelledCount: { $sum: { $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0] } },
        },
      },
    ]),
  ]);

  // Attach buyer name / batch title from the order for a readable admin table.
  const orderIds = [
    ...new Set(paymentDocs.map((p) => String(p.orderId)).filter((id) => mongoose.isValidObjectId(id))),
  ];
  const orders = orderIds.length
    ? await Order.find({ _id: { $in: orderIds } })
        .select("buyerName buyerPhone batchTitle quantityKg")
        .lean()
    : [];
  const orderMap = new Map(orders.map((o) => [String(o._id), o]));
  const payments = paymentDocs.map((payment) => {
    const order = orderMap.get(String(payment.orderId));
    return {
      ...payment,
      buyerName: order?.buyerName || "",
      buyerPhone: order?.buyerPhone || "",
      batchTitle: order?.batchTitle || "",
      quantityKg: order?.quantityKg ?? null,
    };
  });

  return {
    payments,
    summary: {
      totalValidRevenue: summary.totalValidRevenue || 0,
      validCount: summary.validCount || 0,
      failedCount: summary.failedCount || 0,
      cancelledCount: summary.cancelledCount || 0,
    },
  };
}
