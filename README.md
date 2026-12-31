# KrishiHaat — Farm-to-Home Harvest Pre-Order Platform (Server)

Express.js + MongoDB REST API for **KrishiHaat**, a farm-to-home harvest pre-order platform for Bangladesh. Verified farmer groups (**Operators**) publish upcoming harvests as **Harvest Batches**; buyers pre-order in kilograms and pay through **SSLCommerz**; admins manage crops, verify operators and view platform analytics. A **Gemini AI Harvest Assistant** recommends open batches using live database data.

This repository contains the **server API**. The Next.js 16 client lives in a separate repository: `krishi-hat-client`.

## Live URLs

| Service | URL |
| :--- | :--- |
| API server (this app) | https://krishi-hat-server-gilt.vercel.app |
| Client | https://krishi-hat-client-eight.vercel.app |

Health check: `GET /health` → `{ "status": "ok", "db": "connected" }`.

## Demo credentials

Use these accounts on the live site (`https://krishi-hat-client-eight.vercel.app/login`). They match the accounts created by `npm run seed`; the admin values come from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`.

| Role | Name | Email | Password | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Admin | Krishi Haat Admin | `ashikurrahaman9988@gmail.com` | `Admin@1234` | Manage crops, verify operators, view all data |
| Operator | Rafiqul Islam | `operator1@krishihaat.com` | `Operator@123` | Verified - Padma Agro Farm, Rajshahi |
| Operator | Momena Begum | `operator2@krishihaat.com` | `Operator@123` | Verified - Haor Fresh Producers, Sylhet |
| Buyer (User) | Nadia Rahman | `user1@krishihaat.com` | `User@1234` | Buyer account |
| Buyer (User) | Tanvir Ahmed | `user2@krishihaat.com` | `User@1234` | Buyer account |

- Additional seeded accounts: `user3@krishihaat.com` / `User@1234`, `user4@krishihaat.com` / `User@1234`, and an unverified operator `operator3@krishihaat.com` / `Operator@123` for testing the admin verification flow.
- Buyers and operators can also self-register through the client; admins verify operators via `PATCH /api/admin/users/:id/verify`.
- The admin account can be recreated or updated with `npm run create-admin`.

## Tech stack & npm packages

| Package | Purpose |
| :--- | :--- |
| `express` (5) | HTTP server and routing |
| `mongoose` (9) | MongoDB ODM, schemas and aggregation |
| `better-auth` | Authentication (email/password + Google OAuth, JWT plugin, MongoDB adapter) |
| `jose` | JWT verification using BetterAuth's JWKS |
| `cors`, `cookie-parser` | Cross-origin access for the client and cookie parsing |
| `dotenv` | Environment configuration |
| `multer` | In-memory image upload handling before forwarding to ImgBB |
| `@google/genai` | Google Gemini API client for the Harvest Assistant |
| `nodemon` (dev) | Auto-restart during development |

Plain JavaScript (ESM, `"type": "module"`), no TypeScript. Deployed on **Vercel** as a serverless Express function (`api/index.js` + `vercel.json`).

## Getting started

Requirements: Node.js 20+ and a MongoDB database (local or Atlas).

```bash
npm install
cp .env.example .env   # fill in the values
npm run seed           # optional: populate demo accounts, crops, batches, orders and payments
npm run dev            # starts on http://localhost:5000
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start with nodemon (auto-reload) |
| `npm run start` | Start with plain Node.js |
| `npm run seed` | Seed demo accounts, crops, batches, orders and payments (idempotent, safe to re-run) |
| `npm run create-admin` | Create/update the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` |

### Environment variables

See `.env.example` for the full template. Never commit `.env`.

| Variable | Description |
| :--- | :--- |
| `PORT`, `NODE_ENV` | Local server port and environment |
| `MONGODB_URI`, `DB_NAME` | MongoDB connection string and database name (`krishihaat`) |
| `CLIENT_URL` | Client origin added to CORS allowed origins and BetterAuth trusted origins |
| `SERVER_URL` | Public base URL of this server, used for SSLCommerz callback URLs |
| `BETTER_AUTH_SECRET` | Secret used by BetterAuth and JWT signing |
| `BETTER_AUTH_URL` | **Client origin** (e.g. `http://localhost:3000`); the client proxies `/api/auth/*` here so cookies stay first-party |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth credentials for "Continue with Google" |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_IS_LIVE` | SSLCommerz sandbox/live credentials |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini API key (server-side only) and model name |
| `IMGBB_API_KEY` | ImgBB API key used only by `POST /api/upload` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Admin account used by `npm run create-admin` |

## Architecture

Feature-based modules under `src/modules/<feature>/` with route, controller, service and Mongoose model files:

