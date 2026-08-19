# Paystack International Payments

This app displays regional prices and charges Paystack in NGN for all students.

## Regional Pricing

Country detection controls the displayed currency and amount:

- Nigeria / `NG`: `NGN` (₦7,000 monthly, ₦30,000 founders)
- Euro-using countries: `EUR` (€15 monthly, €35 founders)
- United States and other USD countries / `DEFAULT`: `USD` ($18 monthly, $40 founders)

At checkout, international prices are converted to NGN on the backend using the current live exchange rate. Paystack always receives the calculated NGN amount in kobo. Paystack processing fees are absorbed by the website owner and are never added to the customer amount.

## App URLs

Use your deployed domain in place of `https://your-domain.com`.

- Webhook URL: `https://your-domain.com/api/paystack/webhook`
- Callback URL: `https://your-domain.com/dashboard?payment_reference=<reference>`

The callback URL is generated automatically by the app when a student starts payment from the dashboard. In code, it is built from the current request origin:

```ts
`${origin}/dashboard?payment_reference=${reference}`
```

## Required Environment Variables

Set these on the server where the Next.js app runs:

```env
PAYSTACK_ENABLED=true
NEXT_PUBLIC_PAYSTACK_ENABLED=true
PAYSTACK_SECRET_KEY=sk_live_xxxxxxxxxxxxx
```

Use Paystack test keys while testing, then replace them with live keys before production.

## Optional Emergency Exchange-Rate Fallbacks

If the live exchange-rate provider and recent cache are both unavailable, checkout is blocked unless emergency fallback rates are configured:

```env
EXCHANGE_RATE_EMERGENCY_USD_NGN=1600
EXCHANGE_RATE_EMERGENCY_EUR_NGN=1750
```

These values should only be used as a last resort and updated manually when needed.

## Paystack Dashboard Setup

1. In Paystack, activate the business and complete any compliance/KYC checks required for international cards.
2. Confirm that international card payments are enabled on the Paystack account. If the option is not available, contact Paystack support from the dashboard.
3. Add the webhook URL in Paystack dashboard:
   `https://your-domain.com/api/paystack/webhook`
4. Save the callback URL as:
   `https://your-domain.com/dashboard`
5. Ensure your live secret key is configured in the app as `PAYSTACK_SECRET_KEY`.

## How Confirmation Works

1. A student clicks Pay Now.
2. The backend resolves the student's plan and country, fetches the live exchange rate when needed, and initializes a Paystack transaction in NGN with the calculated amount.
3. After Paystack redirects the student back to `/dashboard?payment_reference=<reference>`, the dashboard calls `/api/student/payments/paystack/verify`.
4. Paystack also sends `charge.success` to `/api/paystack/webhook`.
5. The webhook validates `x-paystack-signature`, checks the student, plan, currency, and amount against the transaction metadata, then activates access.

The webhook is the reliable server-side confirmation path. The dashboard callback is still useful because it gives the student immediate feedback after payment.

## Security Notes

- The frontend never sends payment amounts to the backend.
- The backend derives the charge amount from the student's selected plan and country.
- International conversions use the same exchange rate for display metadata and the Paystack charge for that transaction.
- Verification uses the amount stored in Paystack transaction metadata, not a freshly fetched exchange rate.
