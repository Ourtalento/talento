import { ok } from "../../../lib/http";
import {
  getAvailablePrograms,
  getCountryFromHeaders,
  getProgramPriceForCountry,
  getPricingRegion,
} from "../../../lib/programs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const country = getCountryFromHeaders(request.headers);

  return ok({
    country,
    pricingRegion: getPricingRegion(country),
    plans: getAvailablePrograms(country).map((program) => {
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
