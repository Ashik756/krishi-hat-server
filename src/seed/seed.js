import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { getAuth } from "../lib/better-auth.js";
import User from "../modules/users/user.model.js";
import Crop from "../modules/crop/crop.model.js";
import Batch from "../modules/batch/batch.model.js";
import Order from "../modules/order/order.model.js";
import Payment from "../modules/payment/payment.model.js";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const inDays = (days) => new Date(now + days * DAY);
const daysAgo = (days) => new Date(now - days * DAY);

const unsplash = (id) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

const IMAGES = {
  mango: unsplash("1591073113125-e46713c829ed"),
  litchi: "https://i.ibb.co/jkWsjjDh/krishihaat-bedana-litchi.jpg",
  pineapple: unsplash("1550258987-190a2d41a8ba"),
  vegetables: unsplash("1566385101042-1a0aa0c1268c"),
  greens: unsplash("1540420773420-3366772f4999"),
  rice: unsplash("1586201375761-83865001e31c"),
  grains: unsplash("1574323347407-f5e1ad6d020b"),
  fish: unsplash("1510130387422-82bed34b37e9"),
  honey: unsplash("1558642452-9d2a7deb7f62"),
  ghee: unsplash("1589985270826-4b7bb135bc9d"),
  chilli: unsplash("1583119022894-919a68a3d0e3"),
  spices: unsplash("1532336414038-cf19250c5757"),
};

// ---------------------------------------------------------------------------
// Accounts (admin comes from .env; the rest are documented demo credentials)
// ---------------------------------------------------------------------------
const TEST_ACCOUNTS = [
  {
    key: "operator1",
    name: "Rafiqul Islam",
    email: "operator1@krishihaat.com",
    password: "Operator@123",
    role: "operator",
    isVerified: true,
    phone: "01711000001",
    district: "Rajshahi",
    address: "Charghat, Rajshahi",
    farmName: "Padma Agro Farm",
  },
  {
    key: "operator2",
    name: "Momena Begum",
    email: "operator2@krishihaat.com",
    password: "Operator@123",
    role: "operator",
    isVerified: true,
    phone: "01711000002",
    district: "Sylhet",
    address: "Golapganj, Sylhet",
    farmName: "Haor Fresh Producers",
  },
  {
    key: "operator3",
    name: "Jashim Uddin",
    email: "operator3@krishihaat.com",
    password: "Operator@123",
    role: "operator",
    isVerified: false,
    phone: "01711000003",
    district: "Kishoreganj",
    address: "Mithamoin, Kishoreganj",
    farmName: "Haor Fresh Catch",
  },
  {
    key: "buyer1",
    name: "Nadia Rahman",
    email: "user1@krishihaat.com",
    password: "User@1234",
    role: "user",
    isVerified: false,
    phone: "01711000011",
    district: "Dhaka",
    address: "House 24, Road 11, Banani, Dhaka 1213",
  },
  {
    key: "buyer2",
    name: "Tanvir Ahmed",
    email: "user2@krishihaat.com",
    password: "User@1234",
    role: "user",
    isVerified: false,
    phone: "01711000012",
    district: "Chattogram",
    address: "Flat 5B, Road 2, Khulshi, Chattogram 4225",
  },
  {
    key: "buyer3",
    name: "Sadia Akter",
    email: "user3@krishihaat.com",
    password: "User@1234",
    role: "user",
    isVerified: false,
    phone: "01711000013",
    district: "Khulna",
    address: "House 8, Sonadanga, Khulna 9000",
  },
  {
    key: "buyer4",
    name: "Rakib Hasan",
    email: "user4@krishihaat.com",
    password: "User@1234",
    role: "user",
    isVerified: false,
    phone: "01711000014",
    district: "Rangpur",
    address: "Station Road, Rangpur 5400",
  },
];

