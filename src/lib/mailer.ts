import { accessClosesAt } from "./circle-grace";
import nodemailer from "nodemailer";
import { getProgramPriceForCountry } from "./programs";
import { formatOfferMoney, getOfferPrice, type OfferCurrency } from "./offers";
import { SITE } from "./site";

type MailChannel = "default" | "welcome" | "contact" | "support" | "growth" | "doctor";

type SendMailInput = {
  to: string;
  subject: string;
  html: string;
  channel?: MailChannel;
  replyTo?: string;
  /** Adds List-Unsubscribe headers, so mail apps show their own unsubscribe button. */
  unsubscribeUrl?: string;
  attachments?: { filename: string; content: string; contentType: string; encoding?: "base64" }[];
};

function getEnvForChannel(channel: MailChannel, key: string) {
  if (channel === "welcome") {
    const scoped = process.env[`SMTP_WELCOME_${key}`];
    if (scoped) return scoped;
  }

  if (channel === "contact") {
    return process.env[`SMTP_CONTACT_${key}`];
  }

  if (channel === "support") {
    return process.env[`SMTP_SUPPORT_${key}`];
  }

  if (channel === "growth") {
    return process.env[`SMTP_GROWTH_${key}`];
  }

  // The Brand Doctor mailbox (doctor@ourtalento.com). Until its own login is
  // set, mail goes out through the default account.
  if (channel === "doctor") {
    const scoped = process.env[`SMTP_DOCTOR_${key}`];
    if (scoped) return scoped;
    if (key === "FROM" && process.env.SMTP_DOCTOR_USER) return `Ourtalento Brand Doctor <${process.env.SMTP_DOCTOR_USER}>`;
  }

  return process.env[`SMTP_${key}`];
}

