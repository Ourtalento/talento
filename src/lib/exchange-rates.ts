import type { CurrencyCode } from "./programs";

export type ExchangeRateSource = "live" | "cached" | "emergency";

export type ExchangeRateResult = {
  rate: number;
  source: ExchangeRateSource;
  fetchedAt: Date;
};

export class ExchangeRateUnavailableError extends Error {
  constructor(message = "Exchange rates are temporarily unavailable.") {
    super(message);
    this.name = "ExchangeRateUnavailableError";
  }
}

type RateCacheEntry = {
  rate: number;
  fetchedAt: number;
};

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_STALE_MS = 24 * 60 * 60 * 1000;
const rateCache = new Map<CurrencyCode, RateCacheEntry>();

function getEmergencyRate(currency: Exclude<CurrencyCode, "NGN">) {
  const envKey =
    currency === "USD"
      ? process.env.EXCHANGE_RATE_EMERGENCY_USD_NGN
      : process.env.EXCHANGE_RATE_EMERGENCY_EUR_NGN;
  const parsed = Number(envKey);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function fetchLiveRateToNgn(currency: Exclude<CurrencyCode, "NGN">) {
  const response = await fetch(`https://open.er-api.com/v6/latest/${currency}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new ExchangeRateUnavailableError(
      `Exchange rate provider returned ${response.status}.`
    );
  }

  const payload = (await response.json()) as {
    result?: string;
    rates?: Record<string, number>;
  };

  if (payload.result !== "success") {
    throw new ExchangeRateUnavailableError("Exchange rate provider returned an error.");
  }

  const rate = payload.rates?.NGN;

  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    throw new ExchangeRateUnavailableError(
      "Exchange rate provider did not return a valid NGN rate."
    );
  }

  return rate;
}

export async function getExchangeRateToNgn(
  currency: Exclude<CurrencyCode, "NGN">
): Promise<ExchangeRateResult> {
  const cached = rateCache.get(currency);
  const now = Date.now();

  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return {
      rate: cached.rate,
      source: "cached",
      fetchedAt: new Date(cached.fetchedAt),
    };
  }

  try {
    const rate = await fetchLiveRateToNgn(currency);
    rateCache.set(currency, { rate, fetchedAt: now });
    return { rate, source: "live", fetchedAt: new Date(now) };
  } catch (error) {
    if (cached && now - cached.fetchedAt < MAX_STALE_MS) {
      return {
        rate: cached.rate,
        source: "cached",
        fetchedAt: new Date(cached.fetchedAt),
      };
    }

    const emergencyRate = getEmergencyRate(currency);
    if (emergencyRate) {
      return { rate: emergencyRate, source: "emergency", fetchedAt: new Date(now) };
    }

    if (error instanceof ExchangeRateUnavailableError) {
      throw error;
    }

    throw new ExchangeRateUnavailableError();
  }
}

export function roundNairaAmount(amount: number) {
  return Math.round(amount);
}

export async function convertInternationalPriceToNgn(
  amount: number,
  currency: Exclude<CurrencyCode, "NGN">
) {
  const exchange = await getExchangeRateToNgn(currency);
  const chargeAmount = roundNairaAmount(amount * exchange.rate);

  if (chargeAmount <= 0) {
    throw new ExchangeRateUnavailableError("Converted Naira amount is invalid.");
  }

  return {
    chargeAmount,
    exchangeRate: exchange.rate,
    exchangeRateSource: exchange.source,
    exchangeRateFetchedAt: exchange.fetchedAt.toISOString(),
  };
}
