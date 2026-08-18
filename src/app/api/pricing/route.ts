import { ok } from "../../../lib/http";
import {
  PROGRAMS,
  getCountryFromHeaders,
  getProgramPriceForCountry,
  getPricingRegion,
} from "../../../lib/programs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const country = getCountryFromHeaders(request.headers);
  console.log("Determined country from headers:", country);

  return ok({
    country,
    pricingRegion: getPricingRegion(country),
    plans: PROGRAMS.map((program) => {
      const pricing = getProgramPriceForCountry(program.code, country);
      return {
        code: program.code,
        name: program.name,
        amount: pricing?.amount ?? 0,
        currency: pricing?.currency ?? "USD",
        formatted: pricing?.formatted ?? "",
        renewalAmount: pricing?.renewalAmount ?? null,
        renewalFormatted: pricing?.formattedRenewalAmount ?? null,
        cycleMonths: pricing?.cycleMonths ?? 1,
      };
    }),
  });
}
