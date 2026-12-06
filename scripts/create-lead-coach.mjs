// Create (or promote) the lead coach account: the CEO's login for /coach.
//
//   MONGODB_URI=... LEAD_COACH_EMAIL=... LEAD_COACH_PASSWORD=... \
//   LEAD_COACH_FIRST_NAME=Precious LEAD_COACH_LAST_NAME=Evans \
//   node scripts/create-lead-coach.mjs
//
// An existing student account with that email is left alone and the script
// stops, so a client account is never turned into a coach by accident.
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/talento";
const dbName = process.env.MONGODB_DB_NAME ?? "talento";
const email = String(process.env.LEAD_COACH_EMAIL ?? "").trim().toLowerCase();
const password = process.env.LEAD_COACH_PASSWORD ?? "";
const firstName = process.env.LEAD_COACH_FIRST_NAME ?? "Precious";
const lastName = process.env.LEAD_COACH_LAST_NAME ?? "Evans";

if (!email || password.length < 12) {
  console.error("Set LEAD_COACH_EMAIL and LEAD_COACH_PASSWORD (12+ characters).");
  process.exit(1);
}

await mongoose.connect(uri, { dbName });
const users = mongoose.connection.collection("users");
const existing = await users.findOne({ email });

if (existing && existing.role === "student") {
  console.error(`${email} is a client account. Use a different email for the coach login.`);
  await mongoose.disconnect();
  process.exit(1);
}

const passwordHash = await bcrypt.hash(password, 10);
if (existing) {
  await users.updateOne(
    { _id: existing._id },
    { $set: { role: existing.role === "admin" ? "admin" : "coach", isLeadCoach: true, coachActive: true, passwordHash } }
  );
  console.log(`Updated ${email}: lead coach.`);
} else {
  await users.insertOne({
    role: "coach",
    firstName,
    lastName,
    email,
    passwordHash,
    emailVerified: true,
    isLeadCoach: true,
    coachActive: true,
    track: "community",
    onboardingStatus: "not_required",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  console.log(`Created lead coach ${email}. Sign in at /coach/login.`);
}

await mongoose.disconnect();
