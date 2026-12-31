import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", required: true },
    tranId: { type: String, required: true },
    valId: { type: String },
    amount: { type: Number, required: true },
    currency: { type: String, default: "BDT" },
    status: { type: String, enum: ["VALID", "FAILED", "CANCELLED"], required: true },
    cardType: { type: String, default: "" },
    buyerEmail: { type: String, required: true },
    operatorEmail: { type: String, required: true },
    cropName: { type: String, default: "" },
  },
  { timestamps: true },
);

// One VALID, FAILED or CANCELLED record per transaction (repeated callbacks are upserts).
paymentSchema.index({ tranId: 1, status: 1 }, { unique: true });
paymentSchema.index({ buyerEmail: 1, createdAt: -1 });
paymentSchema.index({ operatorEmail: 1, createdAt: -1 });
paymentSchema.index({ batchId: 1 });

export default mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
