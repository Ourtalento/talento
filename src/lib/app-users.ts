import type { Types } from "mongoose";
import { getCircleAccess } from "./circle";
import { currencyForCountry } from "./offer-currency";
import { CIRCLE_YEARLY, formatOfferMoney, getCirclePrice, getOffer } from "./offers";
import { PLANS, formatEuro, getCountryFromHeaders, isEuroCountry } from "./programs";
import { canUsePortal, ROLE_LABELS } from "./staff";

type AppUserInput = {
  _id: Types.ObjectId | string;
  role: "student" | "admin" | "coach" | "mentor" | "manager" | "support";
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  country?: string | null;
  state?: string | null;
  occupation?: string | null;
  about?: string | null;
  profileImageUrl?: string | null;
  username?: string | null;
  city?: string | null;
  communitySlug?: string | null;
  messagePrivacy?: string | null;
  appBiometricUnlock?: boolean | null;
  announcementPrefs?: { push?: boolean | null; email?: boolean | null } | null;
  reminderPrefs?: { morning?: boolean | null; evening?: boolean | null; streak?: boolean | null } | null;
  emailVerified: boolean;
  coachActive?: boolean | null;
  isLeadCoach?: boolean | null;
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
  createdAt?: Date | string | null;
};

/**
 * The signed-in person as the app sees them. Membership comes from the same
 * Growth Circle access rules the website uses, so web and app always agree.
 */
export async function toAppUser(user: AppUserInput) {
  const access = await getCircleAccess(user);

  return {
    id: user._id.toString(),
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone ?? "",
    country: user.country ?? "",
    state: user.state ?? "",
    occupation: user.occupation ?? "",
    about: user.about ?? "",
    profileImageUrl: user.profileImageUrl ?? "",
    username: user.username ?? "",
    city: user.city ?? "",
    /** The person's one home community, or null before they pick one. */
    communityId: user.communitySlug ?? null,
    messagePrivacy: (user.messagePrivacy ?? "community") as "everyone" | "community" | "nobody",
    biometricUnlock: user.appBiometricUnlock === true,
    /** Announcements from the team: push to the phone, and by email. */
    announcements: {
      push: user.announcementPrefs?.push !== false,
      email: user.announcementPrefs?.email !== false,
    },
    /** Daily task pushes: morning plan, evening nudge, slipping check-ins. */
    reminders: {
      morning: user.reminderPrefs?.morning !== false,
      evening: user.reminderPrefs?.evening !== false,
      streak: user.reminderPrefs?.streak !== false,
    },
    emailVerified: user.emailVerified,
    /** Coaches, mentors, community managers and admins see their dashboard in the app. */
    staff: canUsePortal(user) ? { role: user.role, label: user.isLeadCoach ? "Lead coach" : ROLE_LABELS[user.role] } : null,
    memberSince: user.createdAt ?? null,
    membership: {
      status: access.hasAccess ? ("active" as const) : access.accessEndsAt ? ("expired" as const) : ("none" as const),
      /** Why they have access: member, team, programme (Brand Build) or community (older plans). */
      kind: access.kind,
      accessEndsAt: access.accessEndsAt,
    },
  };
}

export type AppUser = Awaited<ReturnType<typeof toAppUser>>;

export type AppPlan = {
  code: string;
  name: string;
  amount: number;
  /** EUR for Spain and the euro area: shown in euros, charged in naira at the day's rate. */
  currency: "NGN" | "USD" | "EUR";
  formatted: string;
  cycleMonths: number;
  /** "monthly" or "yearly": send it back as `cycle` when paying. */
  cycle: "monthly" | "yearly";
  /** Price before the discount (same as `amount` when there is none). */
  listAmount: number;
  listFormatted: string;
  discountPercent: number;
  /** One line on what it is, and what members get, from the website's copy. */
  tagline: string;
  includes: string[];
};

/**
 * The membership plan the app shows: the Growth Circle, priced exactly as the
 * website charges it: euros for Spain and the euro area, US dollars for dollar
 * countries, otherwise naira.
 */
export function getAppPlans(country: string): AppPlan[] {
  const circle = getOffer("growth_circle");
  if (isEuroCountry(country)) {
    const monthly = PLANS.EUR.monthly.initialAmount;
    return (["monthly", "yearly"] as const).map((cycle) => {
      const amount = PLANS.EUR[cycle].initialAmount;
      const months = cycle === "yearly" ? 12 : 1;
      const listAmount = Math.round(monthly * months * 100) / 100;
      return {
        code: cycle === "yearly" ? "growth_circle_yearly" : "growth_circle",
        name: circle.name,
        amount,
        currency: "EUR" as const,
        formatted: formatEuro(amount),
        cycleMonths: months,
        cycle,
        listAmount,
        listFormatted: formatEuro(listAmount),
        discountPercent: cycle === "yearly" ? Math.round((1 - amount / listAmount) * 100) : 0,
        tagline: circle.tagline,
        includes: circle.includes,
      };
    });
  }
  const currency = currencyForCountry(country);
  return (["monthly", "yearly"] as const).map((cycle) => {
    const { months, price, listPrice } = getCirclePrice(cycle, currency);
    return {
      code: cycle === "yearly" ? "growth_circle_yearly" : "growth_circle",
      name: circle.name,
      amount: price,
      currency,
      formatted: formatOfferMoney(price, currency),
      cycleMonths: months,
      cycle,
      listAmount: listPrice,
      listFormatted: formatOfferMoney(listPrice, currency),
      discountPercent: cycle === "yearly" ? CIRCLE_YEARLY.discountPercent : 0,
      tagline: circle.tagline,
      includes: circle.includes,
    };
  });
}

/** Country for pricing: the person's own, else where the request came from, else Nigeria. */
export function pricingCountry(request: Request, userCountry?: string | null) {
  if (userCountry) return userCountry;
  const fromHeader = getCountryFromHeaders(request.headers);
  return fromHeader === "DEFAULT" ? "NG" : fromHeader;
}
