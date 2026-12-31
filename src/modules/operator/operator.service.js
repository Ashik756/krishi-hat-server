import Batch from "../batch/batch.model.js";
import Order from "../order/order.model.js";
import Payment from "../payment/payment.model.js";

// Operator overview numbers: batches, paid kg sold and VALID payment revenue.
export async function getOperatorStats(operatorEmail) {
  const [[batchAgg = {}], [revenueAgg = {}], [soldAgg = {}], recentOrders, recentBatches] =
    await Promise.all([
      Batch.aggregate([
        { $match: { operatorEmail } },
        {
          $group: {
            _id: null,
            totalBatches: { $sum: 1 },
            openBatches: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
            totalKg: { $sum: "$totalKg" },
            availableKg: { $sum: "$availableKg" },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { operatorEmail, status: "VALID" } },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$amount" },
            validPayments: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        {
          $match: {
            operatorEmail,
            paymentStatus: "paid",
            status: { $in: ["confirmed", "dispatched", "delivered"] },
          },
        },
        {
          $group: {
            _id: null,
            totalKgSold: { $sum: "$quantityKg" },
            paidOrders: { $sum: 1 },
          },
        },
      ]),
      Order.find({ operatorEmail }).sort({ createdAt: -1 }).limit(5).lean(),
      Batch.find({ operatorEmail, status: { $in: ["open", "dispatched"] } })
        .sort({ createdAt: -1 })
        .limit(4)
        .lean(),
    ]);

  return {
    totalBatches: batchAgg.totalBatches || 0,
    openBatches: batchAgg.openBatches || 0,
    totalKg: batchAgg.totalKg || 0,
    availableKg: batchAgg.availableKg || 0,
    totalKgSold: soldAgg.totalKgSold || 0,
    paidOrders: soldAgg.paidOrders || 0,
    revenue: revenueAgg.revenue || 0,
    validPayments: revenueAgg.validPayments || 0,
    recentOrders,
    recentBatches,
  };
}
