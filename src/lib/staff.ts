import { Types } from "mongoose";
import { getCurrentUserDocument } from "./server-auth";

/**
 * The team beyond admins. Coaches run client programmes, mentors take calls,
 * community managers look after the communities they're given, and customer
 * support answers members' support chats. Admins
 * create every one of these accounts; nobody can sign up as staff.
 */
export const STAFF_ROLES = ["coach", "mentor", "manager", "support"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type Role = "student" | "admin" | StaffRole;

export const ROLE_LABELS: Record<Role, string> = {
  student: "Member",
  admin: "Admin",
  coach: "Coach",
  mentor: "Mentor",
  manager: "Community manager",
  support: "Customer support",
};

export const isStaffRole = (value: unknown): value is StaffRole => STAFF_ROLES.includes(value as StaffRole);

type PortalUser = { _id: Types.ObjectId | string; role: string; isLeadCoach?: boolean | null; coachActive?: boolean | null };

/** Admins, and any staff account that hasn't been deactivated. */
export function canUsePortal(user: PortalUser | null | undefined) {
  if (!user) return false;
  if (user.role === "admin") return true;
  return isStaffRole(user.role) && user.coachActive !== false;
}

/** Where each role lands after signing in to the portal. */
export function portalHome(role: string) {
  if (role === "mentor") return "/coach/calls";
  if (role === "manager") return "/coach/my-communities";
  if (role === "support") return "/coach/support";
  return "/coach";
}

/** The signed-in portal user, optionally limited to some roles (admins always pass). */
export async function requirePortalUser(roles?: readonly StaffRole[]) {
  const user = await getCurrentUserDocument();
  if (!user) throw new Error("Unauthorized");
  if (!canUsePortal(user)) throw new Error("Forbidden");
  if (roles && user.role !== "admin" && !roles.includes(user.role as StaffRole)) throw new Error("Forbidden");
  return user;
}

/** Admins and the lead coach run every community; a manager runs the ones they moderate. */
export function managesCommunity(
  user: PortalUser,
  community: { moderatorIds?: unknown[] | null }
) {
  if (user.role === "admin" || (user.role === "coach" && user.isLeadCoach)) return true;
  if (user.role !== "manager" || user.coachActive === false) return false;
  return (community.moderatorIds ?? []).some((id) => String(id) === String(user._id));
}
