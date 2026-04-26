const PAYSTACK_BASE_URL = "https://api.paystack.co";

export function hasPaystackConfig() {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

export async function initializePaystackPayment({
  email,
  amount,
  reference,
  callbackUrl,
  metadata,
}: {
  email: string;
  amount: number;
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
      amount: amount * 100,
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
    metadata?: Record<string, string>;
    customer?: { email?: string };
  };
}