function getTransporter(channel: MailChannel = "default") {
  const host = getEnvForChannel(channel, "HOST");
  const port = Number(getEnvForChannel(channel, "PORT") || 587);
  const user = getEnvForChannel(channel, "USER");
  const pass = getEnvForChannel(channel, "PASS");

  if (!host || !user || !pass) {
    throw new Error("Mail service is not configured.");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function getFrom(channel: MailChannel = "default") {
  return (
    getEnvForChannel(channel, "FROM") ??
    process.env.MAIL_FROM ??
    "Talento <no-reply@talento.local>"
  );
}

async function sendMail({
  to,
  subject,
  html,
  channel = "default",
  replyTo,
  unsubscribeUrl,
  attachments,
}: SendMailInput) {
  const transporter = getTransporter(channel);

  await transporter.sendMail({
    from: getFrom(channel),
    to,
    subject,
    html,
    replyTo,
    ...(attachments?.length ? { attachments } : {}),
    ...(unsubscribeUrl
      ? { list: { unsubscribe: unsubscribeUrl }, headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }
      : {}),
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function firstNameFrom(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || "there";
}

function contactAcknowledgementEmail(firstName: string) {
  return emailShell({
    preheader: "We've received your request.",
    children: `
      <p>Hi ${escapeHtml(firstName || "there")},</p>
      <p>Thank you for reaching out to Ourtalento.<br />We’ve successfully received your request and our team is currently reviewing it.</p>
      <p>You can expect a response from us shortly with the next steps or any additional information we may need.</p>
      <p>We appreciate your interest in Ourtalento and look forward to speaking with you.</p>
      <p>Best regards,<br />The Ourtalento Team</p>
    `,
  });
}

function requestNotificationEmail({
  fullName,
  email,
  title,
  message,
}: {
  fullName: string;
  email: string;
  title: string;
  message: string;
}) {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #252525; line-height: 1.65;">
      <h2 style="margin:0 0 16px;">${escapeHtml(title)}</h2>
      <p><strong>Name:</strong> ${escapeHtml(fullName)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Message:</strong></p>
      <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
    </div>
  `;
}

export async function sendVerificationOtpEmail(email: string, otp: string) {
  await sendMail({
    to: email,
    subject: "Verify your Ourtalento account",
    html: emailShell({
      preheader: "Your Ourtalento verification code",
      children: `
        <h2 style="margin:0 0 12px;font-size:22px;">Verify your email</h2>
        <p style="margin:0 0 8px;">Your Ourtalento verification code is:</p>
        <p style="margin:0 0 16px;font-size:30px;font-weight:700;letter-spacing:8px;">${otp}</p>
        <p style="margin:0;color:#6e6b66;">This code expires in 10 minutes.</p>
      `,
    }),
  });
}

/** Sent by the team from the admin dashboard to someone who never verified. */
export async function sendVerificationReminderEmail({
  email,
  firstName,
  otp,
  verifyUrl,
}: {
  email: string;
  firstName: string;
  otp: string;
  verifyUrl: string;
}) {
  await sendMail({
    to: email,
    subject: "Reminder: verify your Ourtalento email",
    html: emailShell({
      preheader: "Your new Ourtalento verification code",
      children: `
        <h2 style="margin:0 0 12px;font-size:22px;">Verify your email</h2>
        ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
        ${paragraph("You created an Ourtalento account but haven't verified your email yet. Use this code to finish:")}
        <p style="margin:0 0 16px;font-size:30px;font-weight:700;letter-spacing:8px;">${otp}</p>
        ${cta(verifyUrl, "Verify my email")}
        <p style="margin:0;color:#6e6b66;">This code expires in 24 hours. If you didn't create an account, you can ignore this email.</p>
      `,
    }),
  });
}

// The header is one image (logo, tagline and black background baked in).
// Gmail on iPhone recolours email backgrounds and text in dark mode but leaves
// images alone, so this keeps the header looking the same on every phone.
const EMAIL_HEADER_URL = `${SITE.url}/brand/email-header.png`;
const EMAIL_HEADER_ALT = "Ourtalento. With us, Greatness is inevitable";

const SOCIAL_LINKS = [
  { label: "TikTok", href: "https://www.tiktok.com/@ourtalento?_r=1&_t=ZS-96IzpXfjVQ4" },
  { label: "Instagram", href: "https://www.instagram.com/our_talento?igsh=OGx1Y2I3ZTFmczVp" },
  { label: "X", href: "https://x.com/ourtalento?s=21" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/ourtalento/" },
];

/**
 * The branded frame every Ourtalento email sits in: a black header image with
 * the logo and tagline, a white body, and a light footer with support details.
 * Only the header is black, because it is an image and Gmail leaves images alone.
 */
function brandEmailFrame({
  preheader,
  eyebrow,
  title,
  children,
}: {
  preheader: string;
  eyebrow?: string;
  title?: string;
  children: string;
}) {
  const calendlyUrl =
    process.env.NEXT_PUBLIC_CALENDLY_URL ?? "https://calendly.com/";
  // The eyebrow and title sit in the white body, not on black. Gmail on iPhone
  // flips colours in dark mode, so a black block with light text turns into a
  // pale block with dark text. Light areas flip to dark cleanly.
  const heading = title
    ? `${eyebrow ? `<div style="font-size:11px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:#a8781a;">${eyebrow}</div>` : ""}
                  <h1 style="margin:${eyebrow ? "10px" : "0"} 0 24px;font-size:28px;line-height:1.2;color:#1c1c1c;font-weight:700;word-break:break-word;">${title}</h1>`
    : "";
  const socials = SOCIAL_LINKS.map(
    (link) =>
      `<a href="${link.href}" style="display:inline-block;margin:0 6px 6px 0;border:1px solid #d9d3c7;background:#ffffff;color:#1c1c1c;text-decoration:none;font-size:12px;font-weight:700;border-radius:999px;padding:7px 12px;">${link.label}</a>`
  ).join("");

  return `
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
    <div style="margin:0;padding:0;background:#f5f3ee;font-family:Arial,Helvetica,sans-serif;color:#1c1c1c;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f3ee;padding:28px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border:1px solid #e7e2d8;border-radius:20px;overflow:hidden;">
              <tr>
                <td bgcolor="#0a0a0a" style="padding:0;background:#0a0a0a;font-size:0;line-height:0;">
                  <a href="${SITE.url}" style="display:block;text-decoration:none;"><img src="${EMAIL_HEADER_URL}" width="640" alt="${EMAIL_HEADER_ALT}" style="display:block;width:100%;max-width:640px;height:auto;border:0;outline:none;" /></a>
                </td>
              </tr>
              <tr>
                <td style="height:3px;line-height:3px;font-size:0;background:#f5b83d;">&nbsp;</td>
              </tr>
              <tr>
                <td style="padding:32px;font-size:15px;line-height:1.7;color:#1c1c1c;word-break:break-word;">
                  ${heading}
                  ${children}
                </td>
              </tr>
              <tr>
                <td style="padding:0 20px 20px;">
                  <div style="background:#f5f3ee;border:1px solid #e7e2d8;color:#1c1c1c;border-radius:16px;padding:24px;">
                    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#6e6b66;"><strong style="color:#1c1c1c;">Book an Appointment</strong><br />Need assistance? Schedule a convenient time to connect with the Ourtalento team. <a href="${calendlyUrl}" style="color:#a8781a;">Click here</a> to book an appointment.</p>
                    <p style="margin:18px 0 0;font-size:17px;font-weight:700;color:#1c1c1c;">Ourtalento Support Team</p>
                    <p style="margin:6px 0 0;font-size:14px;line-height:1.6;color:#6e6b66;">
                      Raise an issue: support@ourtalento.com<br />
                      Send a request: contact@ourtalento.com<br />
                      Website: <a href="${SITE.url}" style="color:#a8781a;text-decoration:none;">ourtalento.com</a>
                    </p>
                    <p style="margin:18px 0 0;font-size:14px;line-height:1.5;color:#1c1c1c;">Impossible not to be great.</p>
                    <p style="margin:18px 0 0;">${socials}</p>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function emailShell({
  preheader,
  children,
}: {
  preheader: string;
  children: string;
}) {
  return brandEmailFrame({ preheader, children });
}

function newsletterEmailShell({
  preheader,
  subject,
  children,
}: {
  preheader: string;
  subject: string;
  children: string;
}) {
  return brandEmailFrame({
    preheader: escapeHtml(preheader),
    eyebrow: "Ourtalento Newsletter",
    title: escapeHtml(subject),
    children,
  });
}

function paragraph(text: string) {
  return `<p style="margin:0 0 16px;">${text}</p>`;
}

function cta(href: string, label: string) {
  return `<p style="margin:24px 0;"><a href="${href}" style="display:inline-block;background:#f5b83d;color:#1a1200;text-decoration:none;border-radius:999px;padding:14px 22px;font-weight:700;">${label}</a></p>`;
}

function orderedList(items: string[]) {
  return `<ol style="margin:0 0 18px 20px;padding:0;">${items
    .map((item) => `<li style="margin:0 0 8px;">${item}</li>`)
    .join("")}</ol>`;
}

function unorderedList(items: string[]) {
  return `<ul style="margin:0 0 18px 20px;padding:0;">${items
    .map((item) => `<li style="margin:0 0 8px;">${item}</li>`)
    .join("")}</ul>`;
}

function dashedList(items: string[]) {
  return `<div style="margin:0 0 18px;">${items
    .map((item) => `<p style="margin:0 0 8px;">- ${item}</p>`)
    .join("")}</div>`;
}

function textToHtml(value: string) {
  return escapeHtml(value)
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => paragraph(block.replace(/\n/g, "<br />")))
    .join("");
}

function getSignupEmail({
  firstName,
  dashboardUrl,
  program,
  country,
}: {
  firstName: string;
  dashboardUrl: string;
  program: string;
  country: string;
}) {
  const greeting = `<p style="margin:0 0 16px;">Hi ${firstName || "there"},</p>`;
  const manualPaymentUrl = "https://wa.link/4qdzk0";
  const signature = `${paragraph("Welcome to the ecosystem.")}${paragraph("Smile<br />Programs Manager, Ourtalento")}`;

  if (["monthly", "yearly", "three_months"].includes(program)) {
    const price = getProgramPriceForCountry(program, country)?.formatted;
    const period = program === "yearly" ? "year" : "month";
    return {
      subject: "Welcome to Ourtalento - Your Next Phase Starts Here",
      html: emailShell({
        preheader: "Welcome to Ourtalento. Complete your membership payment.",
        children: `
          ${greeting}
          ${paragraph("Welcome to Ourtalento.")}
          ${paragraph("You have taken a significant step and I want to acknowledge that.")}
          ${paragraph("Talento is a growth community built to help you gain practical exposure, clarity, accountability, and real-world understanding as you enter deeper career and business responsibilities.")}
          ${paragraph("As a member, you'll gain access to:")}
          ${unorderedList([
            "Weekly practical case-study sessions",
            "Consultation & accountability calls",
            "Real-world business and career teachings",
            "Constant follow-up and growth support",
            "Access to paid Ourtalento events",
            "Access bi-weekly newsletters",
            "Lifetime access to teachings on your dashboard",
          ])}
          ${paragraph(price
            ? `To activate your membership, complete your payment of ${price} per ${period}.`
            : "To activate your membership, complete your payment.")}
          ${cta(dashboardUrl, "Log into your dashboard to complete payment")}
          ${cta(manualPaymentUrl, "Click here to pay manually")}
          ${paragraph("I am more than excited to have you join us.")}
          ${paragraph("Smile<br />Programs Manager, Ourtalento")}
        `,
      }),
    };
  }

  if (program === "private") {
    const isNigeria = ["nigeria", "ng"].includes(country.trim().toLowerCase());
    const ngn = isNigeria;
    return {
      subject: "You're in. Here's what happens next.",
      html: emailShell({
        preheader: "Complete your Ourtalento Private Programme payment.",
        children: `
          ${greeting}
          ${paragraph("Welcome to Ourtalento.")}
          ${paragraph(
            ngn
              ? "You've signed up for the Ourtalento Private Programme - the more personalised path to building your brand, your skills, and your income. We're glad you chose to go deeper."
              : "You've signed up for the Ourtalento Private Programme - the more personalised path. This is a serious commitment and we don't take that lightly."
          )}
          ${paragraph("Your cohort spot is reserved but not confirmed until payment is completed.")}
          ${paragraph("Here's what to do right now:")}
          ${orderedList([
            "Log in to your Ourtalento dashboard",
            "Complete your payment from your dashboard to lock in your spot",
            "Watch your inbox - once confirmed, you'll receive your onboarding details and a short intake form so we can personalise your experience from day one",
          ])}
          ${paragraph(ngn ? "Private Programme cohorts are intentionally small. Once spots are filled, we close the intake until the next cohort." : "Private Programme cohorts are small by design. Spots go quickly.")}
          ${cta(dashboardUrl, "Log in and complete payment")}
          ${paragraph("Any questions? Reply to this email directly.")}
          ${signature}
        `,
      }),
    };
  }

  const isNigeria = ["nigeria", "ng"].includes(country.trim().toLowerCase());
  const ngn = isNigeria;
  return {
    subject: "Your Strategy Session request - next steps.",
    html: emailShell({
      preheader: "Secure your Ourtalento Elite Strategy Sessions.",
      children: `
        ${greeting}
        ${paragraph("Welcome to Ourtalento.")}
        ${paragraph(
          ngn
            ? "You've taken a significant step - and I want to acknowledge that."
            : "You've expressed interest in the Ourtalento Elite Strategy Sessions - private, one-on-one work on your personal brand. I'm glad you're here."
        )}
        ${paragraph(
          ngn
            ? "The Ourtalento Elite Strategy Sessions are private, one-on-one work with me directly. No cohorts, no group sessions. Just focused, high-level strategic work built entirely around you."
            : "Before we go further, your spot needs to be secured."
        )}
        ${paragraph(ngn ? "Your engagement is reserved but not confirmed until payment is completed." : "Here's what to do right now:")}
        ${orderedList([
          "Log in to your Ourtalento dashboard",
          "Complete your payment from your dashboard to continue",
          ngn
            ? "Once payment is received, I will reach out to you personally to schedule your first session and align on where we're starting"
            : "Once payment is received, I'll be in touch personally to schedule your first session and discuss exactly where we're starting",
        ])}
        ${paragraph(ngn ? "From there, everything is built around your context - your brand, your goals, your market, your strategy." : "This is not a cohort experience. It's built entirely around you - so once you're confirmed, the first thing we do is align on your context, your goals, and the strategy we'll build together.")}
        ${cta(dashboardUrl, "Log in and complete payment")}
        ${paragraph("If you will prefer making a manual payment, please kindly respond to this email and I will provide you the details. Also, if you have any questions before completing payment, reply to this email and I'll respond directly.")}
        ${paragraph("I and the entire team will be looking forward to working with you.")}
        ${paragraph("Smile<br />Programs Manager, Ourtalento")}
      `,
    }),
  };
}

export async function sendPaymentConfirmationEmail({
  email,
  firstName,
  program,
  country,
  dashboardUrl,
  renewal = false,
  accessEndDate = null,
}: {
  email: string;
  firstName: string;
  program: string;
  country: string;
  dashboardUrl: string;
  renewal?: boolean;
  accessEndDate?: Date | null;
}) {
  if (renewal) {
    const subject = "Your Ourtalento Membership Has Been Renewed";
    await sendMail({
      to: email,
      subject,
      html: emailShell({
        preheader: subject,
        children: `
          <p style="margin:0 0 16px;">Hi ${escapeHtml(firstName || "there")},</p>
          ${paragraph("Thank you for renewing. Your Ourtalento membership is active.")}
          ${accessEndDate ? paragraph(`Your access now runs until <strong>${formatLagosDate(accessEndDate)}</strong>.`) : ""}
          ${cta(dashboardUrl, "Go to my dashboard")}
          ${paragraph("Smile<br />Programs Manager, Ourtalento")}
        `,
      }),
      channel: "default",
    });
    return;
  }

  const selectedPlanPrice =
    getProgramPriceForCountry(program, country)?.formatted ??
    getProgramPriceForCountry("monthly", country)?.formatted ??
    "$2.52";
  const greeting = `<p style="margin:0 0 16px;">Hi ${escapeHtml(firstName || "there")},</p>`;
  const message = {
    subject: "Your Ourtalento Membership Is Now Active",
    preheader: "Your Ourtalento membership is active.",
    children: `
      ${greeting}
      ${paragraph("Your Ourtalento membership has officially been activated.")}
      ${paragraph("Welcome to a community focused on helping students and young professionals build direction, practical knowledge, and real-world confidence before and after school life begins to demand more from them.")}
      ${paragraph("Your membership gives you access to:")}
      ${unorderedList([
        "Weekly consultation and accountability calls",
        "Practical case-study teachings",
        "Community networking and support",
        "Action-based growth systems and follow-ups",
        "Lifetime access to all teachings released during your active membership",
      ])}
      ${cta(dashboardUrl, "Log into your dashboard to join your group for faster communication")}
      ${paragraph(`Your next membership payment of ${selectedPlanPrice} is due on the renewal date shown in your dashboard.`)}
      ${paragraph("Watch your email closely for onboarding details, community access, and session schedules.")}
      ${paragraph("Welcome to Ourtalento.")}
      ${paragraph("Smile<br />Programs Manager, Ourtalento")}
    `,
  };

  await sendMail({
    to: email,
    subject: message.subject,
    html: emailShell({
      preheader: message.preheader,
      children: message.children,
    }),
    channel: "welcome",
  });
}

export async function sendSignupWelcomeEmail({
  email,
  firstName,
  program,
  country,
  dashboardUrl,
}: {
  email: string;
  firstName: string;
  program: string;
  country: string;
  dashboardUrl: string;
}) {
  const message = getSignupEmail({ firstName, dashboardUrl, program, country });
  await sendMail({
    to: email,
    subject: message.subject,
    html: message.html,
    channel: "welcome",
  });
}

export async function sendGrowthEmail({
  email,
  subject,
  message,
}: {
  email: string;
  subject: string;
  message: string;
}) {

  await sendMail({
    to: email,
    subject,
    html: newsletterEmailShell({
      preheader: subject,
      subject,
      children: `
        ${textToHtml(message)}
      `,
    }),
    channel: "growth",
  });
}

/**
 * An announcement from the coach portal. Always carries an unsubscribe link:
 * the page one in the footer, and a one-click one in the headers.
 */
export async function sendAnnouncementEmail({
  email,
  subject,
  message,
  firstName,
  unsubscribePageUrl,
  unsubscribeApiUrl,
}: {
  email: string;
  subject: string;
  message: string;
  firstName?: string;
  unsubscribePageUrl: string;
  unsubscribeApiUrl: string;
}) {
  await sendMail({
    to: email,
    subject,
    html: brandEmailFrame({
      preheader: escapeHtml(message.slice(0, 120)),
      eyebrow: "From Ourtalento",
      title: escapeHtml(subject),
      children: `
        ${firstName ? paragraph(`Hi ${escapeHtml(firstName)},`) : ""}
        ${textToHtml(message)}
        <p style="margin:28px 0 0;font-size:12px;line-height:1.6;color:#8a857d;">You're getting this because you have an Ourtalento account or asked to hear from us. <a href="${unsubscribePageUrl}" style="color:#8a857d;">Unsubscribe from announcements</a>.</p>
      `,
    }),
    channel: "growth",
    unsubscribeUrl: unsubscribeApiUrl,
  });
}

export async function sendEventRegistrationConfirmationEmail({
  email,
  firstName,
}: {
  email: string;
  firstName: string;
}) {
  await sendMail({
    to: email,
    subject: "You're in. Here's everything you need for Speak Like You Mean It.",
    html: newsletterEmailShell({
      preheader: "Your Command the Room payment has been received and your spot is confirmed.",
      subject: "You're in. Here's everything you need for Speak Like You Mean It.",
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
        ${paragraph("Your payment has been received and your spot is confirmed.")}
        ${paragraph("Welcome to Command the Room, 4 weeks that will change how you show up in every room, conversation, and opportunity that matters.")}
        ${paragraph("Here's everything you need to know before we begin:")}
        ${paragraph("📅 Start Date: 3rd August")}
        ${paragraph("📍 Platform: Meet & WhatsApp")}
        ${paragraph("Every session is live and the experience is built around you showing up.")}
        <h2 style="margin:26px 0 12px;font-size:18px;line-height:1.3;letter-spacing:1.8px;text-transform:uppercase;">WHAT TO EXPECT</h2>
        ${paragraph("Each session runs for approximately 90mins to 120mins and is fully interactive.")}
        ${paragraph("Come with your camera on, your questions ready, and the willingness to be challenged.")}
        ${paragraph("You'll receive:")}
        ${dashedList([
          "A workbook before each session to prepare you",
          "A recording within 48 hours if you miss or want to review",
          "Access to a private community space for all series participants",
        ])}
        ${paragraph("I want you to do one thing before we begin.")}
        ${paragraph("Write down the answer to this question and keep it somewhere you'll see it:")}
        ${paragraph("\"What is the one communication situation where I most want to show up better?\"")}
        ${paragraph("A pitch. A meeting. An introduction. A stage. A DM that needs to convert.")}
        ${paragraph("Hold that answer. We're going to work on it across these four weeks.")}
        <h2 style="margin:26px 0 12px;font-size:18px;line-height:1.3;letter-spacing:1.8px;text-transform:uppercase;">JOIN THE PARTICIPANT COMMUNITY</h2>
        ${paragraph("All registered participants have access to a private group for the duration of the series. This is where we'll share resources, continue conversations between sessions, and hold each other accountable.")}
        ${paragraph('🔗 Join here: <a href="https://chat.whatsapp.com/GJysWCjTPpY25TliruBjSJ?mode=gi_t" style="color:#252525;font-weight:700;">https://chat.whatsapp.com/GJysWCjTPpY25TliruBjSJ?mode=gi_t</a>')}
        ${paragraph("If you have any questions before we begin, reply to this email directly. I read every response.")}
        ${paragraph("I'll see you in Week 1.")}
        ${paragraph("Let's build.")}
        ${paragraph("Smile<br />Programs Manager, Ourtalento")}
      `,
    }),
    channel: "growth",
  });
}

function formatLagosDate(date: Date) {
  return date.toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

const REMINDER_COPY: Record<
  "10_days" | "7_days" | "3_days" | "1_day" | "expires_today",
  { subject: string; lead: string }
> = {
  "10_days": {
    subject: "Your Ourtalento membership ends in 10 days",
    lead: "Your Ourtalento membership ends in 10 days.",
  },
  "7_days": {
    subject: "Your Ourtalento membership ends in 1 week",
    lead: "Your Ourtalento membership ends in one week.",
  },
  "3_days": {
    subject: "3 days left on your Ourtalento membership",
    lead: "You have 3 days left on your Ourtalento membership.",
  },
  "1_day": {
    subject: "Your Ourtalento membership ends tomorrow",
    lead: "Your Ourtalento membership ends in 24 hours.",
  },
  expires_today: {
    subject: "Your Ourtalento membership ends today",
    lead: "Your Ourtalento membership ends today.",
  },
};

export async function sendSubscriptionReminderEmail({
  email,
  firstName,
  expiresAt,
  amount,
  cadence,
  renewUrl,
}: {
  email: string;
  firstName: string;
  expiresAt: Date;
  amount: string;
  cadence: keyof typeof REMINDER_COPY;
  renewUrl: string;
}) {
  const copy = REMINDER_COPY[cadence];

  await sendMail({
    to: email,
    subject: copy.subject,
    html: emailShell({
      preheader: copy.subject,
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
        ${paragraph(`${copy.lead} Your access to lessons, live sessions and the paid community runs until <strong>${formatLagosDate(expiresAt)}</strong>.`)}
        ${paragraph(`Renew now for ${escapeHtml(amount)} to keep your access without a break. If you renew early, your new period starts when the current one ends, so you don't lose any days.`)}
        ${cta(renewUrl, "Renew my membership")}
        ${paragraph("If you have already renewed, you can ignore this email.")}
        ${paragraph("Smile<br />Programs Manager, Ourtalento")}
      `,
    }),
    channel: "default",
  });
}

export async function sendOnboardingSubmissionEmail({
  email,
  firstName,
}: {
  email: string;
  firstName: string;
}) {
  await sendMail({
    to: email,
    subject: "We've received your application. Here's what happens next.",
    html: emailShell({
      preheader: "We've received your Ourtalento Core Programme application.",
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
        ${paragraph("We've received your Ourtalento Core Programme application.")}
        ${paragraph("First - thank you for taking the time to answer honestly. We read every application personally, and the effort you put in here matters more than you might think.")}
        ${paragraph("Here's what happens next:")}
        ${paragraph("Our team will review your application over the next 5-7 business days. We're looking for people who are genuinely ready - not perfect, not already successful, but honest about where they are and serious about where they want to go.")}
        ${paragraph("A few things while you wait:")}
        ${orderedList([
          "Do not submit another application. One submission per person.",
          "Keep an eye on this inbox. Our response will come here.",
          "Use this time well. Go back to the question we asked you about your 3-year vision. Sit with it. The people who arrive at Ourtalento with even a rough answer to that question move the fastest.",
        ])}
        ${paragraph('Kindly, click this link to join the open community <a href="https://chat.whatsapp.com/FJkgJDxZBwlDhDNqTwtEng" style="color:#0b5cab;font-weight:700;">https://chat.whatsapp.com/FJkgJDxZBwlDhDNqTwtEng</a>')}
        ${paragraph("We will be in touch.")}
        ${paragraph("Smile<br />Programs Manager, Ourtalento")}
      `,
    }),
    channel: "welcome",
  });
}

export async function sendContactRequestEmail({
  fullName,
  email,
  message,
}: {
  fullName: string;
  email: string;
  message: string;
}) {
  const firstName = firstNameFrom(fullName);

  await Promise.all([
    sendMail({
      to: "contact@ourtalento.com",
      subject: `New contact request from ${fullName}`,
      html: requestNotificationEmail({
        fullName,
        email,
        title: "New contact request",
        message,
      }),
      channel: "contact",
      replyTo: email,
    }),
    sendMail({
      to: email,
      subject: "We’ve Received Your Request — Ourtalento",
      html: contactAcknowledgementEmail(firstName),
      channel: "contact",
    }),
  ]);
}

/** Someone joined the app waiting list on the website. Goes to the support inbox. */
export async function sendAppWaitlistEmail({
  fullName,
  email,
  message,
}: {
  fullName: string;
  email: string;
  message: string;
}) {
  const firstName = firstNameFrom(fullName);

  await Promise.all([
    sendMail({
      to: "support@ourtalento.com",
      subject: `App waitlist: ${fullName}`,
      html: requestNotificationEmail({
        fullName,
        email,
        title: "New app waitlist sign-up",
        message,
      }),
      channel: "support",
      replyTo: email,
    }),
    sendMail({
      to: email,
      subject: "We’ve Received Your Request — Ourtalento",
      html: contactAcknowledgementEmail(firstName),
      channel: "support",
    }),
  ]);
}

/** The Ourtalento Spain team's inbox. */
export const SPAIN_INBOX = "spain@ourtalento.com";

/**
 * An Ourtalento Spain volunteer application, with the CV attached. Goes to the
 * Spain inbox; the applicant's confirmation replies there too.
 */
export async function sendSpainVolunteerEmail({
  fullName,
  email,
  phone,
  city,
  role,
  spanish,
  about,
  cv,
}: {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  role: string;
  spanish: string;
  about: string;
  cv: { filename: string; content: string; contentType: string };
}) {
  const firstName = firstNameFrom(fullName);
  const row = (label: string, value: string) => `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>`;

  await Promise.all([
    sendMail({
      to: SPAIN_INBOX,
      subject: `Spain volunteer application: ${fullName} (${role})`,
      html: `
        <div style="font-family: Arial, Helvetica, sans-serif; color: #252525; line-height: 1.65;">
          <h2 style="margin:0 0 16px;">New Ourtalento Spain volunteer application</h2>
          ${row("Role", role)}
          ${row("Name", fullName)}
          ${row("Email", email)}
          ${row("WhatsApp", phone)}
          ${row("City in Spain", city)}
          ${row("Spanish", spanish)}
          <p><strong>About them:</strong></p>
          <p style="white-space: pre-wrap;">${escapeHtml(about || "—")}</p>
          <p>Their CV is attached. Reply to this email to answer them.</p>
        </div>
      `,
      channel: "support",
      replyTo: email,
      attachments: [{ ...cv, encoding: "base64" }],
    }),
    sendMail({
      to: email,
      subject: "We’ve received your application — Ourtalento Spain",
      html: brandEmailFrame({
        preheader: "Thank you for applying to volunteer with Ourtalento Spain.",
        eyebrow: "Ourtalento Spain",
        title: "Application received",
        children: `
          ${paragraph(`Hi ${escapeHtml(firstName)},`)}
          ${paragraph(`Thank you for applying to volunteer with Ourtalento Spain as <strong>${escapeHtml(role)}</strong>. We’ve received your details and your CV.`)}
          ${paragraph("Our Spain team will review every application after the closing date and get back to you by email or WhatsApp.")}
          ${paragraph("Ourtalento Spain")}
        `,
      }),
      channel: "support",
      replyTo: SPAIN_INBOX,
    }),
  ]);
}

/** Tells someone their account was suspended, the suspension lifted, or the account removed. */
export async function sendAccountStatusEmail({
  email,
  firstName,
  status,
  reason,
}: {
  email: string;
  firstName: string;
  status: "suspended" | "restored" | "deleted";
  reason?: string;
}) {
  const hi = paragraph(`Hi ${escapeHtml(firstName || "there")},`);
  const why = reason ? paragraph(`<strong>Reason:</strong> ${escapeHtml(reason)}`) : "";
  const help = paragraph(
    'If you have questions, reply to this email or write to <a href="mailto:support@ourtalento.com" style="color:#c2410c;">support@ourtalento.com</a>.'
  );
  const copy = {
    suspended: {
      subject: "Your Ourtalento account has been suspended",
      title: "Account suspended",
      preheader: "Your Ourtalento account has been temporarily suspended.",
      body: `${hi}${paragraph("Your Ourtalento account has been temporarily suspended. While it is suspended you can’t sign in to the app or the website.")}${why}${paragraph("Messages people send you are kept, so you’ll see them if the suspension is lifted.")}${help}`,
    },
    restored: {
      subject: "Your Ourtalento account is active again",
      title: "Suspension lifted",
      preheader: "You can sign in to Ourtalento again.",
      body: `${hi}${paragraph("Good news: the suspension on your Ourtalento account has been lifted. You can sign in again, and any messages sent to you while it was suspended are waiting for you.")}${cta("https://www.ourtalento.com/login", "Sign in")}${help}`,
    },
    deleted: {
      subject: "Your Ourtalento account has been removed",
      title: "Account removed",
      preheader: "Your Ourtalento account has been permanently removed.",
      body: `${hi}${paragraph("Your Ourtalento account has been permanently removed and can no longer be used.")}${why}${help}`,
    },
  }[status];

  await sendMail({
    to: email,
    subject: copy.subject,
    html: brandEmailFrame({ preheader: copy.preheader, eyebrow: "Ourtalento", title: copy.title, children: copy.body }),
    channel: "support",
  });
}

export async function sendSupportRequestEmail({
  fullName,
  email,
  message,
}: {
  fullName: string;
  email: string;
  message: string;
}) {
  const firstName = firstNameFrom(fullName);

  await Promise.all([
    sendMail({
      to: "support@ourtalento.com",
      subject: `New lesson request from ${fullName}`,
      html: requestNotificationEmail({
        fullName,
        email,
        title: "New lesson request",
        message,
      }),
      channel: "support",
      replyTo: email,
    }),
    sendMail({
      to: email,
      subject: "We’ve Received Your Request — Ourtalento",
      html: contactAcknowledgementEmail(firstName),
      channel: "support",
    }),
  ]);
}

export async function sendPasswordResetOtpEmail(email: string, otp: string) {
  await sendMail({
    to: email,
    subject: "Reset your Ourtalento password",
    html: emailShell({
      preheader: "Your Ourtalento password reset code",
      children: `
        <h2 style="margin:0 0 12px;font-size:22px;">Reset your password</h2>
        <p style="margin:0 0 8px;">Your password reset code is:</p>
        <p style="margin:0 0 16px;font-size:30px;font-weight:700;letter-spacing:8px;">${otp}</p>
        <p style="margin:0;color:#6e6b66;">This code expires in 10 minutes.</p>
      `,
    }),
  });
}

export async function sendOnboardingDecisionEmail({
  email,
  firstName,
  accepted,
  dashboardUrl,
}: {
  email: string;
  firstName: string;
  accepted: boolean;
  dashboardUrl?: string;
}) {
  await sendMail({
    to: email,
    subject: accepted
      ? "You've been selected. Welcome to Ourtalento."
      : "Your Ourtalento Core application update",
    html: accepted
      ? emailShell({
          preheader: "You've been selected for the Ourtalento Core Programme.",
          children: `
            ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
            ${paragraph("We've reviewed your application.")}
            ${paragraph("You've been selected for the Ourtalento Core Programme.")}
            ${paragraph("Out of everyone who applied, your answers stood out - not because they were the most polished, but because they were honest, self-aware, and showed us someone who is genuinely ready to do the work.")}
            ${paragraph("That's exactly who Ourtalento is built for.")}
            ${paragraph("Here's what to do right now:")}
            ${orderedList([
              `Log in to your Ourtalento dashboard: ${
                dashboardUrl
                  ? `<a href="${dashboardUrl}" style="color:#0b5cab;font-weight:700;">${dashboardUrl}</a>`
                  : "your Ourtalento dashboard"
              }`,
              "Join your cohort community platform through your dashboard",
              "Expect the date for your first session",
            ])}
            ${paragraph("What to expect in your first week:")}
            ${dashedList([
              "A welcome session where you'll meet your cohort and understand exactly how the programme works",
              "Your first personal development session",
              "Your first execution challenge",
            ])}
            ${paragraph("Come ready to be honest. Come ready to be challenged. Come ready to move.")}
            ${paragraph("This is not a programme where you sit and absorb. It is a programme where you show up, do the work, and hold yourself - and your peers - accountable to real results.")}
            ${paragraph("You earned your spot. Now use it.")}
            ${paragraph("Welcome to the ecosystem.")}
            ${paragraph("Smile<br />Programs Manager, Ourtalento")}
          `,
        })
      : emailShell({
          preheader: "Your Ourtalento Core application update.",
          children: `
            ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
            ${paragraph("Thank you for applying to the Ourtalento Core Programme. Your application was not selected at this time.")}
            ${paragraph("Smile<br />Programs Manager, Ourtalento")}
          `,
        }),
    channel: "welcome",
  });
}

const NAME_PLACEHOLDER = /\[recipient(?:['’]s)? name\]|\{\s*name\s*\}/gi;

function linkify(escaped: string) {
  return escaped.replace(
    /https?:\/\/[^\s<]+[^\s<.,;:!?)]/g,
    (url) => `<a href="${url}">${url}</a>`
  );
}

const NAME_TOKEN = "\u0000NAME\u0000";
const BUTTON_PLACEHOLDER = /^\s*\{\s*button\s*\}\s*$/i;

/**
 * Turns an admin-typed plain-text message into email HTML: escapes it, puts
 * the recipient's first name in place of [recipient's name] or {name}, links
 * URLs and keeps the admin's paragraphs and line breaks. The button goes where
 * the admin wrote {button}, or after the message if they didn't.
 */
export function renderCustomMessage(
  message: string,
  firstName: string,
  button?: { label: string; url: string }
) {
  const name = escapeHtml(firstName || "there");
  const buttonHtml =
    button?.label && button.url ? cta(escapeHtml(button.url), escapeHtml(button.label)) : "";
  let buttonPlaced = false;

  const blocks = message
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      if (BUTTON_PLACEHOLDER.test(block)) {
        buttonPlaced = true;
        return buttonHtml;
      }
      const text = linkify(escapeHtml(block.trim().replace(NAME_PLACEHOLDER, NAME_TOKEN)))
        .split(NAME_TOKEN)
        .join(name)
        .replace(/\n/g, "<br />");
      return paragraph(text);
    });

  return blocks.join("") + (buttonPlaced ? "" : buttonHtml);
}

export async function sendAccountabilityReminderEmail({
  email,
  firstName,
  subject,
  message,
  ctaLabel,
  ctaUrl,
}: {
  email: string;
  firstName: string;
  subject: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  const personalSubject = subject.replace(NAME_PLACEHOLDER, firstName || "there");
  await sendMail({
    to: email,
    subject: personalSubject,
    html: emailShell({
      preheader: personalSubject,
      children: renderCustomMessage(message, firstName, {
        label: ctaLabel ?? "",
        url: ctaUrl ?? "",
      }),
    }),
  });
}

export const ACCOUNTABILITY_WHATSAPP_URL = "https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e";

export async function sendAccountabilityWorkshopWhatsappEmail({
  email,
  firstName,
}: { email: string; firstName: string }) {
  await sendMail({
    to: email,
    subject: "Accountability Workshop: join the WhatsApp group",
    html: emailShell({
      preheader: "Join the WhatsApp group chat to stay connected while you await the workshop.",
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName)},`)}
        ${paragraph("For the next few days, you'd go about your usual activities, not fully grasping the magnitude of the workshop you've signed up for.")}
        ${paragraph("Reflect on the outcome of the goal you've written to Precious Evans. You'd need that.")}
        ${paragraph(`Please join the WhatsApp group chat to stay connected while you await the workshop here: <a href="${ACCOUNTABILITY_WHATSAPP_URL}">${ACCOUNTABILITY_WHATSAPP_URL}</a>`)}
        ${cta(ACCOUNTABILITY_WHATSAPP_URL, "Join the WhatsApp group")}
        ${paragraph("With lots of love and chamomile tea,")}
        ${paragraph("Ifeanyi Paulonowu<br />Community Coordinator, Ourtalento.")}
      `,
    }),
  });
}

export async function sendAccountabilityWorkshopDateChangeEmail({
  email,
  firstName,
}: { email: string; firstName: string }) {
  await sendMail({
    to: email,
    subject: "New date: Accountability Workshop is now Friday, 27th November",
    html: emailShell({
      preheader: "Accountability: The Framework For Growth has moved to Friday, 27th November 2026.",
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName)},`)}
        ${paragraph("A quick update about Accountability: The Framework For Growth. We've moved the workshop by one week.")}
        ${paragraph("📅 <strong>New date: Friday, 27th November 2026</strong><br />⏰ Time: 8:00PM WAT (unchanged)<br />📍 Where: Live on YouTube<br />🔗 Link: <a href='https://youtube.com/@_preciousevans?si=CyLfAja88aSYHa3M'>https://youtube.com/@_preciousevans?si=CyLfAja88aSYHa3M</a>")}
        ${paragraph("Your seat is still confirmed, so there's no need to register again. Please update your calendar.")}
        ${paragraph("If you haven't yet, reply to your confirmation email with the ONE goal you want to move on in the next 90 days. You now have an extra week to think about it.")}
        ${paragraph("See you on the 27th.")}
        ${paragraph("Precious Evans<br />Founder, Ourtalento")}
      `,
    }),
  });
}

export async function sendAccountabilityWorkshopEmail({
  email,
  firstName,
}: { email: string; firstName: string }) {
  await sendMail({
    to: email,
    subject: "Accountability Workshop Registration Completed!",
    html: emailShell({
      preheader: "Your seat for Accountability: The Framework For Growth is confirmed.",
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName)},`)}
        ${paragraph("You're in. Your seat for Accountability: The Framework For Growth is confirmed.")}
        ${paragraph("The truth is most people don't fail because they lack talent. They fail because nobody is holding them and guiding them to it. On the day, that changes.")}
        ${paragraph("📅 Date: Friday, 27th November 2026<br />⏰ Time: 8:00PM WAT<br />📍 Where: Live on YouTube<br />🔗 Link: <a href='https://youtube.com/@_preciousevans?si=CyLfAja88aSYHa3M'>https://youtube.com/@_preciousevans?si=CyLfAja88aSYHa3M</a>")}
        ${paragraph(`Join the WhatsApp group for reminders and preparations: <a href="${ACCOUNTABILITY_WHATSAPP_URL}">${ACCOUNTABILITY_WHATSAPP_URL}</a>`)}
        ${paragraph("<strong>WHAT YOU'LL WALK AWAY WITH</strong>")}
        ${unorderedList(["Your 90-day growth plan, broken into monthly, weekly and daily actions"])}
        ${paragraph("<strong>DO THIS BEFORE THE EVENT (5 minutes)</strong>")}
        <ol style="padding-left:24px;line-height:1.7;">
          <li>Decide the ONE goal you want to move on in the next 90 days.</li>
          <li>Write it in one sentence.</li>
          <li>Reply to this email with it. I read every reply and will give a response.</li>
        </ol>
        ${paragraph("Come ready to show up, speak up, and be held to what you say.")}
        ${paragraph("See you on the 27th.")}
        ${paragraph("Precious Evans<br />Founder, Ourtalento")}
        ${paragraph("P.S. Bring a pen and a notebook. You'll want to write this down.")}
      `,
    }),
  });
}

// ---------- Consulting offers ----------

const NGN_FORMAT = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

export async function sendOfferPaymentEmail({
  email,
  firstName,
  offerName,
  amount,
  currency = "NGN",
  instalmentNumber,
  totalInstalments,
  nextInstalmentDueAt = null,
  bookingUrl,
  programmeUrl,
  setupUrl = null,
  sessionCount = 1,
  sprint = false,
  sprintCohort = null,
}: {
  /** A Brand Sprint: the team adds them to the next cohort. */
  sprint?: boolean;
  /** The Brand Sprint cohort they registered for, with its start date. */
  sprintCohort?: { number: number; startsLabel: string } | null;
  email: string;
  firstName: string;
  offerName: string;
  amount: number;
  currency?: OfferCurrency;
  instalmentNumber: number;
  totalInstalments: number;
  nextInstalmentDueAt?: Date | null;
  bookingUrl: string | null;
  programmeUrl: string;
  /** For clients who paid without an account: where they set their password. */
  setupUrl?: string | null;
  sessionCount?: number;
}) {
  const isFinalInstalment = instalmentNumber >= totalInstalments;
  const subject =
    totalInstalments > 1 && instalmentNumber > 1
      ? `Payment received: ${offerName}, instalment ${instalmentNumber}`
      : `You're in: ${offerName}`;

  const lines = [
    `<p style="margin:0 0 16px;">Hi ${escapeHtml(firstName || "there")},</p>`,
    paragraph(
      `We've received your payment of <strong>${formatOfferMoney(amount, currency)}</strong> for the <strong>${escapeHtml(offerName)}</strong>${
        totalInstalments > 1 ? ` (instalment ${instalmentNumber} of ${totalInstalments})` : ""
      }.`
    ),
  ];

  if (!isFinalInstalment && nextInstalmentDueAt) {
    lines.push(
      paragraph(
        `Your next instalment is due by <strong>${formatLagosDate(nextInstalmentDueAt)}</strong>. You can pay it any time from your programme page.`
      )
    );
  }

  if (sprint && sprintCohort) {
    lines.push(
      paragraph(
        `You're in <strong>Cohort ${sprintCohort.number}</strong> of the Brand Sprint, which starts on <strong>${escapeHtml(sprintCohort.startsLabel)}</strong>. We'll send your joining details by email and WhatsApp before then.`
      )
    );
  } else if (sprint) {
    lines.push(
      paragraph(
        "You're in. We'll add you to the next Brand Sprint cohort of up to 20 founders, business owners and creatives, and send your start date and joining details by email and WhatsApp."
      )
    );
  }

  if (bookingUrl && instalmentNumber === 1) {
    lines.push(
      paragraph(
        sessionCount > 1
          ? `Your next step is to book your sessions with Precious. Your audit includes ${sessionCount} sessions: book the first now and use the same link for the second.`
          : "Your next step is to pick a time for your session with Precious."
      )
    );
    lines.push(cta(bookingUrl, sessionCount > 1 ? "Book your sessions" : "Book your session"));
  } else if (!setupUrl) {
    lines.push(cta(programmeUrl, "Go to my dashboard"));
  }

  if (setupUrl) {
    lines.push(
      paragraph(
        "Your dashboard is ready too. It holds your sessions, your Brand Vault and everything Precious delivers. Set a password to open it."
      )
    );
    lines.push(cta(setupUrl, "Set up your dashboard"));
  }

  lines.push(paragraph("Here's to the version of you that's impossible to ignore.<br />The Ourtalento team"));

  await sendMail({
    to: email,
    subject,
    html: emailShell({ preheader: subject, children: lines.join("") }),
    channel: "default",
  });
}

function consultingEmail(firstName: string, lines: string[], action?: { href: string; label: string }) {
  return [
    `<p style="margin:0 0 16px;">Hi ${escapeHtml(firstName || "there")},</p>`,
    ...lines.map((line) => paragraph(line)),
    action ? cta(action.href, action.label) : "",
    paragraph("Here's to the version of you that's impossible to ignore.<br />The Ourtalento team"),
  ].join("");
}

export async function sendAuditCompletedEmail({
  email,
  firstName,
  creditDeadline,
  vaultUrl,
  brandBuildUrl,
  sprintDiscount = null,
}: {
  email: string;
  firstName: string;
  creditDeadline: Date | null;
  vaultUrl: string;
  brandBuildUrl: string;
  /** A finished Brand Sprint: what comes off Brand Build, e.g. "₦20,000". */
  sprintDiscount?: string | null;
}) {
  if (sprintDiscount) {
    const subject = "You've finished your Brand Sprint";
    await sendMail({
      to: email,
      subject,
      html: emailShell({
        preheader: subject,
        children:
          consultingEmail(firstName, [
            "Well done on finishing your Brand Sprint. Your work is waiting in your Brand Vault.",
            `Ready for more? Continue your brand development one-on-one in Brand Build, with <strong>${escapeHtml(sprintDiscount)} off</strong>. Or join the Growth Circle for continued guidance, community and accountability as you put it all to work.`,
          ], { href: vaultUrl, label: "Open my Brand Vault" }) + cta(brandBuildUrl, "Start Brand Build"),
      }),
    });
    return;
  }
  if (!creditDeadline) return;
  const subject = "Your Brand Audit is complete";
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children:
        consultingEmail(firstName, [
          "Thank you for your Brand Audit. Your audit and your next 3 steps are waiting in your Brand Vault.",
          `Ready to build on it? Your audit fee counts in full toward Brand Build until <strong>${formatLagosDate(creditDeadline)}</strong>.`,
        ], { href: vaultUrl, label: "Open my Brand Vault" }) + cta(brandBuildUrl, "Start Brand Build"),
    }),
  });
}