// ---------------------------------------------------------------------------
// Crops (11 active across all six categories + 1 inactive for admin demos)
// ---------------------------------------------------------------------------
const CROPS = [
  {
    name: "Himsagar Mango",
    category: "Fruit",
    image: IMAGES.mango,
    season: "Summer (May–June)",
    description:
      "Fibreless, honey-sweet Himsagar mangoes grown in Chapainawabganj orchards and picked at full maturity.",
    isActive: true,
  },
  {
    name: "Bedana Litchi",
    category: "Fruit",
    image: IMAGES.litchi,
    season: "Late Spring (May–June)",
    description:
      "Small-seeded, juicy Bedana litchi from Dinajpur and Rangpur belt orchards, harvested at dawn.",
    isActive: true,
  },
  {
    name: "Sylhet Pineapple",
    category: "Fruit",
    image: IMAGES.pineapple,
    season: "Monsoon (June–August)",
    description:
      "Fragrant Queen and Giant Kew pineapple grown on hill slopes around Sylhet and Moulvibazar.",
    isActive: true,
  },
  {
    name: "Bogura Pointed Gourd",
    category: "Vegetable",
    image: IMAGES.vegetables,
    season: "Summer (April–July)",
    description:
      "Tender potol (pointed gourd) from Bogura trellis farms, hand-picked young so it cooks soft and sweet.",
    isActive: true,
  },
  {
    name: "Seasonal Greens",
    category: "Vegetable",
    image: IMAGES.greens,
    season: "Winter (November–February)",
    description:
      "A rotating crate of lal shak, palak, kochu shak and fresh salad greens from Rajshahi market gardens.",
    isActive: true,
  },
  {
    name: "Chinigura Rice",
    category: "Rice & Grain",
    image: IMAGES.rice,
    season: "Year-round (Boro & Aman)",
    description:
      "Aromatic short-grain Chinigura rice milled fresh in Naogaon and packed the same week.",
    isActive: true,
  },
  {
    name: "Padma Hilsa",
    category: "Fish",
    image: IMAGES.fish,
    season: "Monsoon (June–October)",
    description:
      "River-caught Padma hilsa from Chandpur ghat, ice-packed within an hour of landing.",
    isActive: true,
  },
  {
    name: "Sundarbans Honey",
    category: "Honey & Dairy",
    image: IMAGES.honey,
    season: "Spring & Autumn harvests",
    description:
      "Raw wild-flower honey collected by Sundarbans mouals in Satkhira, unheated and unfiltered for aroma.",
    isActive: true,
  },
  {
    name: "Sirajganj Ghee",
    category: "Honey & Dairy",
    image: IMAGES.ghee,
    season: "Year-round",
    description:
      "Slow-simmered danadar ghee made from local cow milk in Sirajganj dairy households.",
    isActive: true,
  },
  {
    name: "Bogura Red Chilli",
    category: "Spice",
    image: IMAGES.chilli,
    season: "Winter (December–February)",
    description:
      "Sun-dried Bogura red chillies with deep colour and clean heat, sorted without artificial dye.",
    isActive: true,
  },
  {
    name: "Sylhet Turmeric",
    category: "Spice",
    image: IMAGES.spices,
    season: "Year-round",
    description:
      "High-curcumin turmeric fingers from Sylhet hill farms, dried and ground in small batches.",
    isActive: true,
  },
  {
    name: "Kataribhog Rice",
    category: "Rice & Grain",
    image: IMAGES.grains,
    season: "Aman (November–December)",
    description:
      "Premium aromatic Kataribhog rice — currently deactivated until the next milled batch is listed.",
    isActive: false,
  },
];

