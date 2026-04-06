import { connectToDatabase } from "./db";
import { getSession } from "./session";
import { User } from "../models/User";

export async function getCurrentUserDocument() {
  const session = await getSession();
  if (!session) return null;

  await connectToDatabase();
  const user = await User.findById(session.userId);
  return user;
}

export async function requireAuthenticatedUser() {
  const user = await getCurrentUserDocument();
  if (!user) {
    throw new Error("Unauthorized");
  }

  return user;
}

export async function requireAdminUser() {
  const user = await requireAuthenticatedUser();
  if (user.role !== "admin") {
    throw new Error("Forbidden");
  }

  return user;
}
