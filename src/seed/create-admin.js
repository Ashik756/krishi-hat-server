import { connectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { getAuth } from "../lib/better-auth.js";
import User from "../modules/users/user.model.js";
import mongoose from "mongoose";

async function run() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env");
  }

  await connectDB();
  const auth = await getAuth();

  const existing = await User.findOne({ email });
  if (!existing) {
    await auth.api.signUpEmail({
      body: { email, password, name: env.adminName },
    });
  }

  await User.updateOne(
    { email },
    { $set: { role: "admin", isVerified: true, name: env.adminName } },
  );

  console.log(`Admin account ready: ${email}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
