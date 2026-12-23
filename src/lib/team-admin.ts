import { Types } from "mongoose";
import { audit } from "./audit";
import { isLeadOrAdmin } from "./coaching";
import { createAccountSetupUrl } from "./guest-checkout";
import { sendStaffInviteEmail } from "./mailer";
import { hashPassword } from "./password";
import { TeamActionError } from "./showing-up-admin";
import { isStaffRole, ROLE_LABELS, type StaffRole } from "./staff";
import { Community } from "../models/Community";
import { MentorProfile } from "../models/MentorProfile";
import { User } from "../models/User";

type Actor = { _id: Types.ObjectId | string; role: string; isLeadCoach?: boolean | null; email?: string };

export function requireTeamAdmin(actor: Actor) {
  if (!isLeadOrAdmin(actor)) throw new TeamActionError("Only admins and the lead coach can manage the team.", 403);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const slugList = (value: unknown) =>
  [...new Set((Array.isArray(value) ? value : String(value ?? "").split(/[\s,]+/)).map((s) => String(s).trim().toLowerCase()).filter(Boolean))];

/** Everyone who can open the portal, with the communities each manager runs. */
export async function getTeamDirectory() {
  const people = await User.find(
    { role: { $in: ["admin", "coach", "mentor", "manager", "support"] }, deletedAt: null },
    { firstName: 1, lastName: 1, email: 1, role: 1, isLeadCoach: 1, coachActive: 1, needsPasswordSetup: 1 }
  )
    .sort({ role: 1, isLeadCoach: -1, firstName: 1 })
    .lean<{ _id: Types.ObjectId; firstName: string; lastName: string; email: string; role: string; isLeadCoach?: boolean; coachActive?: boolean; needsPasswordSetup?: boolean }[]>();
  const communities = await Community.find({ moderatorIds: { $in: people.map((p) => p._id) } }, { slug: 1, name: 1, moderatorIds: 1 }).lean<
    { slug: string; name: string; moderatorIds: Types.ObjectId[] }[]
  >();
  return people.map((p) => ({
    id: String(p._id),
    name: `${p.firstName} ${p.lastName}`.trim(),
    email: p.email,
    role: p.role,
    roleLabel: p.isLeadCoach ? "Lead coach" : ROLE_LABELS[p.role as StaffRole] ?? p.role,
    isLeadCoach: Boolean(p.isLeadCoach),
    active: p.coachActive !== false,
    invitePending: Boolean(p.needsPasswordSetup),
    communities: communities.filter((c) => c.moderatorIds.some((id) => String(id) === String(p._id))).map((c) => ({ slug: c.slug, name: c.name })),
  }));
}
export type TeamMember = Awaited<ReturnType<typeof getTeamDirectory>>[number];

/** Makes this person the manager of exactly these communities (and no others). */
async function setManagedCommunities(userId: Types.ObjectId, slugs: string[]) {
  const found = await Community.find({ slug: { $in: slugs } }, { slug: 1 }).lean<{ slug: string }[]>();
  const missing = slugs.filter((s) => !found.some((c) => c.slug === s));
  if (missing.length) throw new TeamActionError(`No community called ${missing.join(", ")}.`);
  await Community.updateMany({ slug: { $nin: slugs }, moderatorIds: userId }, { $pull: { moderatorIds: userId } });
  if (slugs.length) await Community.updateMany({ slug: { $in: slugs } }, { $addToSet: { moderatorIds: userId } });
}

async function invite(user: { _id: Types.ObjectId; email: string; firstName: string; role: string }) {
  const setupUrl = await createAccountSetupUrl(user._id);
  await sendStaffInviteEmail({ email: user.email, firstName: user.firstName, roleLabel: ROLE_LABELS[user.role as StaffRole], setupUrl });
}

/**
 * Adds a coach, mentor or community manager. They get an email to choose a
 * password, unless a temporary password is given (shared privately instead).
 */
export async function addTeamMember(actor: Actor, input: Record<string, unknown>) {
  requireTeamAdmin(actor);
  const role = String(input.role ?? "coach");
  if (!isStaffRole(role)) throw new TeamActionError("Pick coach, mentor, community manager or customer support.");
  const firstName = String(input.firstName ?? "").trim().slice(0, 60);
  const lastName = String(input.lastName ?? "").trim().slice(0, 60);
  const email = String(input.email ?? "").trim().toLowerCase();
  const password = String(input.password ?? "");
  if (!firstName || !lastName || !email) throw new TeamActionError("Fill in the name and email.");
  if (!EMAIL.test(email)) throw new TeamActionError("Enter a valid email.");
  if (password && password.length < 10) throw new TeamActionError("Use a temporary password of at least 10 characters, or leave it empty to email an invite.");
  const communities = role === "manager" ? slugList(input.communities) : [];
  if (role === "manager" && !communities.length) throw new TeamActionError("Pick at least one community for the manager.");
  if (await User.exists({ email })) throw new TeamActionError("Someone already uses that email.", 409);

  const user = await User.create({
    role,
    firstName,
    lastName,
    email,
    passwordHash: password ? await hashPassword(password) : await hashPassword(crypto.randomUUID()),
    needsPasswordSetup: !password,
    emailVerified: true,
    coachActive: true,
    isLeadCoach: false,
    onboardingStatus: "not_required",
  });
  try {
    if (role === "manager") await setManagedCommunities(user._id, communities);
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }
  // Mentors start with an unpublished profile; an admin adds call types and publishes it.
  if (role === "mentor") await MentorProfile.updateOne({ userId: user._id }, { $setOnInsert: { userId: user._id } }, { upsert: true });
  if (!password) await invite(user);

  await audit({
    actor,
    action: `team.add_${role}`,
    category: "security",
    severity: "warning",
    summary: `Added ${email} as ${ROLE_LABELS[role].toLowerCase()}${communities.length ? ` for ${communities.join(", ")}` : ""}`,
    target: { type: "user", id: user._id },
  });
  return getTeamDirectory();
}

/** Turns someone on or off, changes a manager's communities, or sends a fresh invite. */
export async function updateTeamMember(actor: Actor, id: string, input: Record<string, unknown>) {
  requireTeamAdmin(actor);
  if (!Types.ObjectId.isValid(id)) throw new TeamActionError("Team member not found.", 404);
  const member = await User.findOne({ _id: id, role: { $in: ["coach", "mentor", "manager", "support"] } });
  if (!member) throw new TeamActionError("Team member not found.", 404);
  const changed: string[] = [];

  if (typeof input.active === "boolean") {
    if (member.isLeadCoach) throw new TeamActionError("The lead coach can't be deactivated.", 409);
    member.coachActive = input.active;
    changed.push(input.active ? "reactivated" : "deactivated");
  }
  if (input.communities !== undefined) {
    if (member.role !== "manager") throw new TeamActionError("Only community managers have communities.");
    const slugs = slugList(input.communities);
    if (!slugs.length) throw new TeamActionError("A manager needs at least one community.");
    await setManagedCommunities(member._id, slugs);
    changed.push(`communities: ${slugs.join(", ")}`);
  }
  await member.save();
  if (input.resendInvite === true) {
    if (!member.needsPasswordSetup) throw new TeamActionError("They already chose a password.");
    await invite(member);
    changed.push("invite sent again");
  }

  await audit({
    actor,
    action: "team.update_member",
    category: "security",
    summary: `Updated ${member.email}: ${changed.join("; ") || "no change"}`,
    target: { type: "user", id: member._id },
  });
  return getTeamDirectory();
}