```
src/
  app.js, server.js          Express app, middleware and server bootstrap
  config/                    env.js (config), db.js (cached Mongoose connection)
  lib/                       better-auth.js, http-error.js
  middleware/auth.js         verifyToken, verifyUser, verifyOperator, verifyAdmin, requireVerifiedOperator
  modules/
    users/                   Profile read/update (own account only)
    crop/                    Crop CRUD (public active list, admin management)
    batch/                   Batch listing/search/filter/sort/pagination, operator CRUD, status transitions
    order/                   Buyer pre-orders, My Orders, batch orders
    payment/                 SSLCommerz init, success/fail/cancel callbacks, IPN, payment history
    operator/                Operator stats and batch order summaries
    admin/                   Admin stats, users, verification, all batches, transactions
    ai/                      Harvest Assistant chat endpoint (Gemini)
    upload/                  Protected image upload to ImgBB
  seed/                      create-admin.js, seed.js
```

### Seed data (`npm run seed`)

`npm run seed` is idempotent (safe to run repeatedly) and creates a complete demo dataset:

- Admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, 2 verified operators, 1 unverified operator and 4 buyers (credentials above).
- 11 active crops across all six categories plus 1 inactive crop for testing admin activation.
- 15 harvest batches: 11 open (including 1 sold out), 1 dispatched, 2 delivered and 1 cancelled.
- 25 orders and 24 payment records, including VALID paid orders, FAILED and CANCELLED attempts, and a paid order marked `refund_pending` on a cancelled batch.

The live site already has demo data seeded with the same accounts, including successful SSLCommerz sandbox payments.

### Database collections

