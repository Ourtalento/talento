import { cookies, headers } from "next/headers";
import { USD_COOKIE, type OfferCurrency } from "./offers";
import { isUsdCountry } from "./programs";

export { USD_COOKIE };

export function currencyForCountry(country: string | null | undefined): OfferCurrency {
  return isUsdCountry(country) ? "USD" : "NGN";
}

/**
 * The currency a buyer pays in, from Vercel's country header. Local
 * development has no header, so there the `ot_usd` cookie stands in for it.
 */
export function getBuyerCurrency(headers: Headers, usdCookie?: string | null): OfferCurrency {
  const country = headers.get("x-vercel-ip-country");
  if (country) return currencyForCountry(country);
  if (process.env.NODE_ENV !== "production" && usdCookie === "1") return "USD";
  return "NGN";
}

export function getBuyerCurrencyFromRequest(request: Request): OfferCurrency {
  const cookie = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${USD_COOKIE}=`));
  return getBuyerCurrency(request.headers, cookie ? cookie.slice(USD_COOKIE.length + 1) : null);
}

/** The buyer's currency inside a server component (checkout pages). */
export async function getBuyerCurrencyForPage(): Promise<OfferCurrency> {
  const [headerList, cookieStore] = await Promise.all([headers(), cookies()]);
  return getBuyerCurrency(headerList, cookieStore.get(USD_COOKIE)?.value);
}
