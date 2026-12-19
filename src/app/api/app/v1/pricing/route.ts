import { getRequestSession } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { getAppPlans, pricingCountry } from "../../../../../lib/app-users";
import { connectToDatabase } from "../../../../../lib/db";
import { ok } from "../../../../../lib/http";
import { User } from "../../../../../models/User";

export const dynamic = "force-dynamic";

/** Membership plans for this person, priced exactly as the website prices them. */
export async function GET(request: Request) {
  try {
    const session = await getRequestSession(request);
    let userCountry: string | null = null;
    if (session) {
      await connectToDatabase();
      userCountry = (await User.findById(session.userId).select("country").lean<{ country?: string }>())?.country ?? null;
    }
    const country = pricingCountry(request, userCountry);
    return ok({ country, plans: getAppPlans(country) });
  } catch (error) {
    return handleAppError(error);
  }
}
