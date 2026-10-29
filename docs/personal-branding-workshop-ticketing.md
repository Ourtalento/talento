# The Personal Branding Workshop ticketing flow

## Overview

This implementation adds a standalone ticket purchase flow for **The Personal Branding Workshop**:

1. Homepage / Events listing → workshop details
2. Workshop details → registration
3. Registration → Paystack checkout
4. Paystack webhook and browser verification → paid ticket
5. Paid ticket → QR code + confirmation email
6. Admin dashboard → registrant list (paid, pending and failed) and search

The workshop price is fixed server-side at **₦13,000**. Client-provided amounts are never trusted.

## Routes

### Public pages

- `/events`
- `/events/personal-branding-workshop`
- `/events/personal-branding-workshop/register`
- `/events/personal-branding-workshop/success?reference=...`

### Public APIs

- `POST /api/events/personal-branding-workshop/register`
  - Validates name, email and phone on the server.
  - Creates a pending `event_tickets` record.
  - Initializes Paystack using the site's existing Paystack helper.
- `POST /api/events/personal-branding-workshop/verify`
  - Manual/browser verification fallback.
  - Re-verifies the amount, currency, event metadata, ticket ID and customer email against Paystack.
  - Returns `202` while Paystack is delayed instead of falsely marking a ticket failed.
- `POST /api/paystack/webhook`
  - Existing Paystack webhook route.
  - Signature verification remains unchanged.
  - A new event branch handles `personal-branding-workshop` payments.
  - The paid state is persisted before the webhook returns; QR/email delivery is scheduled with Next.js `after()` so SMTP latency cannot delay Paystack acknowledgement.

### Admin

- `/silencekeepsitgoingtalentoprecious/dashboard/event-tickets`
- `GET /api/admin/event-tickets?event=...&status=...&search=...`
  - Requires an authenticated admin.
  - Returns every registrant by default; `status` (`paid`, `pending`, `failed`) narrows the list.
  - Includes per-status `counts` for the current event filter and search.
  - Event name filter supports future events.
  - Search covers attendee name, email, phone, ticket ID and event name.

## MongoDB collection

Model: `src/models/EventTicket.ts`

Collection: `event_tickets`

Important fields:

- `eventSlug`
- `eventName`
- `eventDate`
- `userName`
- `email`
- `phoneNumber`
- `ticketId` (unique)
- `amountDue`
- `amountPaid`
- `currency`
- `paymentReference` (unique)
- `paymentStatus` (`pending`, `paid`, `failed`)
- `paymentTimestamp`
- `qrCodeData`
- Paystack initialization identifiers
- email delivery/retry state

Indexes support the admin's primary paid-attendee query:

```js
{ eventSlug: 1, paymentStatus: 1, paymentTimestamp: -1 }
{ eventName: 1, paymentStatus: 1, paymentTimestamp: -1 }
```

Example MongoDB query for paid workshop attendees:

```js
db.event_tickets
  .find({
    eventSlug: "personal-branding-workshop",
    paymentStatus: "paid",
  })
  .sort({ paymentTimestamp: -1 });
```

## Payment verification and idempotency

A payment can be confirmed by either the Paystack webhook or the success page's manual verification request. Both paths call the same finalization helper.

Critical rules:

- The webhook signature is verified before payload processing.
- Amount must equal `13000 * 100` kobo.
- Currency must be `NGN`.
- Paystack metadata must contain the workshop event slug.
- The Paystack customer email must match the pending registration.
- If metadata includes a ticket ID, it must match the registration.
- Paid status is persisted before email delivery is attempted.
- Webhook email delivery runs after the HTTP response via Next.js `after()`.
- Email delivery is atomically claimed, preventing webhook/manual verification races from sending duplicate emails.
- A stuck `sending` email claim can be retried after five minutes.
- A Paystack verification timeout keeps the ticket pending and allows automatic/manual retry.

## QR tickets

`qrCodeData` is generated only after payment is marked paid. It contains:

- version
- ticket ID
- event slug
- event name

Attendee PII is deliberately not encoded into the QR payload. The unique ticket ID is the lookup key that identifies the attendee in MongoDB.

The server generates the QR matrix and high-contrast PNG entirely inside the Next.js application. The renderer uses QR error-correction level Q, a four-module quiet zone, and PNG output generated with Node's built-in compression primitives. There is no external QR API or runtime network dependency. The email embeds the PNG using a CID with `contentDisposition: inline`, so it renders inside the email body rather than as a downloadable attachment. The paid success page also displays the generated PNG.

The renderer was independently decode-tested against the exact workshop payload shape before integration. QR rendering failure never changes a valid paid state; email delivery remains retryable.

## Email

The event ticket mailer follows the site's existing growth-email channel conventions: it reads the same `SMTP_GROWTH_*` / `SMTP_*` variables, uses the same Ourtalento visual structure and footer treatment, and uses Nodemailer so the QR image can be embedded as inline MIME content. The existing generic growth-mail helper only accepts text content and therefore cannot carry the CID image required by this ticket email.

The email includes:

- `Thank you! You've successfully paid for The Personal Branding Workshop.`
- ticket ID
- name
- email
- phone number
- amount paid
- event name
- event date
- inline QR image

## Environment

No new Paystack, SMTP or QR-service variables are introduced. The implementation uses the existing:

- `PAYSTACK_SECRET_KEY`
- existing Paystack enable/disable variables
- SMTP / SMTP growth-channel variables already used by the project

Paystack's dashboard webhook URL must continue to point to:

`https://<production-domain>/api/paystack/webhook`

## Recommended production checks

Before opening ticket sales:

1. Confirm the exact October 2026 event day/time/venue once finalized. The current source document specifies only October 2026 and Asaba.
2. Run one Paystack test-mode purchase end to end.
3. Confirm the webhook receives `charge.success` and returns HTTP 200.
4. Confirm the ticket record becomes `paid` with `amountPaid: 13000`.
5. Scan the emailed QR using at least two phone camera apps.
6. Confirm the admin page can locate the registration by event name, ticket ID and email.
7. Test a delayed verification response and a temporary SMTP failure to confirm retries do not duplicate tickets or emails.