export async function sendDeliverableAddedEmail({
  email,
  firstName,
  title,
  vaultUrl,
}: {
  email: string;
  firstName: string;
  title: string;
  vaultUrl: string;
}) {
  const subject = `New in your Brand Vault: ${title}`;
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(firstName, [
        `Precious has added <strong>${escapeHtml(title)}</strong> to your Brand Vault.`,
      ], { href: vaultUrl, label: "View it now" }),
    }),
  });
}

export async function sendCheckInReplyEmail({
  email,
  firstName,
  week,
  checkInsUrl,
}: {
  email: string;
  firstName: string;
  week: number;
  checkInsUrl: string;
}) {
  const subject = `Precious replied to your week ${week} check-in`;
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(firstName, [
        `You've got a reply on your week ${week} check-in. Keep the momentum going.`,
      ], { href: checkInsUrl, label: "Read the reply" }),
    }),
  });
}

export async function sendInstalmentReminderEmail({
  email,
  firstName,
  amount,
  currency = "NGN",
  dueAt,
  overdue,
  payUrl,
  instalmentNumber = 2,
  totalInstalments = 2,
}: {
  email: string;
  firstName: string;
  amount: number;
  currency?: OfferCurrency;
  dueAt: Date;
  overdue: boolean;
  payUrl: string;
  instalmentNumber?: number;
  totalInstalments?: number;
}) {
  const which = `instalment ${instalmentNumber} of ${totalInstalments}`;
  const subject = overdue
    ? "Your Brand Build instalment is overdue"
    : `Your Brand Build ${which} is due soon`;
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(firstName, [
        overdue
          ? `Your Brand Build ${which}, <strong>${formatOfferMoney(amount, currency)}</strong>, was due on ${formatLagosDate(dueAt)}. Your programme continues once it's paid.`
          : `Your Brand Build ${which}, <strong>${formatOfferMoney(amount, currency)}</strong>, is due by <strong>${formatLagosDate(dueAt)}</strong>. Paying on time keeps your programme moving without a pause.`,
      ], { href: payUrl, label: `Pay instalment ${instalmentNumber}` }),
    }),
  });
}