// ---------------------------------------------------------------------------
// Harvest batches (11 open incl. 1 sold out, 1 dispatched, 2 delivered, 1 cancelled)
// ---------------------------------------------------------------------------
const BATCHES = [
  {
    key: "mango",
    operator: "operator1",
    crop: "Himsagar Mango",
    title: "First-Pick Himsagar Mango",
    description:
      "Hand-picked at full maturity from 12-year-old trees in Chapainawabganj and packed in ventilated crates the same morning. Each pre-order is weighed after picking and dispatched chilled within 48 hours.",
    image: IMAGES.mango,
    district: "Chapainawabganj",
    harvestInDays: 6,
    totalKg: 600,
    availableKg: 360,
    pricePerKg: 140,
    minOrderKg: 5,
    deliveryCharge: 120,
    status: "open",
    createdDaysAgo: 5,
  },
  {
    key: "litchi",
    operator: "operator1",
    crop: "Bedana Litchi",
    title: "Bedana Litchi from Dinajpur Orchards",
    description:
      "Small-seeded, thin-skinned Bedana litchi harvested early morning from Dinajpur orchards. Packed with leaves in aerated crates and delivered chilled so the fruit reaches you fresh.",
    image: IMAGES.litchi,
    district: "Dinajpur",
    harvestInDays: 9,
    totalKg: 350,
    availableKg: 210,
    pricePerKg: 260,
    minOrderKg: 2,
    deliveryCharge: 150,
    status: "open",
    createdDaysAgo: 4,
  },
  {
    key: "potol",
    operator: "operator1",
    crop: "Bogura Pointed Gourd",
    title: "Bogura Pointed Gourd (Potol) — Morning Pick",
    description:
      "Tender potol picked before sunrise from Bogura trellis farms. Young gourds only — soft skin, small seeds, and sweet flesh for everyday curries.",
    image: IMAGES.vegetables,
    district: "Bogura",
    harvestInDays: 4,
    totalKg: 400,
    availableKg: 285,
    pricePerKg: 60,
    minOrderKg: 3,
    deliveryCharge: 80,
    status: "open",
    createdDaysAgo: 3,
  },
  {
    key: "ghee",
    operator: "operator1",
    crop: "Sirajganj Ghee",
    title: "Padma–Sirajganj Pure Danadar Ghee",
    description:
      "Slow-simmered danadar ghee made from local cow milk in Sirajganj dairy households. Granular texture, nutty aroma, and no vegetable shortening or artificial colour.",
    image: IMAGES.ghee,
    district: "Sirajganj",
    harvestInDays: 12,
    totalKg: 120,
    availableKg: 120,
    pricePerKg: 1350,
    minOrderKg: 1,
    deliveryCharge: 150,
    status: "open",
    createdDaysAgo: 6,
  },
  {
    key: "chilli",
    operator: "operator1",
    crop: "Bogura Red Chilli",
    title: "Bogura Red Chilli — Sun-Dried",
    description:
      "Sun-dried Bogura red chillies sorted by hand for deep colour and clean heat. Stored dry and packed in food-grade bags — no artificial dye or polishing oil.",
    image: IMAGES.chilli,
    district: "Bogura",
    harvestInDays: 15,
    totalKg: 200,
    availableKg: 200,
    pricePerKg: 320,
    minOrderKg: 1,
    deliveryCharge: 100,
    status: "open",
    createdDaysAgo: 7,
  },
  {
    key: "rice",
    operator: "operator1",
    crop: "Chinigura Rice",
    title: "Naogaon Chinigura Rice — Fresh Milled",
    description:
      "Fresh-milled aromatic short-grain Chinigura rice from Naogaon. Cleaned, stone-free, and packed in food-grade bags after milling so the natural fragrance stays intact.",
    image: IMAGES.rice,
    district: "Naogaon",
    harvestInDays: -12,
    totalKg: 800,
    availableKg: 200,
    pricePerKg: 95,
    minOrderKg: 10,
    deliveryCharge: 100,
    status: "delivered",
    createdDaysAgo: 26,
  },
  {
    key: "greens",
    operator: "operator1",
    crop: "Seasonal Greens",
    title: "Rajshahi Seasonal Greens — Winter Crate",
    description:
      "A rotating 5 kg crate of lal shak, palak, kochu shak and salad greens from Rajshahi market gardens. This batch was cancelled after heavy fog damaged the crop.",
    image: IMAGES.greens,
    district: "Rajshahi",
    harvestInDays: 7,
    totalKg: 300,
    availableKg: 255,
    pricePerKg: 70,
    minOrderKg: 5,
    deliveryCharge: 90,
    status: "cancelled",
    createdDaysAgo: 10,
  },
  {
    key: "earlyLitchi",
    operator: "operator1",
    crop: "Bedana Litchi",
    title: "Dinajpur Bedana Litchi — Early Bird Crate",
    description:
      "Early-season Bedana litchi from our partner Dinajpur orchards. Every crate in this limited batch is already pre-ordered.",
    image: IMAGES.litchi,
    district: "Dinajpur",
    harvestInDays: 7,
    totalKg: 250,
    availableKg: 0,
    pricePerKg: 280,
    minOrderKg: 2,
    deliveryCharge: 150,
    status: "open",
    createdDaysAgo: 8,
  },
  {
    key: "honey",
    operator: "operator2",
    crop: "Sundarbans Honey",
    title: "Sundarbans Wild Khalisha Honey",
    description:
      "Raw wild-flower honey collected by Sundarbans mouals in Satkhira. Unheated and unfiltered so natural enzymes and floral aroma stay intact.",
    image: IMAGES.honey,
    district: "Satkhira",
    harvestInDays: 14,
    totalKg: 150,
    availableKg: 120,
    pricePerKg: 950,
    minOrderKg: 1,
    deliveryCharge: 120,
    status: "open",
    createdDaysAgo: 5,
  },
  {
    key: "hilsa",
    operator: "operator2",
    crop: "Padma Hilsa",
    title: "Chandpur Padma Hilsa — Ice-Packed",
    description:
      "River-caught Padma hilsa landed at Chandpur ghat and ice-packed within the hour. Each fish is cleaned, weighed, and sealed for the trip to your kitchen.",
    image: IMAGES.fish,
    district: "Chandpur",
    harvestInDays: 5,
    totalKg: 220,
    availableKg: 160,
    pricePerKg: 1200,
    minOrderKg: 2,
    deliveryCharge: 200,
    status: "open",
    createdDaysAgo: 2,
  },
  {
    key: "pineapple",
    operator: "operator2",
    crop: "Sylhet Pineapple",
    title: "Sylhet Queen Pineapple — Hand-Picked",
    description:
      "Fragrant Queen pineapple hand-picked from Sylhet hill slopes at golden ripeness. Cut and crated only after your pre-order closes.",
    image: IMAGES.pineapple,
    district: "Sylhet",
    harvestInDays: 8,
    totalKg: 500,
    availableKg: 420,
    pricePerKg: 55,
    minOrderKg: 5,
    deliveryCharge: 130,
    status: "open",
    createdDaysAgo: 3,
  },
  {
    key: "turmeric",
    operator: "operator2",
    crop: "Sylhet Turmeric",
    title: "Sylhet Turmeric — High-Curcumin Fingers",
    description:
      "High-curcumin turmeric fingers from Sylhet hill farms, dried and ground in small batches. Deep golden colour with a clean, earthy aroma.",
    image: IMAGES.spices,
    district: "Sylhet",
    harvestInDays: -10,
    totalKg: 300,
    availableKg: 80,
    pricePerKg: 180,
    minOrderKg: 2,
    deliveryCharge: 100,
    status: "dispatched",
    createdDaysAgo: 20,
  },
  {
    key: "honeySpring",
    operator: "operator2",
    crop: "Sundarbans Honey",
    title: "Sundarbans Wild Honey — Spring Reserve",
    description:
      "Our spring flight of Sundarbans wild honey — raw, unheated, and bottled by the Satkhira mouals' cooperative.",
    image: IMAGES.honey,
    district: "Satkhira",
    harvestInDays: -25,
    totalKg: 100,
    availableKg: 20,
    pricePerKg: 900,
    minOrderKg: 1,
    deliveryCharge: 120,
    status: "delivered",
    createdDaysAgo: 42,
  },
  {
    key: "chilliReserve",
    operator: "operator1",
    crop: "Bogura Red Chilli",
    title: "Bogura Red Chilli — Jhal King Reserve",
    description:
      "A fiery reserve lot of sun-dried Jhal King chillies from Bogura, sorted for deep red colour and stored dry until dispatch.",
    image: IMAGES.chilli,
    district: "Bogura",
    harvestInDays: 18,
    totalKg: 150,
    availableKg: 150,
    pricePerKg: 300,
    minOrderKg: 1,
    deliveryCharge: 100,
    status: "open",
    createdDaysAgo: 2,
  },
  {
    key: "pineappleJuice",
    operator: "operator2",
    crop: "Sylhet Pineapple",
    title: "Sylhet Giant Kew Pineapple — Juice Batch",
    description:
      "Large, juicy Giant Kew pineapples from Sylhet hill gardens — ideal for fresh juice, pickles, and family gatherings. Hand-picked at golden ripeness.",
    image: IMAGES.pineapple,
    district: "Sylhet",
    harvestInDays: 11,
    totalKg: 600,
    availableKg: 600,
    pricePerKg: 45,
    minOrderKg: 10,
    deliveryCharge: 130,
    status: "open",
    createdDaysAgo: 1,
  },
];

