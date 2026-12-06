import crypto from "node:crypto";
import { getOffer, NAIRA, type OfferCode } from "./offers";
import { hashToken } from "./otp";
import { hashPassword } from "./password";
import { getSiteUrl } from "./subscriptions";
import { User } from "../models/User";

const DAY_MS = 24 * 60 * 60 * 1000;
export const ACCOUNT_SETUP_LINK_DAYS = 30;

/** WhatsApp number (international format, digits only) that takes manual payments. */
export function getManualPaymentNumber() {
  return (process.env.NEXT_PUBLIC_MANUAL_PAYMENT_WHATSAPP || "2349049618956").replace(/[^\d]/g, "");
}

export function buildManualPaymentWhatsappUrl({
  offer,
  plan,
  amount,
  name,
  email,
  phone,
  reference,
}: {
  offer: OfferCode;
  plan: "full" | "instalments";
  amount: number;
  name: string;
  email: string;
  phone: string;
  reference: string;
}) {
  const what =
    offer === "brand_build"
      ? plan === "instalments"
        ? `Brand Build Coaching (first instalment of ${NAIRA.format(amount)})`
        : `Brand Build Coaching (${NAIRA.format(amount)}, paid in full)`
      : `${getOffer(offer).name} (${NAIRA.format(amount)})`;
  const message = [
    `Hello Ourtalento, I'd like to pay manually for ${what}.`,
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    phone ? `WhatsApp: ${phone}` : "",
    `Reference: ${reference}`,
    "",
    "Please send me the account details.",
  ]
    .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
    .join("\n");
  return `https://wa.me/${getManualPaymentNumber()}?text=${encodeURIComponent(message)}`;
}

export function getTeamNotificationEmail() {
  return process.env.TEAM_NOTIFICATIONS_EMAIL || "contact@ourtalento.com";
}

export type GuestDetails = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export function parseGuestDetails(body: Record<string, unknown>):
  | { ok: true; details: GuestDetails }
  | { ok: false; message: string } {
  const firstName = String(body.firstName ?? "").trim().slice(0, 80);
  const lastName = String(body.lastName ?? "").trim().slice(0, 80);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
  const phone = String(body.phone ?? "").trim().slice(0, 40);

  if (!firstName || !lastName) return { ok: false, message: "Enter your first and last name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  if (phone.replace(/[^\d]/g, "").length < 7) return { ok: false, message: "Enter your WhatsApp number." };
  return { ok: true, details: { firstName, lastName, email, phone } };
}

/**
 * The account a guest checkout pays into. New emails get an account with no
 * usable password yet; they set one from the link we email after payment.
 * Emails that already have a full account must log in instead.
 */
export async function findOrCreateGuestBuyer(details: GuestDetails, offer: OfferCode, plan: "full" | "instalments") {
  const existing = await User.findOne({ email: details.email });

  if (existing) {
    if (existing.role !== "student") {
      return { ok: false as const, status: 409, code: "team_account", message: "This email belongs to a team account. Use a different email." };
    }
    if (!existing.needsPasswordSetup) {
      return {
        ok: false as const,
        status: 409,
        code: "account_exists",
        message: "You already have an Ourtalento account. Log in to continue.",
      };
    }
    // A returning guest who hasn't set a password yet: keep their account.
    if (details.phone && !existing.phone) existing.phone = details.phone;
    existing.pendingOffer = { offer, plan };
    await existing.save();
    return { ok: true as const, user: existing, created: false };
  }

  const user = await User.create({
    role: "student",
    firstName: details.firstName,
    lastName: details.lastName,
    email: details.email,
    phone: details.phone,
    // Unusable until they set their own password from the emailed link.
    passwordHash: await hashPassword(crypto.randomBytes(32).toString("hex")),
    needsPasswordSetup: true,
    emailVerified: false,
    track: "consulting",
    selectedPlanType: null,
    pendingOffer: { offer, plan },
  });
  return { ok: true as const, user, created: true };
}

/** A fresh single-use link that lets a guest choose their password. */
export async function createAccountSetupUrl(userId: unknown) {
  const token = crypto.randomBytes(32).toString("base64url");
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        accountSetupToken: {
          codeHash: hashToken(token),
          expiresAt: new Date(Date.now() + ACCOUNT_SETUP_LINK_DAYS * DAY_MS),
        },
      },
    }
  );
  return `${getSiteUrl()}/setup-account?token=${encodeURIComponent(token)}`;
}

export async function findUserBySetupToken(token: string) {
  if (!token) return null;
  const user = await User.findOne({ "accountSetupToken.codeHash": hashToken(token) });
  if (!user || !user.accountSetupToken?.expiresAt) return null;
  if (new Date(user.accountSetupToken.expiresAt).getTime() < Date.now()) return null;
  return user;
}

export function createGuestToken() {
  const token = crypto.randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}
