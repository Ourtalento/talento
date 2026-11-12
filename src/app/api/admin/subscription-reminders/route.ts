import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { sendSubscriptionReminderEmail } from "../../../../lib/mailer";
import { formatMoney, getEffectivePricingCountry, getProgramPriceForCountry } from "../../../../lib/programs";
import { requireAdminUser } from "../../../../lib/server-auth";
import { User } from "../../../../models/User";

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function reminderCadence(expiresAt: Date) {
  const days = Math.round(
    (startOfDay(expiresAt).getTime() - startOfDay(new Date()).getTime()) / DAY_MS
  );

  if (days === 7) return "7_days" as const;
  if (days === 3) return "3_days" as const;
  if (days === 0) return "expires_today" as const;
  return null;
}

export async function POST() {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const users = await User.find({
      role: "student",
      paymentStatus: true,
      accessStatus: "active",
      accessEndDate: { $ne: null },
    });

    let sent = 0;
    const failures: string[] = [];

    for (const user of users) {
      const expiresAt = user.accessEndDate
        ? new Date(user.accessEndDate)
        : null;
      if (!expiresAt) continue;

      const cadence = reminderCadence(expiresAt);
      if (!cadence || user.subscriptionReminderSent?.includes(cadence)) continue;

      try {
        const pricing = getProgramPriceForCountry(
          user.selectedPlanType ?? user.program,
          getEffectivePricingCountry(user),
          "renewal"
        );
        await sendSubscriptionReminderEmail({
          email: user.email,
          firstName: user.firstName,
          expiresAt,
          amount: pricing?.formattedRenewalAmount ?? formatMoney(user.selectedRenewalAmount || user.monthlySubscriptionAmount || 0, user.selectedCurrency ?? "USD"),
          cadence,
        });
        user.subscriptionReminderSent = [
          ...(user.subscriptionReminderSent ?? []),
          cadence,
        ];
        await user.save();
        sent += 1;
      } catch (error) {
        console.error(`Failed to send subscription reminder to ${user.email}`, error);
        failures.push(user.email);
      }
    }

    return ok({ checked: users.length, sent, failed: failures.length, failures });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