export async function sendAuditCreditExpiringEmail({
  email,
  firstName,
  deadline,
  brandBuildUrl,
  credit,
  currency = "NGN",
}: {
  email: string;
  firstName: string;
  deadline: Date;
  brandBuildUrl: string;
  /** The audit fee being credited. */
  credit: number;
  currency?: OfferCurrency;
}) {
  const subject = `Your ${formatOfferMoney(credit, currency)} Brand Build credit expires soon`;
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(firstName, [
        `Your Brand Audit fee still counts in full toward Brand Build, but only until <strong>${formatLagosDate(deadline)}</strong>.`,
        "Six weeks from now, you could have a brand that works for you.",
      ], { href: brandBuildUrl, label: "Start Brand Build" }),
    }),
  });
}

export async function sendCircleWelcomeEmail({
  email,
  firstName,
  renewal,
  accessEndsAt,
  circleUrl,
  setupUrl = null,
}: {
  email: string;
  firstName: string;
  renewal: boolean;
  accessEndsAt: Date | null;
  circleUrl: string;
  /** For members who paid without an account: where they set their password. */
  setupUrl?: string | null;
}) {
  const subject = renewal ? "Your Growth Circle membership is renewed" : "Welcome to the Growth Circle";
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(firstName, [
        renewal
          ? "Thanks for staying in the room. Your Growth Circle membership is renewed."
          : "You're in. The Growth Circle is where greatness stays locked: monthly practical training, personal development, group consultations, accountability and opportunities, with people who are building too.",
        accessEndsAt ? `Your access runs until <strong>${formatLagosDate(accessEndsAt)}</strong>.` : "",
        renewal ? "" : "Start by introducing yourself and sharing one goal for this month.",
        setupUrl ? "First, set a password for your Ourtalento dashboard. That's where the Circle lives." : "",
      ].filter(Boolean), setupUrl ? { href: setupUrl, label: "Set up your dashboard" } : { href: circleUrl, label: "Enter the Circle" }),
    }),
  });
}