// ---------------------------------------------------------------------------
// Orders + payments (paid quantities match each batch's totalKg - availableKg)
// ---------------------------------------------------------------------------
const ORDERS = [
  // Mango batch (sold 240 kg: 60 + 100 + 80)
  { batch: "mango", buyer: "buyer1", qty: 60, status: "confirmed", paid: true, tranId: "SEED-MNG-1001", method: "bKash", daysAgo: 4 },
  { batch: "mango", buyer: "buyer2", qty: 100, status: "confirmed", paid: true, tranId: "SEED-MNG-1002", method: "VISA", daysAgo: 3 },
  { batch: "mango", buyer: "buyer1", qty: 80, status: "confirmed", paid: true, tranId: "SEED-MNG-1003", method: "Nagad", daysAgo: 2 },
  { batch: "mango", buyer: "buyer2", qty: 25, status: "failed", paid: false, method: "Mastercard", tranId: "SEED-MNG-9001", paymentRecordStatus: "FAILED", daysAgo: 3 },
  { batch: "mango", buyer: "buyer1", qty: 15, status: "pending", paid: false, tranId: "SEED-MNG-8001", daysAgo: 1, noPayment: true },

  // Litchi batch (sold 140 kg: 40 + 100)
  { batch: "litchi", buyer: "buyer1", qty: 40, status: "confirmed", paid: true, tranId: "SEED-LYC-1001", method: "bKash", daysAgo: 3 },
  { batch: "litchi", buyer: "buyer2", qty: 100, status: "confirmed", paid: true, tranId: "SEED-LYC-1002", method: "VISA", daysAgo: 2 },
  { batch: "litchi", buyer: "buyer1", qty: 10, status: "cancelled", paid: false, method: "Nagad", tranId: "SEED-LYC-9001", paymentRecordStatus: "CANCELLED", daysAgo: 2 },

  // Pointed gourd batch (sold 115 kg: 40 + 75)
  { batch: "potol", buyer: "buyer1", qty: 40, status: "confirmed", paid: true, tranId: "SEED-PTL-1001", method: "bKash", daysAgo: 2 },
  { batch: "potol", buyer: "buyer2", qty: 75, status: "confirmed", paid: true, tranId: "SEED-PTL-1002", method: "Rocket", daysAgo: 1 },

  // Rice batch — delivered (sold 600 kg: 250 + 350)
  { batch: "rice", buyer: "buyer1", qty: 250, status: "delivered", paid: true, tranId: "SEED-RIC-1001", method: "bKash", daysAgo: 20 },
  { batch: "rice", buyer: "buyer2", qty: 350, status: "delivered", paid: true, tranId: "SEED-RIC-1002", method: "VISA", daysAgo: 18 },

  // Greens batch — cancelled, paid order becomes refund pending (sold 45 kg)
  { batch: "greens", buyer: "buyer1", qty: 45, status: "cancelled", paymentStatus: "refund_pending", paid: true, tranId: "SEED-GRN-1001", method: "bKash", daysAgo: 6 },

  // Sold-out early litchi batch (sold 250 kg: 100 + 150)
  { batch: "earlyLitchi", buyer: "buyer2", qty: 100, status: "confirmed", paid: true, tranId: "SEED-LYC-2001", method: "VISA", daysAgo: 6 },
  { batch: "earlyLitchi", buyer: "buyer1", qty: 150, status: "confirmed", paid: true, tranId: "SEED-LYC-2002", method: "bKash", daysAgo: 5 },

  // Sundarbans honey batch (sold 30 kg: 10 + 20)
  { batch: "honey", buyer: "buyer1", qty: 10, status: "confirmed", paid: true, tranId: "SEED-HNY-1001", method: "bKash", daysAgo: 3 },
  { batch: "honey", buyer: "buyer2", qty: 20, status: "confirmed", paid: true, tranId: "SEED-HNY-1002", method: "VISA", daysAgo: 2 },

  // Hilsa batch (sold 60 kg: 25 + 35)
  { batch: "hilsa", buyer: "buyer2", qty: 25, status: "confirmed", paid: true, tranId: "SEED-HLS-1001", method: "bKash", daysAgo: 2 },
  { batch: "hilsa", buyer: "buyer1", qty: 35, status: "confirmed", paid: true, tranId: "SEED-HLS-1002", method: "VISA", daysAgo: 1 },

  // Pineapple batch (sold 80 kg + one failed attempt)
  { batch: "pineapple", buyer: "buyer1", qty: 80, status: "confirmed", paid: true, tranId: "SEED-PIN-1001", method: "bKash", daysAgo: 3 },
  { batch: "pineapple", buyer: "buyer2", qty: 40, status: "failed", paid: false, method: "Nagad", tranId: "SEED-PIN-9001", paymentRecordStatus: "FAILED", daysAgo: 2 },

  // Turmeric batch — dispatched (sold 220 kg: 100 + 120)
  { batch: "turmeric", buyer: "buyer1", qty: 100, status: "dispatched", paid: true, tranId: "SEED-TRM-1001", method: "bKash", daysAgo: 12 },
  { batch: "turmeric", buyer: "buyer2", qty: 120, status: "dispatched", paid: true, tranId: "SEED-TRM-1002", method: "VISA", daysAgo: 11 },

  // Spring honey batch — delivered (sold 80 kg: 30 + 50)
  { batch: "honeySpring", buyer: "buyer1", qty: 30, status: "delivered", paid: true, tranId: "SEED-HNY-2001", method: "bKash", daysAgo: 34 },
  { batch: "honeySpring", buyer: "buyer2", qty: 50, status: "delivered", paid: true, tranId: "SEED-HNY-2002", method: "VISA", daysAgo: 32 },
];

