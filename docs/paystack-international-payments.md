# Paystack International Payments

This app already initializes Paystack payments in `NGN` for Nigerian students and `USD` for international students. The selected country controls the currency and amount:

- Nigeria / `NG`: `NGN`
- Any other country / `DEFAULT`: `USD`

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

## Paystack Dashboard Setup

1. In Paystack, activate the business and complete any compliance/KYC checks required for international cards.
2. Confirm that USD/international payments are enabled on the Paystack account. If the option is not available, contact Paystack support from the dashboard.
3. Add the webhook URL in Paystack dashboard:
   `https://your-domain.com/api/paystack/webhook`
4. Save the callback URL as:
   `https://your-domain.com/dashboard`
5. Ensure your live secret key is configured in the app as `PAYSTACK_SECRET_KEY`.

## How Confirmation Works

1. A student clicks Pay Now.
2. The app initializes a Paystack transaction with the student's email, amount, currency, reference, callback URL, and metadata.
3. After Paystack redirects the student back to `/dashboard?payment_reference=<reference>`, the dashboard calls `/api/student/payments/paystack/verify`.
4. Paystack also sends `charge.success` to `/api/paystack/webhook`.
5. The webhook validates `x-paystack-signature`, checks the student, plan, currency, and amount, then activates access.

The webhook is the reliable server-side confirmation path. The dashboard callback is still useful because it gives the student immediate feedback after payment.
