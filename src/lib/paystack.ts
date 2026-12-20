/** Paystack's API. PAYSTACK_API_URL is only for pointing local tests at a stand-in server. */
const PAYSTACK_BASE_URL = process.env.PAYSTACK_API_URL || "https://api.paystack.co";

export function isPaystackEnabled() {
  const enabled =
    process.env.PAYSTACK_ENABLED ?? process.env.NEXT_PUBLIC_PAYSTACK_ENABLED;
  return enabled !== "false";
}

export function hasPaystackConfig() {
  return isPaystackEnabled() && Boolean(process.env.PAYSTACK_SECRET_KEY);
}

export async function initializePaystackPayment({
  email,
  amount,
  currency,
  reference,
  callbackUrl,
  metadata,
}: {
  email: string;
  amount: number;
  currency: "NGN" | "USD";
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Paystack is not configured.");
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      // Paystack takes the smallest unit: kobo, or cents for US dollars.
      amount: Math.round(amount * 100),
      currency,
      reference,
      callback_url: callbackUrl,
      metadata,
    }),
  });

  const result = await response.json();
  if (!response.ok || !result.status) {
    throw new Error(result.message ?? "Could not initialize Paystack payment.");
  }

  return result.data as {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

export async function verifyPaystackPayment(reference: string) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Paystack is not configured.");
  }

  const response = await fetch(
    `${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  const result = await response.json();
  if (!response.ok || !result.status) {
    throw new Error(result.message ?? "Could not verify Paystack payment.");
  }

  return result.data as {
    status: string;
    amount: number;
    requested_amount?: number;
    currency: string;
    reference?: string;
    paid_at?: string | null;
    metadata?: Record<string, string>;
    customer?: { email?: string };
  };
}

export type PaystackWebhookEvent = {
  event: string;
  data?: {
    status?: string;
    amount?: number;
    requested_amount?: number;
    currency?: string;
    reference?: string;
    paid_at?: string | null;
    metadata?: Record<string, string>;
    customer?: { email?: string };
  };
};

export type PaystackTransactionRecord = Awaited<ReturnType<typeof verifyPaystackPayment>>;

/**
 * Successful Paystack payments made with this email address, newest first.
 * Returns an empty list when Paystack has no customer with that email.
 */
export async function listPaystackSuccessfulPayments(email: string) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Paystack is not configured.");
  }
  const headers = { Authorization: `Bearer ${secretKey}` };

  const customerResponse = await fetch(
    `${PAYSTACK_BASE_URL}/customer/${encodeURIComponent(email)}`,
    { headers }
  );
  if (customerResponse.status === 404) return [];
  const customer = await customerResponse.json();
  if (!customerResponse.ok || !customer.status || !customer.data?.id) return [];

  const listResponse = await fetch(
    `${PAYSTACK_BASE_URL}/transaction?customer=${customer.data.id}&status=success&perPage=50`,
    { headers }
  );
  const list = await listResponse.json();
  if (!listResponse.ok || !list.status) {
    throw new Error(list.message ?? "Could not load Paystack payments.");
  }

  return (list.data ?? []) as PaystackTransactionRecord[];
}
