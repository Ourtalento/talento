import type { Types } from "mongoose";
import { getCircleAccess } from "./circle";
import { formatOfferMoney, getOffer } from "./offers";
import {
  formatMoney,
  getCountryFromHeaders,
  getPricingRegion,
  getProgramPriceForCountry,
  isUsdCountry,
} from "./programs";

type AppUserInput = {
  _id: Types.ObjectId | string;
  role: "student" | "admin" | "coach";
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  country?: string | null;
  state?: string | null;
  occupation?: string | null;
  about?: string | null;
  profileImageUrl?: string | null;
  emailVerified: boolean;
  coachActive?: boolean | null;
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
    emailVerified: user.emailVerified,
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
  currency: "NGN" | "USD" | "EUR";
  formatted: string;
  cycleMonths: number;
  /** One line on what it is, and what members get, from the website's copy. */
  tagline: string;
  includes: string[];
};

/**
 * The membership plans the app shows, priced like the website:
 * - Europe keeps its euro community plans.
 * - US-dollar countries pay the Growth Circle in dollars.
 * - Everyone else pays the Growth Circle in naira.
 */
export function getAppPlans(country: string): AppPlan[] {
  const circle = getOffer("growth_circle");

  if (getPricingRegion(country) === "EUR") {
    return (["monthly", "yearly"] as const).flatMap((code) => {
      const pricing = getProgramPriceForCountry(code, country);
      if (!pricing) return [];
      return [
        {
          code,
          name: code === "monthly" ? "Monthly membership" : "Yearly membership",
          amount: pricing.amount,
          currency: pricing.currency,
          formatted: formatMoney(pricing.amount, pricing.currency),
          cycleMonths: pricing.cycleMonths,
          tagline: circle.tagline,
          includes: circle.includes,
        },
      ];
    });
  }

  const currency = isUsdCountry(country) ? "USD" : "NGN";
  const amount = currency === "USD" ? circle.usdPrice : circle.price;
  return [
    {
      code: "growth_circle",
      name: circle.name,
      amount,
      currency,
      formatted: formatOfferMoney(amount, currency),
      cycleMonths: 1,
      tagline: circle.tagline,
      includes: circle.includes,
    },
  ];
}

/** Country for pricing: the person's own, else where the request came from, else Nigeria. */
export function pricingCountry(request: Request, userCountry?: string | null) {
  if (userCountry) return userCountry;
  const fromHeader = getCountryFromHeaders(request.headers);
  return fromHeader === "DEFAULT" ? "NG" : fromHeader;
}