const created = { accounts: 0, crops: 0, batches: 0, orders: 0, payments: 0 };

async function ensureAccount(account) {
  const existing = await User.findOne({ email: account.email }).lean();
  if (!existing) {
    const auth = await getAuth();
    const body = {
      email: account.email,
      password: account.password,
      name: account.name,
      role: account.role === "admin" ? "user" : account.role,
      phone: account.phone || "",
      district: account.district || "",
      address: account.address || "",
    };
    if (account.role === "operator") body.farmName = account.farmName;
    await auth.api.signUpEmail({ body });
    created.accounts += 1;
  }

  const update = {
    name: account.name,
    role: account.role,
    isVerified: Boolean(account.isVerified),
    phone: account.phone || "",
    district: account.district || "",
    address: account.address || "",
  };
  if (account.role === "operator") update.farmName = account.farmName;
  await User.updateOne({ email: account.email }, { $set: update });
}

async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = env.adminName;
  if (!email) throw new Error("ADMIN_EMAIL must be set in .env to seed the admin account");

  const existing = await User.findOne({ email }).lean();
  if (!existing) {
    if (!password) {
      throw new Error("ADMIN_PASSWORD must be set in .env to create the admin account");
    }
    const auth = await getAuth();
    await auth.api.signUpEmail({ body: { email, password, name } });
    created.accounts += 1;
  }
  await User.updateOne({ email }, { $set: { role: "admin", isVerified: true, name } });
  return { email, name };
}

