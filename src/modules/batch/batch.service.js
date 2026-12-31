import mongoose from "mongoose";
import Batch from "./batch.model.js";
import Crop, { CROP_CATEGORIES } from "../crop/crop.model.js";
import { httpError } from "../../lib/http-error.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const positiveNumber = (value, label, { allowZero = false } = {}) => {
  const num = Number(value);
  if (!Number.isFinite(num) || (allowZero ? num < 0 : num <= 0)) {
    throw httpError(400, `${label} must be a ${allowZero ? "non-negative" : "positive"} number`);
  }
  return num;
};

const requiredText = (value, label) => {
  const text = String(value ?? "").trim();
  if (!text) throw httpError(400, `${label} is required`);
  return text;
};

const futureDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw httpError(400, "Harvest date is invalid");
  if (date.getTime() <= Date.now()) throw httpError(400, "Harvest date must be a future date");
  return date;
};

function readBatchInput(data = {}, { partial = false } = {}) {
  const out = {};

  if (data.cropId !== undefined || !partial) {
    if (!mongoose.isValidObjectId(data.cropId)) throw httpError(400, "Select a valid crop");
    out.cropId = data.cropId;
  }
  if (data.title !== undefined || !partial) out.title = requiredText(data.title, "Title");
  if (data.description !== undefined || !partial) {
    out.description = requiredText(data.description, "Description");
  }
  if (data.image !== undefined || !partial) out.image = requiredText(data.image, "Image");
  if (data.district !== undefined || !partial) {
    out.district = requiredText(data.district, "District");
  }
  if (data.harvestDate !== undefined || !partial) {
    out.harvestDate = futureDate(data.harvestDate);
  }
  if (data.totalKg !== undefined || !partial) {
    out.totalKg = positiveNumber(data.totalKg, "Total kg");
  }
  if (data.pricePerKg !== undefined || !partial) {
    out.pricePerKg = positiveNumber(data.pricePerKg, "Price per kg");
  }
  if (data.minOrderKg !== undefined || !partial) {
    out.minOrderKg = positiveNumber(data.minOrderKg, "Minimum order kg");
  }
  if (data.deliveryCharge !== undefined || !partial) {
    out.deliveryCharge = positiveNumber(data.deliveryCharge, "Delivery charge", {
      allowZero: true,
    });
  }

  return out;
}

async function getActiveCrop(cropId) {
  const crop = await Crop.findById(cropId).lean();
  if (!crop || !crop.isActive) throw httpError(400, "Selected crop is not available");
  return crop;
}

function findBatchOr404(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(404, "Batch not found");
  return Batch.findById(id);
}

function assertOwner(batch, user) {
  if (batch.operatorEmail !== user.email) {
    throw httpError(403, "You can only manage your own batches");
  }
}

const ordersCollection = () => mongoose.connection.collection("orders");

const SORT_OPTIONS = {
  "price-asc": { pricePerKg: 1, _id: -1 },
  "price-desc": { pricePerKg: -1, _id: -1 },
  "harvest-asc": { harvestDate: 1, _id: -1 },
  newest: { createdAt: -1, _id: -1 },
};

// Public listing: open batches only (sold-out included). Query is built in MongoDB.
export async function listPublicBatches(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 9));
  const filter = { status: "open" };

  const search = String(query.search || "").trim();
  if (search) {
    const regex = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [{ title: regex }, { cropName: regex }];
  }

  const category = String(query.category || "").trim();
  if (category) {
    if (!CROP_CATEGORIES.includes(category)) {
      return { batches: [], total: 0, page, totalPages: 0 };
    }
    filter.category = category;
  }

  const district = String(query.district || "").trim();
  if (district) filter.district = district;

  if (query.available === "true") filter.availableKg = { $gt: 0 };

  const sort = SORT_OPTIONS[query.sort] || SORT_OPTIONS.newest;
  const [batches, total] = await Promise.all([
    Batch.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Batch.countDocuments(filter),
  ]);

  return { batches, total, page, totalPages: Math.ceil(total / limit) };
}

export async function getPublicBatch(id) {
  const batch = await findBatchOr404(id);
  if (!batch) throw httpError(404, "Batch not found");
  const obj = batch.toObject();
  return {
    ...obj,
    harvestPassed: new Date(obj.harvestDate).getTime() < Date.now(),
  };
}

export function listMyBatches(operatorEmail) {
  return Batch.find({ operatorEmail }).sort({ createdAt: -1 }).lean();
}

export async function createBatch(user, data) {
  const input = readBatchInput(data);
  const crop = await getActiveCrop(input.cropId);

  const batch = await Batch.create({
    ...input,
    cropName: crop.name,
    category: crop.category,
    availableKg: input.totalKg,
    status: "open",
    // Operator identity is always copied from the logged-in DB user, never the client.
    operatorName: user.name,
    operatorEmail: user.email,
    farmName: user.farmName || "",
  });
  return batch.toObject();
}

