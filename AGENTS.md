# AGENTS.md — krishi-hat-server

**Working rule (IMPORTANT): Work on one step at a time. Do not start the next step until the user says so.**
The project-wide rules live in `../krishi-hat-client/AGENTS.md` — read it before any work (tech stack, design system, routes, data model, API matrix, business rules, 12-step build plan).

## Project

KrishiHaat backend — Node.js + Express (ESM, `"type": "module"`) + MongoDB/Mongoose, modular pattern. Currently only a bare `package.json`; no git repo yet (must be initialized and get 12+ meaningful commits by the end). Requirements: `C:\Users\ashik\Downloads\Assignment-10_CAT_0008 .docx.md`.

## Modular pattern (required)

Each feature module under `src/modules/<feature>/` has its own route, controller, service and Mongoose model:
- `users` (BetterAuth user + additionalFields: role, phone, district, address, farmName, isVerified)
- `crop`, `batch`, `order`, `payment`, `ai`, plus `admin` / `operator` routes for stats and management.
- `src/middleware/`: `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin` (401 missing/invalid token, 403 wrong role; batch create/update also requires `isVerified: true`).
- Exactly 5 own collections: `users`, `crops`, `batches`, `orders`, `payments` (BetterAuth's session/account/verification collections are extra).
- All business rules, field lists, status transitions, payment flow, atomic stock update (`findOneAndUpdate` with `availableKg: { $gte: order.quantityKg }` and `$inc`), aggregation stats, server-only Gemini key, and API access matrix are in `../krishi-hat-client/AGENTS.md` — follow them exactly.
- Filter all data by `req.user.email` from the JWT, never by client-supplied email. Calculate `totalAmount` only on the server. Validate SSLCommerz payments with the validation API + amount/tranId match before confirming.
- SSLCommerz `success_url` / `fail_url` / `cancel_url` must point to the deployed server URL (`SERVER_URL`), never localhost in production.
- CORS allowed origins + BetterAuth trusted origins must include the deployed client domain. .env secrets never committed.
- Seed script must create ≥8 crops, 2 verified operators, 10+ batches (sold out / dispatched / delivered mix), paid orders, and Admin + test accounts.
- Build order follows the 12 steps; do not jump ahead.

## Planned commands

- `npm run dev` — dev server (node --watch / nodemon)
- `npm start` — production start
- `npm run seed` — seed database