Five own collections (BetterAuth's `user`/`session`/`account`/`verification` are managed by BetterAuth, with users mapped to `users` via `usePlural: true` and extended via `additionalFields`):

1. **users** — name, email, image, role (`user` | `operator` | `admin`), phone, district, address, farmName, isVerified, timestamps.
2. **crops** — name (unique), category (`Fruit` | `Vegetable` | `Rice & Grain` | `Fish` | `Honey & Dairy` | `Spice`), image, season, description, isActive, timestamps.
3. **batches** — cropId, copied cropName/category, title, description, image, district, harvestDate, totalKg, availableKg, pricePerKg, minOrderKg, deliveryCharge, status (`open` | `dispatched` | `delivered` | `cancelled`), operatorName/operatorEmail/farmName copied from the logged-in operator, timestamps.
4. **orders** — batch snapshot (batchId, batchTitle, cropName, image, harvestDate, operatorEmail, farmName), buyer info (buyerName, buyerEmail, buyerPhone, deliveryAddress, deliveryDistrict), quantityKg, pricePerKg, deliveryCharge, server-calculated totalAmount, status (`pending` | `confirmed` | `dispatched` | `delivered` | `failed` | `cancelled`), paymentStatus (`unpaid` | `paid` | `refund_pending`), unique tranId, timestamps.
5. **payments** — orderId, batchId, tranId, valId, amount, currency (`BDT`), status (`VALID` | `FAILED` | `CANCELLED`), cardType, buyerEmail, operatorEmail, cropName, timestamps.

## API overview

| Method & path | Access |
| :--- | :--- |
| `GET /api/batches` — public list; query: `search`, `category`, `district`, `sort` (`price-asc`, `price-desc`, `harvest-asc`), `page`, `limit` (default 9) | Public |
| `GET /api/batches/:id` | Public |
| `GET /api/crops` (active crops only) | Public |
| `GET /api/users/me`, `PATCH /api/users/me` | Logged-in user (own profile only) |
| `POST /api/orders` (creates order + initiates SSLCommerz), `GET /api/orders/my`, `GET /api/orders/my/stats`, `GET /api/orders/tran/:tranId`, `GET /api/payments/my` | Buyer (`verifyToken`, `verifyUser`) |
| `POST /api/ai/chat` | Buyer (Harvest Assistant) |
| `GET /api/batches/mine/list`, `POST /api/batches`, `PATCH /api/batches/:id`, `DELETE /api/batches/:id`, `PATCH /api/batches/:id/status`, `GET /api/batches/:id/orders` | Operator (`verifyToken`, `verifyOperator`; writes require `isVerified`) |
| `GET /api/operator/stats` | Operator |
| `POST /api/crops`, `PATCH /api/crops/:id`, `DELETE /api/crops/:id`, `GET /api/crops/all` | Admin (`verifyToken`, `verifyAdmin`) |
| `GET /api/admin/users`, `PATCH /api/admin/users/:id/verify`, `GET /api/admin/batches`, `GET /api/admin/payments`, `GET /api/admin/stats` | Admin |
| `POST /api/upload` (multipart image → ImgBB) | Logged-in user |
| `/api/payment/success`, `/api/payment/fail`, `/api/payment/cancel`, `/api/payment/ipn` (POST & GET) | SSLCommerz callbacks (validated server-side, no JWT) |

### Security & business rules

- **Auth:** BetterAuth handles `/api/auth/*` on this server (proxied by the client). The client sends `Authorization: Bearer <JWT>` on protected requests; `verifyToken` checks the JWT, then role middleware loads the user by `req.user.email` and returns **401** for missing/invalid tokens and **403** for wrong roles.
- **No escalation via profile/auth update:** `databaseHooks.user.update.before` blocks any `role`/`isVerified` change through BetterAuth's `update-user` (403), and the profile endpoint ignores email/role/verification fields.
- **Ownership:** operators only see/edit/delete their own batches and orders; buyers only see their own orders/payments. Queries filter by `req.user.email` from the token, never by client-supplied email.
- **Batch creation:** only verified operators, active crops only, future harvest date, positive numbers; operator identity copied from the logged-in user.
- **Batch editing:** only open batches; `totalKg` cannot go below kg already sold. The `totalKg`/`availableKg` update is a single atomic MongoDB aggregation-pipeline update with a `$expr` guard, so a concurrent payment's `$inc` on `availableKg` is never lost to a stale read-save.
- **Ordering:** only open batches with future harvest dates and available stock; whole-number `quantityKg` between `minOrderKg` and `availableKg`; `totalAmount` is always recalculated on the server.
- **Payments:** SSLCommerz callbacks are validated with the validation API and checked for matching amount/tran_id. Orders are claimed atomically to make repeated callbacks idempotent.
- **No overselling:** stock is decremented with one conditional `findOneAndUpdate` (`status: 'open'`, `availableKg >= quantityKg`, `$inc: { availableKg: -quantityKg }`). If it returns `null`, the order is set to `cancelled` / `refund_pending` and the VALID payment record is kept for refund.
- **Status transitions:** `open → dispatched` (confirmed orders → dispatched), `open → cancelled` (confirmed orders → cancelled + refund_pending), `dispatched → delivered` (dispatched orders → delivered). `delivered` and `cancelled` are final; all other changes return 400/409.
- **Crops:** deleting a crop used by any batch is blocked; deactivate instead. Inactive crops cannot be used for new batches.
- **Uploads:** `POST /api/upload` accepts an image (max 5 MB) in memory and forwards it to ImgBB; the API key stays on the server.

## AI feature — Harvest Assistant

- Endpoint: `POST /api/ai/chat` (buyer-authenticated via `verifyToken`, `verifyUser`).
- Request: `{ message, history? }` where `history` is a short list of previous `{ role: "user" | "model", text }` turns (length and count limits enforced).
- The service loads real database context — up to 30 open, in-stock batches with future harvest dates (title, crop, category, district, harvest date, price per kg, min order, delivery charge, available kg, farm) and up to 40 active crops — and combines it with a clear system instruction: a friendly farm-produce assistant that recommends KrishiHaat harvests and stays on topic.
- Uses `@google/genai` with `GEMINI_API_KEY` / `GEMINI_MODEL`; the key is read only on the server.
- Response: `{ reply, recommendations, openCount }` where `reply` is the assistant's answer, `recommendations` holds up to 3 matching batch cards, and `openCount` is the current number of open pre-orderable batches.
- Errors are mapped to friendly JSON messages: 400 invalid input, 429 rate limit/quota (`RESOURCE_EXHAUSTED`), 503 missing/invalid API key, 504 timeout, 502 other Gemini failures. The client displays these in its chat error state/toast.

## Deployment (Vercel)

The server is deployed as a Vercel serverless function via `api/index.js` and `vercel.json`; the Mongoose connection is cached across warm invocations.

Set these environment variables in Vercel:

- `MONGODB_URI`, `DB_NAME`, `NODE_ENV=production`
- `CLIENT_URL` = deployed client URL, `SERVER_URL` = deployed server URL
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` = deployed **client** URL
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_IS_LIVE=false` (or `true` for live)
- `GEMINI_API_KEY`, `GEMINI_MODEL`
- `IMGBB_API_KEY`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`

Ensure the deployed client URL is present in both the CORS allowed origins (`CLIENT_URL`) and BetterAuth `trustedOrigins`, and that SSLCommerz `success_url`/`fail_url`/`cancel_url` point to the deployed server.

To populate a fresh database with demo data, run `npm run seed` with the production `MONGODB_URI`, `DB_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` set in the environment.

## Related repository

- Client app (`krishi-hat-client`): Next.js 16 App Router, React 19, Tailwind CSS v4, Base UI components, Motion, Sonner, Recharts. See its `README.md` for routes, features and setup.