export async function sendCircleRenewalReminderEmail({
  email,
  firstName,
  accessEndsAt,
  expired,
  renewUrl,
  currency = "NGN",
}: {
  email: string;
  firstName: string;
  accessEndsAt: Date;
  expired: boolean;
  renewUrl: string;
  currency?: OfferCurrency;
}) {
  const subject = expired ? "Your Growth Circle access has ended" : "Your Growth Circle membership renews soon";
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(firstName, [
        expired
          ? `Your Growth Circle month ended on ${formatLagosDate(accessEndsAt)}. You keep access until <strong>${formatLagosDate(accessClosesAt(accessEndsAt))}</strong>. Renew before then to keep your place, tasks and calls.`
          : `Your Growth Circle access runs until <strong>${formatLagosDate(accessEndsAt)}</strong>. Renew for ${formatOfferMoney(getOfferPrice("growth_circle", currency), currency)} to keep your place.`,
      ], { href: renewUrl, label: "Renew membership" }),
    }),
  });
}

export async function sendAccountSetupEmail({
  email,
  firstName,
  setupUrl,
}: {
  email: string;
  firstName: string;
  setupUrl: string;
}) {
  const subject = "Set up your Ourtalento dashboard";
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(
        firstName,
        [
          "Here's your link to set up your Ourtalento dashboard. Choose a password and you're in.",
          "The link works for 30 days. If it runs out, ask for a new one from the login page.",
        ],
        { href: setupUrl, label: "Set up your dashboard" }
      ),
    }),
  });
}

