import { GoogleGenAI, Type } from "@google/genai";
import { env } from "../../config/env.js";
import { httpError } from "../../lib/http-error.js";
import Batch from "../batch/batch.model.js";
import Crop from "../crop/crop.model.js";

const MAX_MESSAGE_LENGTH = 600;
const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_TEXT = 1200;
const MAX_BATCHES_IN_CONTEXT = 30;
const RECOMMENDATION_LIMIT = 3;

// Models to try if the configured model is unavailable for this API key.
const FALLBACK_MODELS = ["gemini-3.5-flash-lite"];
let client = null;

function getClient() {
  if (!env.geminiApiKey) {
    throw httpError(503, "The Harvest Assistant is not configured yet. Please try again later.");
  }
  if (!client) client = new GoogleGenAI({ apiKey: env.geminiApiKey });
  return client;
}

const formatDate = (value) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));

function normalizeHistory(history) {
  if (!Array.isArray(history)) return [];
  const cleaned = [];
  for (const item of history.slice(-MAX_HISTORY_MESSAGES)) {
    const role = item?.role === "model" ? "model" : "user";
    const text = String(item?.text ?? "").trim().slice(0, MAX_HISTORY_TEXT);
    if (!text) continue;
    const last = cleaned[cleaned.length - 1];
    if (last && last.role === role) last.text = `${last.text}\n${text}`;
    else cleaned.push({ role, text });
  }
  // Gemini expects the conversation to start with a user turn.
  while (cleaned.length && cleaned[0].role === "model") cleaned.shift();
  return cleaned;
}

function readChatInput(body = {}) {
  const message = String(body?.message ?? "").trim();
  if (!message) throw httpError(400, "Please type a question for the Harvest Assistant");
  if (message.length > MAX_MESSAGE_LENGTH) {
    throw httpError(400, `Please keep your question under ${MAX_MESSAGE_LENGTH} characters`);
  }
  return { message, history: normalizeHistory(body?.history) };
}

// Only pre-orderable batches: open, in stock, and harvest date has not passed.
const preOrderableFilter = () => ({
  status: "open",
  availableKg: { $gt: 0 },
  harvestDate: { $gt: new Date() },
});

async function loadContext() {
  const filter = preOrderableFilter();
  const [batches, openCount, crops] = await Promise.all([
    Batch.find(filter).sort({ harvestDate: 1, createdAt: -1 }).limit(MAX_BATCHES_IN_CONTEXT).lean(),
    Batch.countDocuments(filter),
    Crop.find({ isActive: true }).select("name category season description").sort({ name: 1 }).limit(40).lean(),
  ]);
  return { batches, openCount, crops };
}

function toBatchCard(batch) {
  return {
    _id: String(batch._id),
    title: batch.title,
    cropName: batch.cropName,
    category: batch.category,
    image: batch.image,
    district: batch.district,
    harvestDate: batch.harvestDate,
    pricePerKg: batch.pricePerKg,
    minOrderKg: batch.minOrderKg,
    deliveryCharge: batch.deliveryCharge,
    availableKg: batch.availableKg,
    totalKg: batch.totalKg,
    farmName: batch.farmName,
    operatorName: batch.operatorName,
  };
}

function buildSystemInstruction({ batches, openCount, crops }) {
  const today = formatDate(new Date());
  const batchData = batches.map((batch) => ({
    id: String(batch._id),
    title: batch.title,
    crop: batch.cropName,
    category: batch.category,
    district: batch.district,
    harvestDate: formatDate(batch.harvestDate),
    pricePerKg: batch.pricePerKg,
    minOrderKg: batch.minOrderKg,
    deliveryCharge: batch.deliveryCharge,
    availableKg: batch.availableKg,
    totalKg: batch.totalKg,
    farmName: batch.farmName,
    description: String(batch.description || "").slice(0, 220),
  }));
  const cropData = crops.map((crop) => ({
    name: crop.name,
    category: crop.category,
    season: crop.season || "unspecified",
    description: String(crop.description || "").slice(0, 140),
  }));

  return [
    "You are the KrishiHaat Harvest Assistant, a warm and helpful farm-produce guide inside KrishiHaat, a farm-to-home harvest pre-order platform in Bangladesh where verified farmer groups sell upcoming harvests directly to buyers before they are picked.",
    `Today's date in Bangladesh: ${today}. Currency: Bangladeshi Taka (BDT, written ৳). Weights are in kilograms (kg).`,
    "",
    "Rules:",
    "- Reply in the same language the user writes in (English or Bangla). Keep replies friendly, practical, and concise (2-4 sentences).",
    "- Stay strictly on topic: seasonal Bangladeshi produce, the open harvest batches listed below, harvest dates, districts, prices per kg, minimum order kg, delivery charges, how pre-ordering and online payment work on KrishiHaat, and simple storage/handling tips.",
    "- Politely decline unrelated topics (politics, programming, medical or financial advice, other marketplaces).",
    "- Only recommend batches from OPEN_BATCHES. Never invent batches, prices, dates, farms, or stock levels.",
    "- When the user mentions a produce, district, budget per kg, or harvest window, choose the most relevant open batches (up to 3) and list their exact ids in recommendedBatchIds. If nothing fits, say so kindly, suggest browsing all batches at /batches, and return an empty list.",
    "- Mention prices with ৳ and kg (for example ৳180 / kg). Do not promise delivery times or quality beyond the batch details.",
    "- Buyers place pre-orders on a batch details page via \"Pre-order Now\" and pay securely online with SSLCommerz (cards, bKash, bank). A validated payment confirms the pre-order and reduces remaining kg; when 0 kg remain, the batch is sold out.",
    "- You cannot place, cancel, or modify orders or access personal accounts. Direct account/order questions to /dashboard/user.",
    "",
    `OPEN_BATCHES (${openCount} batches are currently open for pre-order; ${batchData.length} listed here as JSON):`,
    JSON.stringify(batchData),
    "",
    "ACTIVE_CROPS (reference catalogue, JSON):",
    JSON.stringify(cropData),
    "",
    'Return a JSON object with exactly two fields: "reply" (the plain-text message shown to the user, no markdown headings) and "recommendedBatchIds" (an array of 0 to 3 batch ids from OPEN_BATCHES).',
  ].join("\n");
}

