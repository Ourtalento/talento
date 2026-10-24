import mongoose from "mongoose";
import { connectToDatabase } from "../../src/lib/db";
import { User } from "../../src/models/User";

export async function resetDatabase() {
  await connectToDatabase();
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({})
    )
  );
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  global.mongooseCache = { conn: null, promise: null };
}

let studentCount = 0;

export async function createStudent(overrides: Record<string, unknown> = {}) {
  studentCount += 1;
  return User.create({
    role: "student",
    firstName: `Student${studentCount}`,
    lastName: "Test",
    email: `student${studentCount}@example.com`,
    passwordHash: "not-used",
    program: "monthly",
    selectedPlanType: "monthly",
    selectedCountry: "NG",
    country: "NG",
    ...overrides,
  });
}

export function jsonRequest(url: string, method: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
