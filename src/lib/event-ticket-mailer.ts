import nodemailer from "nodemailer";

function getGrowthEnv(key: string) {
  return process.env[`SMTP_GROWTH_${key}`] ?? process.env[`SMTP_${key}`];
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatNaira(amount: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export async function sendPersonalBrandingWorkshopTicketEmail({
  email,
  userName,
  phoneNumber,
  ticketId,
  amountPaid,
  eventName,
  eventDate,
  qrCodePng,
}: {
  email: string;
  userName: string;
  phoneNumber: string;
  ticketId: string;
  amountPaid: number;
  eventName: string;
  eventDate: string;
  qrCodePng: Buffer;
}) {
  const host = getGrowthEnv("HOST");
  const port = Number(getGrowthEnv("PORT") || 587);
  const user = getGrowthEnv("USER");
  const pass = getGrowthEnv("PASS");

  if (!host || !user || !pass) {
    throw new Error("Mail service is not configured.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const from =
    getGrowthEnv("FROM") ??
    process.env.MAIL_FROM ??
    "Talento <no-reply@talento.local>";
  const safeName = escapeHtml(userName);
  const safeEmail = escapeHtml(email);
  const safePhone = escapeHtml(phoneNumber);
  const safeTicketId = escapeHtml(ticketId);
  const safeEventName = escapeHtml(eventName);
  const safeEventDate = escapeHtml(eventDate);
  const amount = escapeHtml(formatNaira(amountPaid));
  const calendlyUrl =
    process.env.NEXT_PUBLIC_CALENDLY_URL ?? "https://calendly.com/";
  const qrCid = `ticket-${ticketId.toLowerCase()}@ourtalento`;

  const html = `
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your ${safeEventName} ticket is confirmed.</div>
    <div style="margin:0;padding:0;background:#f7f1eb;font-family:Arial,Helvetica,sans-serif;color:#252525;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f1eb;padding:28px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fffaf5;border:1px solid #eadfd4;border-radius:20px;overflow:hidden;">
              <tr>
                <td style="padding:30px 28px 18px;background:#252525;color:#ffffff;">
                  <div style="font-size:11px;font-weight:700;letter-spacing:4px;text-transform:uppercase;color:#d7cec4;">Ourtalento</div>
                  <h1 style="margin:10px 0 0;font-size:28px;line-height:1.15;">Your workshop ticket is confirmed.</h1>
                </td>
              </tr>
              <tr>
                <td style="padding:30px 28px;font-size:15px;line-height:1.7;">
                  <p style="margin:0 0 16px;">Hi ${safeName},</p>
                  <p style="margin:0 0 16px;font-weight:700;">Thank you! You've successfully paid for The Personal Branding Workshop.</p>
                  <p style="margin:0 0 22px;">Keep this email and present the QR code below when you arrive. Your ticket ID can also be used to find your registration.</p>

                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:0 0 24px;border:1px solid #eadfd4;border-radius:14px;overflow:hidden;">
                    <tr><td style="padding:11px 14px;background:#f7f1eb;font-weight:700;width:38%;">Ticket ID</td><td style="padding:11px 14px;">${safeTicketId}</td></tr>
                    <tr><td style="padding:11px 14px;background:#f7f1eb;font-weight:700;">Name</td><td style="padding:11px 14px;">${safeName}</td></tr>
                    <tr><td style="padding:11px 14px;background:#f7f1eb;font-weight:700;">Email</td><td style="padding:11px 14px;">${safeEmail}</td></tr>
                    <tr><td style="padding:11px 14px;background:#f7f1eb;font-weight:700;">Phone</td><td style="padding:11px 14px;">${safePhone}</td></tr>
                    <tr><td style="padding:11px 14px;background:#f7f1eb;font-weight:700;">Amount paid</td><td style="padding:11px 14px;">${amount}</td></tr>
                    <tr><td style="padding:11px 14px;background:#f7f1eb;font-weight:700;">Event</td><td style="padding:11px 14px;">${safeEventName}</td></tr>
                    <tr><td style="padding:11px 14px;background:#f7f1eb;font-weight:700;">Event date</td><td style="padding:11px 14px;">${safeEventDate}</td></tr>
                  </table>

                  <div style="text-align:center;margin:24px 0 10px;">
                    <img src="cid:${qrCid}" width="280" height="280" alt="${safeEventName} ticket QR code" style="display:inline-block;width:280px;max-width:100%;height:auto;border:12px solid #ffffff;border-radius:12px;" />
                    <p style="margin:10px 0 0;font-size:12px;color:#666666;">Scan to identify ticket ${safeTicketId}</p>
                  </div>

                  <p style="margin:22px 0 0;">Bring your smartphone and any existing social-media/profile information you want to work on.</p>
                </td>
              </tr>
              <tr>
                <td style="padding:0 24px 24px;">
                  <div style="background:#202124;color:#f8f8f8;border-radius:18px;padding:22px;">
                    <p style="margin:0 0 12px;font-size:14px;"><strong>Book an Appointment</strong><br />Need assistance? Schedule a convenient time to connect with the Ourtalento team. <a href="${calendlyUrl}" style="color:#9fc3ff;">Click here</a> to book an appointment.</p>
                    <p style="margin:18px 0 0;font-size:18px;font-weight:700;">Ourtalento Support Team</p>
                    <p style="margin:6px 0 0;font-size:14px;line-height:1.55;">Raise a Issue: support@ourtalento.com<br />Send a Request: contact@ourtalento.com<br />Website: ourtalento.com</p>
                    <p style="margin:18px 0 0;font-size:14px;font-weight:700;line-height:1.45;">Our Purpose: To help young people find their path and fulfil purpose.</p>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;

  await transporter.sendMail({
    from,
    to: email,
    subject: `Your ticket for ${eventName}`,
    html,
    attachments: [
      {
        filename: `${ticketId}.png`,
        content: qrCodePng,
        contentType: "image/png",
        cid: qrCid,
        contentDisposition: "inline",
      },
    ],
  });
}