export async function sendManualPaymentRequestEmail({
  to,
  clientName,
  clientEmail,
  clientPhone,
  offerName,
  amount,
  reference,
  reviewUrl,
}: {
  to: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  offerName: string;
  amount: number;
  reference: string;
  reviewUrl: string;
}) {
  const subject = `Manual payment request: ${offerName}`;
  await sendMail({
    to,
    subject,
    html: emailShell({
      preheader: subject,
      children: [
        paragraph(
          `<strong>${escapeHtml(clientName)}</strong> chose to pay manually for <strong>${escapeHtml(offerName)}</strong> (${NGN_FORMAT.format(amount)}).`
        ),
        paragraph(
          `Email: ${escapeHtml(clientEmail)}<br />WhatsApp: ${escapeHtml(clientPhone || "not given")}<br />Reference: ${escapeHtml(reference)}`
        ),
        paragraph("They've been sent to WhatsApp. Once the money arrives, confirm it in the coach portal and they'll get their receipt, booking link and dashboard setup link."),
        cta(reviewUrl, "Review manual payments"),
      ].join(""),
    }),
  });
}

/** An admin added someone to the team: a link to choose their password. */
export async function sendStaffInviteEmail({
  email,
  firstName,
  roleLabel,
  setupUrl,
}: {
  email: string;
  firstName: string;
  roleLabel: string;
  setupUrl: string;
}) {
  const subject = `You're on the Ourtalento team as ${roleLabel.toLowerCase()}`;
  await sendMail({
    to: email,
    subject,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(
        firstName,
        [
          `You've been added to Ourtalento as ${roleLabel.toLowerCase()}. Choose a password to open your dashboard.`,
          "Use the same email and password on the website (ourtalento.com/coach/login) and in the Ourtalento app.",
          "The link works for 30 days. If it runs out, ask the admin to send a new one.",
        ],
        { href: setupUrl, label: "Choose my password" }
      ),
    }),
  });
}