export async function updateBatch(user, id, data) {
  const batch = await findBatchOr404(id);
  if (!batch) throw httpError(404, "Batch not found");
  assertOwner(batch, user);
  if (batch.status !== "open") throw httpError(400, "Only open batches can be edited");

  const input = readBatchInput(data, { partial: true });

  const set = {};
  if (input.cropId && String(input.cropId) !== String(batch.cropId)) {
    const crop = await getActiveCrop(input.cropId);
    set.cropId = crop._id;
    set.cropName = crop.name;
    set.category = crop.category;
  }

  for (const key of [
    "title",
    "description",
    "image",
    "district",
    "harvestDate",
    "pricePerKg",
    "minOrderKg",
    "deliveryCharge",
  ]) {
    if (input[key] !== undefined) set[key] = input[key];
  }

  if (input.totalKg === undefined) {
    const updated = await Batch.findOneAndUpdate(
      { _id: batch._id, operatorEmail: user.email, status: "open" },
      { $set: set },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) throw httpError(409, "Batch is no longer open for editing");
    return updated;
  }

  const newTotalKg = input.totalKg;
  // Single atomic update: totalKg and availableKg are computed from the values
  // in the database at write time, so a concurrent payment's $inc on availableKg
  // is never overwritten by a stale read-subtract-save.
  const updated = await Batch.findOneAndUpdate(
    {
      _id: batch._id,
      operatorEmail: user.email,
      status: "open",
      $expr: { $gte: [newTotalKg, { $subtract: ["$totalKg", "$availableKg"] }] },
    },
    [
      {
        $set: {
          ...set,
          totalKg: newTotalKg,
          availableKg: {
            $subtract: [newTotalKg, { $subtract: ["$totalKg", "$availableKg"] }],
          },
        },
      },
    ],
    { new: true, updatePipeline: true },
  ).lean();

  if (!updated) {
    const fresh = await Batch.findById(batch._id).lean();
    if (!fresh) throw httpError(404, "Batch not found");
    if (fresh.status !== "open") throw httpError(400, "Only open batches can be edited");
    const soldKg = fresh.totalKg - fresh.availableKg;
    throw httpError(400, `Total kg cannot be lower than the ${soldKg} kg already sold`);
  }
  return updated;
}

export async function deleteBatch(user, id) {
  const batch = await findBatchOr404(id);
  if (!batch) throw httpError(404, "Batch not found");
  assertOwner(batch, user);

  const confirmedOrders = await ordersCollection().countDocuments({
    batchId: batch._id,
    $or: [
      { status: { $in: ["confirmed", "dispatched", "delivered"] } },
      { paymentStatus: "paid" },
    ],
  });
  if (confirmedOrders > 0) {
    throw httpError(400, "Batch has confirmed orders and cannot be deleted");
  }

  await batch.deleteOne();
  return { message: "Batch deleted" };
}

const TRANSITIONS = {
  dispatched: { from: "open" },
  cancelled: { from: "open" },
  delivered: { from: "dispatched" },
};

export async function changeBatchStatus(user, id, nextStatus) {
  const batch = await findBatchOr404(id);
  if (!batch) throw httpError(404, "Batch not found");
  assertOwner(batch, user);

  const transition = TRANSITIONS[nextStatus];
  if (!transition) throw httpError(400, "Invalid batch status");
  if (batch.status !== transition.from) {
    throw httpError(409, `Cannot change batch from "${batch.status}" to "${nextStatus}"`);
  }

  batch.status = nextStatus;
  await batch.save();

  const batchObjectId = new mongoose.Types.ObjectId(String(batch._id));
  if (nextStatus === "dispatched") {
    await ordersCollection().updateMany(
      { batchId: batchObjectId, status: "confirmed" },
      { $set: { status: "dispatched" } },
    );
  } else if (nextStatus === "cancelled") {
    await ordersCollection().updateMany(
      { batchId: batchObjectId, status: "confirmed" },
      { $set: { status: "cancelled", paymentStatus: "refund_pending" } },
    );
  } else if (nextStatus === "delivered") {
    await ordersCollection().updateMany(
      { batchId: batchObjectId, status: "dispatched" },
      { $set: { status: "delivered" } },
    );
  }

  return batch.toObject();
}

export async function getBatchOrders(user, id) {
  const batch = await findBatchOr404(id);
  if (!batch) throw httpError(404, "Batch not found");
  assertOwner(batch, user);

  const orders = await ordersCollection()
    .find({ batchId: batch._id })
    .sort({ createdAt: -1 })
    .toArray();

  const paidOrders = orders.filter((order) => order.paymentStatus === "paid");
  const summary = {
    totalOrders: orders.length,
    totalKgSold: paidOrders.reduce((sum, order) => sum + (order.quantityKg || 0), 0),
    kgLeft: batch.availableKg,
    revenue: paidOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0),
  };

  return { batch: batch.toObject(), orders, summary };
}
