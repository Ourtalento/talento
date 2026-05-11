import { PROGRAM_MAP } from "./programs";
import {
  hasCompletedRequiredOnboarding,
  requiresCoreOnboarding,
} from "./programs";
import type { SessionPayload } from "./session";

type SafeUserInput = {
  _id: string;
  role: "student" | "admin";
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  country?: string;
  state?: string;
  program?: keyof typeof PROGRAM_MAP;
  occupation?: string;
  referral?: string;
  about?: string;
  emailVerified: boolean;
  paymentStatus?: boolean;
  onboardingStatus?: string;
  profileImageUrl?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export function toSessionUser(user: SafeUserInput): SessionPayload {
  return {
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
    emailVerified: user.emailVerified,
    firstName: user.firstName,
    lastName: user.lastName,
    profileImageUrl: user.profileImageUrl ?? "",
  };
}

export function sanitizeUser(user: SafeUserInput) {
  const program = user.program ? PROGRAM_MAP[user.program] : null;

  return {
    id: user._id.toString(),
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone ?? "",
    country: user.country ?? "",
    state: user.state ?? "",
    program: program
      ? {
          code: program.code,
          name: program.name,
          label: program.label,
          price: program.price,
        }
      : null,
    occupation: user.occupation ?? "",
    referral: user.referral ?? "",
    about: user.about ?? "",
    emailVerified: user.emailVerified,
    paymentStatus: user.paymentStatus ?? false,
    onboardingStatus: user.onboardingStatus ?? "not_required",
    requiresCoreOnboarding: requiresCoreOnboarding(user),
    hasDashboardAccess: hasCompletedRequiredOnboarding(user),
    profileImageUrl: user.profileImageUrl ?? "",
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  };
}
