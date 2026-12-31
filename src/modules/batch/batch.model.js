import mongoose from "mongoose";
import { CROP_CATEGORIES } from "../crop/crop.model.js";

const batchSchema = new mongoose.Schema(
  {
    cropId: { type: mongoose.Schema.Types.ObjectId, ref: "Crop", required: true },
    cropName: { type: String, required: true },
    category: { type: String, enum: CROP_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    district: { type: String, required: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true },
    availableKg: { type: Number, required: true },
    pricePerKg: { type: Number, required: true },
    minOrderKg: { type: Number, required: true },
    deliveryCharge: { type: Number, required: true },
    status: {
      type: String,
      enum: ["open", "dispatched", "delivered", "cancelled"],
      default: "open",
    },
    operatorName: { type: String, required: true },
    operatorEmail: { type: String, required: true },
    farmName: { type: String, required: true },
  },
  { timestamps: true },
);

batchSchema.index({ status: 1, createdAt: -1 });
batchSchema.index({ operatorEmail: 1, createdAt: -1 });

export default mongoose.models.Batch || mongoose.model("Batch", batchSchema);