function parseModelJson(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return null;
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && typeof parsed.reply === "string") {
      return {
        reply: parsed.reply.trim(),
        ids: Array.isArray(parsed.recommendedBatchIds)
          ? parsed.recommendedBatchIds.map((id) => String(id))
          : [],
      };
    }
  } catch {
    // Fall through to plain-text fallback below.
  }
  return { reply: cleaned, ids: [] };
}

function mapGeminiError(err) {
  const status = err?.status ?? err?.code;
  const message = String(err?.message || "");
  if (
    status === 429 ||
    /RESOURCE_EXHAUSTED|quota|rate limit|too many requests/i.test(message)
  ) {
    return httpError(
      429,
      "The Harvest Assistant is receiving too many questions right now. Please try again in a minute.",
    );
  }
  if (
    status === 401 ||
    status === 403 ||
    /API key|PERMISSION_DENIED|UNAUTHENTICATED|invalid.*key/i.test(message)
  ) {
    return httpError(503, "The Harvest Assistant is not configured correctly. Please try again later.");
  }
  if (status === 504 || /timeout|ETIMEDOUT|fetch failed|ECONNRESET|network/i.test(message)) {
    return httpError(504, "The Harvest Assistant took too long to respond. Please try again.");
  }
  return httpError(502, "The Harvest Assistant could not answer right now. Please try again in a moment.");
}

function isModelNotFound(err) {
  return (
    err?.status === 404 ||
    err?.code === "NOT_FOUND" ||
    /no longer available|NOT_FOUND|not found for API version/i.test(String(err?.message || ""))
  );
}

async function generateWithFallback(genai, payload) {
  const models = [...new Set([env.geminiModel, ...FALLBACK_MODELS].filter(Boolean))];
  let lastErr;
  for (const model of models) {
    try {
      return await genai.models.generateContent({
        ...payload,
        model,
        config: payload.config,
      });
    } catch (err) {
      lastErr = err;
      if (isModelNotFound(err)) continue;
      throw mapGeminiError(err);
    }
  }
  throw mapGeminiError(lastErr);
}

export async function chatWithAssistant(body) {
  const { message, history } = readChatInput(body);
  const genai = getClient();
  const context = await loadContext();
  const systemInstruction = buildSystemInstruction(context);

  const contents = [
    ...history.map((item) => ({ role: item.role, parts: [{ text: item.text }] })),
    { role: "user", parts: [{ text: message }] },
  ];

  let response;
  try {
    response = await generateWithFallback(genai, {
      contents,
      config: {
        systemInstruction,
        temperature: 0.4,
        maxOutputTokens: 2048,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            recommendedBatchIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["reply", "recommendedBatchIds"],
        },
      },
    });
  } catch (err) {
    throw err.status ? err : mapGeminiError(err);
  }

  const rawText = typeof response?.text === "function" ? response.text() : response?.text;
  const parsed = parseModelJson(rawText);
  const reply =
    parsed?.reply ||
    "I could not put together an answer that time. Please try asking again in a different way.";

  const byId = new Map(context.batches.map((batch) => [String(batch._id), batch]));
  const seen = new Set();
  const recommendations = [];
  for (const id of parsed?.ids || []) {
    if (seen.has(id)) continue;
    const batch = byId.get(id);
    if (!batch) continue;
    seen.add(id);
    recommendations.push(toBatchCard(batch));
    if (recommendations.length >= RECOMMENDATION_LIMIT) break;
  }

  return {
    reply,
    recommendations,
    openCount: context.openCount,
  };
}