async function seed() {
  await connectDB();

  const admin = await ensureAdmin();
  const accountMap = {};
  for (const account of TEST_ACCOUNTS) {
    await ensureAccount(account);
    accountMap[account.key] = account;
  }

  const cropMap = {};
  for (const crop of CROPS) {
    const exists = await Crop.findOne({ name: crop.name }).lean();
    if (!exists) created.crops += 1;
    await Crop.updateOne({ name: crop.name }, { $set: crop }, { upsert: true });
    cropMap[crop.name] = await Crop.findOne({ name: crop.name }).lean();
  }

  const batchMap = {};
  for (const def of BATCHES) {
    const crop = cropMap[def.crop];
    if (!crop) throw new Error(`Unknown crop "${def.crop}" for batch "${def.title}"`);
    const operator = accountMap[def.operator];
    const createdAt = daysAgo(def.createdDaysAgo);
    const doc = {
      cropId: crop._id,
      cropName: crop.name,
      category: crop.category,
      title: def.title,
      description: def.description,
      image: def.image,
      district: def.district,
      harvestDate: inDays(def.harvestInDays),
      totalKg: def.totalKg,
      availableKg: def.availableKg,
      pricePerKg: def.pricePerKg,
      minOrderKg: def.minOrderKg,
      deliveryCharge: def.deliveryCharge,
      status: def.status,
      operatorName: operator.name,
      operatorEmail: operator.email,
      farmName: operator.farmName,
      createdAt,
      updatedAt: createdAt,
    };
    const exists = await Batch.findOne({ title: def.title }).lean();
    if (!exists) created.batches += 1;
    await Batch.updateOne(
      { title: def.title },
      { $setOnInsert: doc },
      { upsert: true, timestamps: false },
    );
    batchMap[def.key] = await Batch.findOne({ title: def.title }).lean();
  }

  for (const def of ORDERS) {
    const batch = batchMap[def.batch];
    const buyer = accountMap[def.buyer];
    if (!batch || !buyer) throw new Error(`Invalid seed order ${def.tranId}`);
    const totalAmount = def.qty * batch.pricePerKg + batch.deliveryCharge;
    const paymentStatus = def.paid ? def.paymentStatus || "paid" : "unpaid";
    const recordStatus = def.paid ? "VALID" : def.paymentRecordStatus || "FAILED";
    const createdAt = daysAgo(def.daysAgo);
    const orderDoc = {
      batchId: batch._id,
      batchTitle: batch.title,
      cropName: batch.cropName,
      image: batch.image,
      harvestDate: batch.harvestDate,
      operatorEmail: batch.operatorEmail,
      farmName: batch.farmName,
      buyerName: buyer.name,
      buyerEmail: buyer.email,
      buyerPhone: buyer.phone,
      deliveryAddress: buyer.address,
      deliveryDistrict: buyer.district,
      quantityKg: def.qty,
      pricePerKg: batch.pricePerKg,
      deliveryCharge: batch.deliveryCharge,
      totalAmount,
      status: def.status,
      paymentStatus,
      tranId: def.tranId,
      createdAt,
      updatedAt: createdAt,
    };
    const existingOrder = await Order.findOne({ tranId: def.tranId }).lean();
    if (!existingOrder) created.orders += 1;
    await Order.updateOne(
      { tranId: def.tranId },
      { $setOnInsert: orderDoc },
      { upsert: true, timestamps: false },
    );
    const order = existingOrder || (await Order.findOne({ tranId: def.tranId }).lean());

    if (!def.noPayment) {
      const paymentDoc = {
        orderId: order._id,
        batchId: batch._id,
        tranId: def.tranId,
        amount: totalAmount,
        currency: "BDT",
        status: recordStatus,
        cardType: def.method || (def.paid ? "bKash" : ""),
        buyerEmail: buyer.email,
        operatorEmail: batch.operatorEmail,
        cropName: batch.cropName,
        createdAt: new Date(createdAt.getTime() + 2 * 60 * 1000),
        updatedAt: new Date(createdAt.getTime() + 2 * 60 * 1000),
      };
      if (paymentDoc.status === "VALID") paymentDoc.valId = `VAL-${def.tranId}`;
      const existingPayment = await Payment.findOne({
        tranId: def.tranId,
        status: paymentDoc.status,
      }).lean();
      if (!existingPayment) created.payments += 1;
      await Payment.updateOne(
        { tranId: def.tranId, status: paymentDoc.status },
        { $setOnInsert: paymentDoc },
        { upsert: true, timestamps: false },
      );
    }
  }

  const [users, crops, batches, orders, payments] = await Promise.all([
    User.countDocuments(),
    Crop.countDocuments(),
    Batch.countDocuments(),
    Order.countDocuments(),
    Payment.countDocuments(),
  ]);

  console.log("Seed complete.");
  console.log(
    `Inserted ${created.accounts} accounts, ${created.crops} crops, ${created.batches} batches, ${created.orders} orders, ${created.payments} payments.`,
  );
  console.log(`Totals in DB: ${users} users, ${crops} crops, ${batches} batches, ${orders} orders, ${payments} payments.`);
  console.log("\nDemo accounts:");
  console.log(`  Admin:              ${admin.email} / (ADMIN_PASSWORD from .env)`);
  for (const account of TEST_ACCOUNTS) {
    console.log(
      `  ${account.role.padEnd(8)} ${account.isVerified ? "verified  " : "unverified"} ${account.email} / ${account.password}${account.farmName ? ` — ${account.farmName}` : ""}`,
    );
  }
}

seed()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Seed failed:", err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
