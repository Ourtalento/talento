# Consulting launch checklist

Ourtalento now sells three offers in Nigeria: the Brand Audit (₦24,700 / $12, one
90-minute session), Brand Build (three months, ₦463,000 / $355, or 3 × ₦155,000 / $120
monthly) and the
Growth Circle (₦4,800 / $3 a month, live on the web now and coming to the Ourtalento
app). Prices live in `src/lib/offers.ts`.

Visitors from countries that use the US dollar (by Vercel's country header) also
see the dollar price under each naira price, and pay in US dollars on Paystack.
USD payments must be switched on for the Paystack account. Manual payment by
WhatsApp transfer is naira only. An audit credit is paid back in the currency the
audit was paid in.

The Growth Circle is the only Nigerian community plan. Older Nigerian plans
(₦3,400 monthly, ₦30,000, ₦40,000 yearly) are retired: anyone still on one
renews at ₦5,000/month. Europe keeps its euro community plans.

Visitors from Europe (euro countries plus the UK, Switzerland, the Nordics and
central Europe, detected by Vercel's `x-vercel-ip-country`) see `/europe`, the
community page, instead of the consulting homepage; the offer pages send them
there too. `/?region=ng` or `/?region=eu` overrides this for 30 days. The
Bunny static mirror has no middleware, so this only happens on Vercel.

## 1. Environment variables

| Variable | Purpose |
| --- | --- |
| `PAYSTACK_SECRET_KEY`, `PAYSTACK_ENABLED=true` | Checkout for the Audit and Brand Build |
| `CAL_AUDIT_URL` | cal.com event link for audit sessions |
| `CAL_BRAND_BUILD_URL` | cal.com event link for Brand Build sessions |
| `NEXT_PUBLIC_CAL_URL` | Fallback booking link |
| `CAL_WEBHOOK_SECRET` | Secret for the cal.com webhook |
| `CRON_SECRET` | Authorises the daily cron jobs |
| `CLOUDINARY_*` | File uploads to the Brand Vault (links and text work without it) |
| `SMTP_*`, `MAIL_FROM` | Payment, reminder and coaching emails |
| `NEXT_PUBLIC_SITE_URL` | Links in emails |
| `NEXT_PUBLIC_MANUAL_PAYMENT_WHATSAPP` | WhatsApp number for "Pay manually" (default 2349049618956) |
| `TEAM_NOTIFICATIONS_EMAIL` | Who is emailed about manual payment requests (default evapreciou@gmail.com) |

## 2. Paystack

The existing webhook (`/api/paystack/webhook`) handles consulting payments too.
Offer payments carry `metadata.kind = "offer"`; membership and event payments
are unchanged.

## 3. cal.com

1. Create two event types: **Brand Clarity Audit** (60 min) and **Brand Build session**.
   Set both to **hidden** so only paying clients get the link.
2. Add a webhook pointing at `https://ourtalento.com/api/cal/webhook` with the
   triggers *Booking created*, *Booking rescheduled* and *Booking cancelled*,
   and the same secret as `CAL_WEBHOOK_SECRET`.
3. Booking links carry `metadata[engagementId]`, so bookings attach to the right
   client automatically. Bookings from people who haven't paid are ignored.

## 4. Lead coach login

Create the CEO's coach account (use an email that is not a client account):

```bash
LEAD_COACH_EMAIL=precious@ourtalento.com LEAD_COACH_PASSWORD='a-long-password' \
MONGODB_URI='mongodb+srv://…' npm run create:lead-coach
```

Sign in at `/coach/login`. The lead coach sees every client and can add coaches
under **Coaching team**. Other coaches only see the clients assigned to them.
Admins can also open the coach portal from the admin dashboard.

## 5. Cron

`vercel.json` runs two daily jobs:

- `/api/cron/subscriptions` (07:00 UTC): community membership renewals.
- `/api/cron/consulting` (07:30 UTC): Brand Build instalment reminders
  (3 days before, on the due date, 3 days overdue) and audit-credit-expiring
  nudges (3 days before the 14-day window closes).

## 6. Growth Circle (web community)

- Members pay ₦5,000 at `/start?offer=growth_circle` (no account needed) or
  `/checkout?offer=growth_circle` when signed in. Each payment adds one
  calendar month; paying early adds to the end. Nothing auto-renews.
- Access: paying members, anyone with gifted or included months, Brand Build
  clients while their programme runs (plus 3 free months once it's marked
  complete), existing paid community members, and coaches/admins.
- Members use `/dashboard/circle`: the feed (wins, questions, opportunities,
  accountability), live sessions with RSVP (join links open 30 minutes before),
  and their membership page.
- Coaches use `/coach/circle`: post pinned announcements, pin or remove any
  post, schedule sessions and add replay links. The lead coach can **gift
  months** by email (sponsorships, partners such as C3s).
- The daily cron emails members 3 days before access ends and once it has ended.
- Data lives in `Membership`, `CirclePost`, `CircleComment` and `CircleEvent`, so
  the Ourtalento app can use the same community.

## 7. How a client moves through the system

1. `/start?offer=…`: name, email and WhatsApp number, then Paystack. No account
   is needed. The receipt email has the cal.com booking link and a "Set up your
   dashboard" link (valid 30 days) where the client chooses a password. They can
   ask for a new link from the login page or `/setup-account`.
2. Brand Build can also be paid manually: "Pay manually" opens WhatsApp with a
   prepared message and emails the team. Once the transfer arrives, the lead
   coach clicks **Payment received** at `/coach/payments`, which sends the
   receipt, booking link and setup link. **Dismiss** clears requests nobody paid.
3. The client books on cal.com (the audit is one 90-minute session) and fills in
   the intake from their dashboard.
4. The coach runs the engagement at `/coach/clients/[id]`:
   start the programme, set the week (1 to 12, four weeks a month), deliver work to the Brand Vault, reply to
   check-ins, mark sessions done, and mark the engagement complete.
5. The 14-day Brand Build credit runs from the client's first audit session.
   Completing an audit emails the client.
6. Monthly Brand Build payments unlock one month each: instalment 2 unlocks weeks
   5 to 8 and instalment 3 unlocks weeks 9 to 12. Each instalment is due 30 days
   after the last one. Brand Builds bought before monthly payments keep their
   two payments of ₦95,000.

## 8. Before launch

- [ ] Replace the placeholder T.R.U.E. Method™ wording in `src/lib/offers.ts`.
- [ ] Confirm the "1,000-day publishing streak" claim in the founder section.
- [ ] Run one real ₦25,000 audit payment end to end and refund it in Paystack.
- [ ] Book a test session and confirm it appears in the coach pipeline.
- [ ] Schedule the first Growth Circle group coaching session and pin a welcome post.
- [ ] Watch for **credit conflicts** on the coach pipeline (payments that used an
      audit credit already redeemed) and collect the difference.