/**
 * A member finished the Brand Doctor checkup: their answers, for the Brand
 * Doctor inbox. Sent from that mailbox, with replies going to the member.
 */
export async function sendBrandDoctorTeamEmail({
  to,
  member,
  answers,
}: {
  to: string;
  member: { name: string; email: string };
  answers: { prompt: string; answer: string }[];
}) {
  const subject = `Brand Doctor: ${member.name} finished the checkup`;
  const rows = answers
    .map(
      (a) =>
        `<p style="margin:0 0 4px;color:#8a8780;font-size:13px">${escapeHtml(a.prompt)}</p><p style="margin:0 0 16px;font-size:15px">${escapeHtml(a.answer)}</p>`
    )
    .join("");
  await sendMail({
    to,
    subject,
    channel: "doctor",
    replyTo: member.email,
    html: emailShell({
      preheader: subject,
      children: `<p style="margin:0 0 16px;font-size:15px">${escapeHtml(member.name)} (${escapeHtml(member.email)}) answered the Brand Doctor checkup in the app. They can book a free call next.</p>${rows}<p style="margin:16px 0 0;font-size:13px;color:#8a8780">See every checkup in the team portal under Brand Doctor.</p>`,
    }),
  });
}

/** Tells the member their checkup arrived. Sent from the Brand Doctor mailbox, so their reply lands there. */
export async function sendBrandDoctorMemberEmail({
  email,
  firstName,
  replyTo,
  freeCall,
}: {
  email: string;
  firstName: string;
  replyTo: string;
  freeCall: boolean;
}) {
  const subject = "We got your Brand Doctor checkup";
  await sendMail({
    to: email,
    subject,
    channel: "doctor",
    replyTo,
    html: emailShell({
      preheader: subject,
      children: consultingEmail(firstName, [
        "Thanks for taking the Brand Doctor checkup. The team has your answers.",
        freeCall
          ? "Your next step is a free 30-minute call, where a mentor goes through your answers with you. Book it from the Ourtalento app."
          : "We'll look at your answers and be in touch.",
        "Questions about your brand? Reply to this email and the Brand Doctor team will get back to you.",
      ]),
    }),
  });
}

