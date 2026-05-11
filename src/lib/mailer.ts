import nodemailer from "nodemailer";

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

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

async function sendMail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  const transporter = getTransporter();

  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? "Talento <no-reply@talento.local>",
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
