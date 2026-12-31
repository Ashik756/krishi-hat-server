import mongoose from "mongoose";
import Crop, { CROP_CATEGORIES } from "./crop.model.js";
import { httpError } from "../../lib/http-error.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function readCropInput(data = {}, { partial = false } = {}) {
  const out = {};

  if (data.name !== undefined || !partial) {
    const name = String(data.name || "").trim();
    if (!name) throw httpError(400, "Crop name is required");
    out.name = name;
  }

  if (data.category !== undefined || !partial) {
    const category = String(data.category || "").trim();
    if (!CROP_CATEGORIES.includes(category)) {
      throw httpError(400, `Category must be one of: ${CROP_CATEGORIES.join(", ")}`);
    }
    out.category = category;
  }

  if (data.season !== undefined) out.season = String(data.season || "").trim();
  if (data.description !== undefined) out.description = String(data.description || "").trim();
  if (data.image !== undefined) out.image = String(data.image || "").trim();
  if (data.isActive !== undefined) out.isActive = Boolean(data.isActive);

  return out;
}

async function ensureUniqueName(name, excludeId) {
  const query = { name: { $regex: `^${escapeRegex(name)}$`, $options: "i" } };
  if (excludeId) query._id = { $ne: excludeId };
  const existing = await Crop.findOne(query).select("_id").lean();
  if (existing) throw httpError(409, "A crop with this name already exists");
}

function findCropOr404(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(404, "Crop not found");
  return Crop.findById(id);
}

export function listActiveCrops() {
  return Crop.find({ isActive: true }).sort({ name: 1 }).lean();
}

export function listAllCrops() {
  return Crop.find().sort({ createdAt: -1 }).lean();
}

export async function createCrop(data) {
  const input = readCropInput(data);
  await ensureUniqueName(input.name);
  const crop = await Crop.create({ ...input, isActive: input.isActive ?? true });
  return crop.toObject();
}

export async function updateCrop(id, data) {
  const crop = await findCropOr404(id);
  if (!crop) throw httpError(404, "Crop not found");

  const input = readCropInput(data, { partial: true });
  if (input.name) await ensureUniqueName(input.name, crop._id);

  Object.assign(crop, input);
  await crop.save();
  return crop.toObject();
}

export async function deleteCrop(id) {
  const crop = await findCropOr404(id);
  if (!crop) throw httpError(404, "Crop not found");

  const usedByBatches = await mongoose.connection
    .collection("batches")
    .countDocuments({ cropId: crop._id });
  if (usedByBatches > 0) {
    throw httpError(
      400,
      "This crop is used by existing batches and cannot be deleted. Deactivate it instead.",
    );
  }

  await crop.deleteOne();
  return { message: "Crop deleted" };
}