/** A member wrote to support. Sent to each support person (one per burst of messages). */
export async function sendSupportMessageEmail({
  to,
  agentName,
  memberName,
  memberEmail,
  preview,
  conversationId,
}: {
  to: string;
  agentName: string;
  memberName: string;
  memberEmail: string;
  preview: string;
  conversationId: string;
}) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.ourtalento.com").replace(/\/+$/, "");
  const link = `${site}/coach/support?chat=${encodeURIComponent(conversationId)}`;
  await sendMail({
    to,
    subject: `New support message from ${memberName}`,
    html: emailShell({
      preheader: `${memberName}: ${preview.slice(0, 80)}`,
      children: `
        <h2 style="margin:0 0 12px;font-size:22px;">New support message</h2>
        <p style="margin:0 0 8px;">Hi ${escapeHtml(agentName)}, ${escapeHtml(memberName)}${memberEmail ? ` (${escapeHtml(memberEmail)})` : ""} sent a message in the app:</p>
        <p style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #E8A33D;background:#faf6ef;white-space:pre-wrap;">${escapeHtml(preview)}</p>
        <p style="margin:0 0 16px;"><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#E8A33D;color:#111;text-decoration:none;font-weight:600;">Reply in the support inbox</a></p>
        <p style="margin:0;color:#666;font-size:13px;">You can also reply from the Ourtalento app: Team, then Support.</p>
      `,
    }),
    channel: "support",
  });
}

export type BookingEmailEvent = "booked" | "moved" | "cancelled" | "reminder";

const BOOKING_SUBJECT: Record<BookingEmailEvent, (call: string, day: string) => string> = {
  booked: (call, day) => `Booked: your ${call} on ${day}`,
  moved: (call, day) => `Moved: your ${call} is now on ${day}`,
  cancelled: (call, day) => `Cancelled: your ${call} on ${day}`,
  reminder: (call, day) => `Reminder: your ${call} is today, ${day}`,
};

function lagosClock(date: Date) {
  return date.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
}

/** To the member: a call booked, moved, cancelled, or today. Booked and moved ones carry a calendar invite. */
export async function sendBookingConfirmedEmail({
  email,
  firstName,
  callName,
  withName,
  startsAt,
  minutes,
  meetingUrl,
  event = "booked",
  reason,
  invite,
}: {
  email: string;
  firstName: string;
  callName: string;
  withName?: string;
  startsAt: Date;
  minutes?: number | null;
  meetingUrl?: string;
  event?: BookingEmailEvent;
  reason?: string;
  /** The .ics text, attached so it lands in their calendar. */
  invite?: string;
}) {
  const day = formatLagosDate(startsAt);
  const time = lagosClock(startsAt);
  const subject = BOOKING_SUBJECT[event](callName, day);
  const lead: Record<BookingEmailEvent, string> = {
    booked: `Your ${escapeHtml(callName)}${withName ? ` with ${escapeHtml(withName)}` : ""} is confirmed.`,
    moved: `Your ${escapeHtml(callName)}${withName ? ` with ${escapeHtml(withName)}` : ""} has moved to a new time.`,
    cancelled: `Your ${escapeHtml(callName)}${withName ? ` with ${escapeHtml(withName)}` : ""} has been cancelled.`,
    reminder: `A reminder: your ${escapeHtml(callName)}${withName ? ` with ${escapeHtml(withName)}` : ""} is today.`,
  };
  const live = event !== "cancelled";
  await sendMail({
    to: email,
    subject,
    attachments: invite ? [{ filename: "ourtalento-call.ics", content: invite, contentType: "text/calendar; charset=utf-8" }] : undefined,
    html: newsletterEmailShell({
      preheader: `${day} at ${time} (Lagos time).`,
      subject,
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
        ${paragraph(lead[event])}
        ${reason ? paragraph(`Reason: ${escapeHtml(reason)}`) : ""}
        ${dashedList([
          `Day: ${escapeHtml(day)}`,
          `Time: ${escapeHtml(time)} (Lagos time)`,
          ...(minutes ? [`Length: ${minutes} minutes`] : []),
          ...(live
            ? [meetingUrl ? `Join: <a href="${escapeHtml(meetingUrl)}" style="color:#252525;font-weight:700;">${escapeHtml(meetingUrl)}</a>` : "Join: the link will be in the Ourtalento app under Sessions"]
            : []),
        ])}
        ${
          live
            ? paragraph(
                event === "reminder"
                  ? "Come with your questions and anything you've been stuck on."
                  : "The calendar invite is attached. Need to move it? Open the Ourtalento app, go to Sessions, and pick another time."
              )
            : paragraph("You can book a new time in the Ourtalento app, under Sessions.")
        }
        ${paragraph("See you soon,<br />The Ourtalento team")}
      `,
    }),
  });
}

/** To the host, admins and lead coaches: someone booked, moved or cancelled a call. */
export async function sendTeamBookingEmail({
  email,
  firstName,
  event,
  memberName,
  memberEmail,
  callName,
  hostName,
  startsAt,
  minutes,
  free,
  notes,
  reason,
  manageUrl,
  forHost,
  invite,
}: {
  email: string;
  firstName: string;
  event: Exclude<BookingEmailEvent, "reminder"> | "reminder";
  memberName: string;
  memberEmail: string;
  callName: string;
  hostName: string;
  startsAt: Date;
  minutes: number;
  free: boolean;
  notes?: string;
  reason?: string;
  manageUrl: string;
  /** The host's own copy: "with you". */
  forHost: boolean;
  invite?: string;
}) {
  const day = formatLagosDate(startsAt);
  const time = lagosClock(startsAt);
  const withWhom = forHost ? " with you" : ` with ${hostName}`;
  // Moves and cancellations can come from the member or the team, so the subject doesn't say who.
  const subject =
    event === "reminder"
      ? `Today: ${callName} with ${memberName} at ${time}`
      : event === "booked"
        ? `${memberName} booked a ${callName}${withWhom}`
        : `${event === "moved" ? "Moved" : "Cancelled"}: ${memberName}’s ${callName}${withWhom}`;
  await sendMail({
    to: email,
    subject,
    attachments: invite ? [{ filename: "ourtalento-call.ics", content: invite, contentType: "text/calendar; charset=utf-8" }] : undefined,
    html: newsletterEmailShell({
      preheader: `${day} at ${time} (Lagos time).`,
      subject,
      children: `
        ${paragraph(`Hi ${escapeHtml(firstName || "there")},`)}
        ${paragraph(escapeHtml(subject) + ".")}
        ${dashedList([
          `Member: ${escapeHtml(memberName)} (${escapeHtml(memberEmail)})`,
          `Call: ${escapeHtml(callName)}${free ? " · free" : ""}`,
          ...(forHost ? [] : [`Host: ${escapeHtml(hostName)}`]),
          `Day: ${escapeHtml(day)}`,
          `Time: ${escapeHtml(time)} (Lagos time) · ${minutes} minutes`,
          ...(notes ? [`They want to cover: ${escapeHtml(notes)}`] : []),
          ...(reason ? [`Reason: ${escapeHtml(reason)}`] : []),
        ])}
        ${cta(manageUrl, "Open the booking")}
      `,
    }),
  });
}
