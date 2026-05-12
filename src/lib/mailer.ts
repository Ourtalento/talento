import nodemailer from "nodemailer";

type MailChannel = "default" | "welcome";

type SendMailInput = {
  to: string;
  subject: string;
  html: string;
  channel?: MailChannel;
};

function getEnvForChannel(channel: MailChannel, key: string) {
  if (channel === "welcome") {
    const scoped = process.env[`SMTP_WELCOME_${key}`];
    if (scoped) return scoped;
  }

  return process.env[`SMTP_${key}`];
}

function getTransporter(channel: MailChannel = "default") {
  const host = getEnvForChannel(channel, "HOST");
  const port = Number(getEnvForChannel(channel, "PORT") ?? 587);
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

async function sendMail({ to, subject, html, channel = "default" }: SendMailInput) {
  const transporter = getTransporter(channel);

  await transporter.sendMail({
    from: getFrom(channel),
    to,
    subject,
    html,
  });
}

export async function sendVerificationOtpEmail(email: string, otp: string) {
  await sendMail({
    to: email,
    subject: "Verify your Talento account",
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #252525;">
        <h2>Verify your email</h2>
        <p>Your Talento verification code is:</p>
        <p style="font-size: 28px; font-weight: 700; letter-spacing: 6px;">${otp}</p>
        <p>This code expires in 10 minutes.</p>
      </div>
    `,
  });
}

function emailShell({
  preheader,
  children,
}: {
  preheader: string;
  children: string;
}) {
  const calendlyUrl =
    process.env.NEXT_PUBLIC_CALENDLY_URL ?? "https://calendly.com/";

  return `
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
    <div style="margin:0;padding:0;background:#f7f1eb;font-family:Arial,Helvetica,sans-serif;color:#252525;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f1eb;padding:28px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fffaf5;border:1px solid #eadfd4;border-radius:20px;overflow:hidden;">
              <tr>
                <td style="padding:30px 28px 18px;background:#252525;color:#ffffff;">
                  <div style="font-size:11px;font-weight:700;letter-spacing:4px;text-transform:uppercase;color:#d7cec4;">Talento</div>
                  <h1 style="margin:10px 0 0;font-size:28px;line-height:1.15;">Welcome to the ecosystem.</h1>
                </td>
              </tr>
              <tr>
                <td style="padding:30px 28px;font-size:15px;line-height:1.7;">
                  ${children}
                </td>
              </tr>
              <tr>
                <td style="padding:0 24px 24px;">
                  <div style="background:#202124;color:#f8f8f8;border-radius:18px;padding:22px;">
                    <p style="margin:0 0 12px;font-size:14px;"><strong>Book an Appointment</strong><br />Need assistance? Schedule a convenient time to connect with the Talento team. <a href="${calendlyUrl}" style="color:#9fc3ff;">Click here</a> to book an appointment.</p>
                    <p style="margin:18px 0 0;font-size:18px;font-weight:700;">Talento Success Team</p>
                    <p style="margin:6px 0 0;font-size:14px;line-height:1.55;">
                      Raise a Ticket: support@talento.com<br />
                      Email: hello@talento.com<br />
                      Website: talento.com
                    </p>
                    <p style="margin:18px 0 0;font-size:14px;font-weight:700;line-height:1.45;">Our Purpose: To prepare people for opportunity and improve society through education.</p>
                    <p style="margin:18px 0 0;">
                      <a href="#" style="display:inline-block;margin-right:6px;background:#ffffff;color:#202124;text-decoration:none;font-weight:700;border-radius:5px;padding:8px 10px;">f</a>
                      <a href="#" style="display:inline-block;margin-right:6px;background:#ffffff;color:#202124;text-decoration:none;font-weight:700;border-radius:5px;padding:8px 10px;">ig</a>
                      <a href="#" style="display:inline-block;margin-right:6px;background:#ffffff;color:#202124;text-decoration:none;font-weight:700;border-radius:5px;padding:8px 10px;">x</a>
                      <a href="#" style="display:inline-block;margin-right:6px;background:#ffffff;color:#202124;text-decoration:none;font-weight:700;border-radius:5px;padding:8px 10px;">in</a>
                    </p>
                    <div style="margin-top:22px;height:48px;border-radius:14px;background:#0b3d5b;"></div>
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

function paragraph(text: string) {
  return `<p style="margin:0 0 16px;">${text}</p>`;
}

function cta(href: string, label: string) {
  return `<p style="margin:24px 0;"><a href="${href}" style="display:inline-block;background:#252525;color:#ffffff;text-decoration:none;border-radius:12px;padding:14px 18px;font-weight:700;">${label}</a></p>`;
}

function orderedList(items: string[]) {
  return `<ol style="margin:0 0 18px 20px;padding:0;">${items
    .map((item) => `<li style="margin:0 0 8px;">${item}</li>`)
    .join("")}</ol>`;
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
  const isNigeria = ["nigeria", "ng"].includes(country.trim().toLowerCase());
  const greeting = `<p style="margin:0 0 16px;">Hi ${firstName || "there"},</p>`;
  const signature = `${paragraph("Welcome to the ecosystem.")}${paragraph("Smile<br />Programs Manager, Talento")}`;

  if (program === "core" && isNigeria) {
    return {
      subject: "Your Talento application - here's what to do next.",
      html: emailShell({
        preheader: "Complete your Talento application.",
        children: `
          ${greeting}
          ${paragraph("Welcome to Talento.")}
          ${paragraph("We've received your sign-up for the Talento Core Programme - currently free for Nigerian undergraduates. We're glad you're here.")}
          ${paragraph("Before your spot can be considered, you need to complete your application. We review every application manually, and we select based on genuine readiness, self-awareness, and commitment - not grades or background.")}
          ${paragraph("Here's what to do right now:")}
          ${orderedList([
            "Log in to your Talento dashboard",
            "Complete your application in full - take your time and answer honestly",
            "Submit before the deadline - incomplete applications are not reviewed",
          ])}
          ${paragraph("A few things to know:<br />- Spots are competitive. We receive more applications than we can accept per cohort.<br />- Low-effort answers will not be considered. We can tell the difference.<br />- You will receive a response within 5-7 business days of submitting.")}
          ${cta(dashboardUrl, "Log in and complete your application")}
          ${paragraph("This is your first test of execution. Don't put it off.")}
          ${paragraph("We're rooting for you.")}
          ${paragraph("Smile<br />Programs Manager, Talento")}
        `,
      }),
    };
  }

  if (program === "core") {
    return {
      subject: "You're in. Here's what happens next.",
      html: emailShell({
        preheader: "Complete your Talento Core Programme payment.",
        children: `
          ${greeting}
          ${paragraph("Welcome to Talento.")}
          ${paragraph("You just took the first step toward building the clarity, skills, and income you've been working toward - and we're glad you're here.")}
          ${paragraph("You've signed up for the Talento Core Programme at $30. Your spot is not yet confirmed until payment is completed.")}
          ${paragraph("Here's what to do right now:")}
          ${orderedList([
            "Log in to your Talento dashboard",
            "Complete your payment to secure your cohort spot",
            "Watch your inbox for onboarding details once you're confirmed",
          ])}
          ${paragraph("Spots are limited per cohort, so don't wait.")}
          ${cta(dashboardUrl, "Log in and complete payment")}
          ${paragraph("If you run into any issues, reply to this email directly and we'll sort it out.")}
          ${signature}
        `,
      }),
    };
  }

  if (program === "private") {
    const ngn = isNigeria;
    return {
      subject: "You're in. Here's what happens next.",
      html: emailShell({
        preheader: "Complete your Talento Private Programme payment.",
        children: `
          ${greeting}
          ${paragraph("Welcome to Talento.")}
          ${paragraph(
            ngn
              ? "You've signed up for the Talento Private Programme - the more personalised path to building your brand, your skills, and your income. We're glad you chose to go deeper."
              : "You've signed up for the Talento Private Programme - the more personalised path. This is a serious commitment and we don't take that lightly."
          )}
          ${paragraph("Your cohort spot is reserved but not confirmed until payment is completed.")}
          ${paragraph("Here's what to do right now:")}
          ${orderedList([
            "Log in to your Talento dashboard",
            `Complete your payment of ${ngn ? "N200,000" : "$150"} (or choose the installment option) to lock in your spot`,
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

  const ngn = isNigeria;
  return {
    subject: "Your Strategy Session request - next steps.",
    html: emailShell({
      preheader: "Secure your Talento Elite Strategy Sessions.",
      children: `
        ${greeting}
        ${paragraph("Welcome to Talento.")}
        ${paragraph(
          ngn
            ? "You've taken a significant step - and I want to acknowledge that."
            : "You've expressed interest in the Talento Elite Strategy Sessions - private, one-on-one work on your personal brand. I'm glad you're here."
        )}
        ${paragraph(
          ngn
            ? "The Talento Elite Strategy Sessions are private, one-on-one work with me directly. No cohorts, no group sessions. Just focused, high-level strategic work built entirely around you."
            : "Before we go further, your spot needs to be secured."
        )}
        ${paragraph(ngn ? "Your engagement is reserved but not confirmed until payment is completed." : "Here's what to do right now:")}
        ${orderedList([
          "Log in to your Talento dashboard",
          `Complete your payment of ${ngn ? "N750,000" : "$500"} (or choose the installment option) to ${ngn ? "confirm your engagement" : "confirm your engagement"}`,
          ngn
            ? "Once payment is received, I will reach out to you personally to schedule your first session and align on where we're starting"
            : "Once payment is received, I'll be in touch personally to schedule your first session and discuss exactly where we're starting",
        ])}
        ${paragraph(ngn ? "From there, everything is built around your context - your brand, your goals, your market, your strategy." : "This is not a cohort experience. It's built entirely around you - so once you're confirmed, the first thing we do is align on your context, your goals, and the strategy we'll build together.")}
        ${cta(dashboardUrl, "Log in and complete payment")}
        ${paragraph("If you will prefer making a manual payment, please kindly respond to this email and I will provide you the details. Also, if you have any questions before completing payment, reply to this email and I'll respond directly.")}
        ${paragraph("I and the entire team will be looking forward to working with you.")}
        ${paragraph("Smile<br />Programs Manager, Talento")}
      `,
    }),
  };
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

export async function sendPasswordResetOtpEmail(email: string, otp: string) {
  await sendMail({
    to: email,
    subject: "Reset your Talento password",
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #252525;">
        <h2>Reset your password</h2>
        <p>Your password reset code is:</p>
        <p style="font-size: 28px; font-weight: 700; letter-spacing: 6px;">${otp}</p>
        <p>This code expires in 10 minutes.</p>
      </div>
    `,
  });
}

export async function sendOnboardingDecisionEmail({
  email,
  firstName,
  accepted,
}: {
  email: string;
  firstName: string;
  accepted: boolean;
}) {
  await sendMail({
    to: email,
    subject: accepted
      ? "Your Talento Core application has been accepted"
      : "Your Talento Core application update",
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #252525;">
        <h2>${accepted ? "Application accepted" : "Application update"}</h2>
        <p>Hi ${firstName || "there"},</p>
        ${
          accepted
            ? "<p>Your Talento Core Program application has been accepted. You now have access to your student dashboard.</p>"
            : "<p>Thank you for applying to the Talento Core Program. Your application was not selected at this time.</p>"
        }
        <p>Talento Team</p>
      </div>
    `,
  });
}
