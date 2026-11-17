const sendMailMock = jest.fn().mockResolvedValue(undefined);
jest.mock("nodemailer", () => ({ createTransport: () => ({ sendMail: sendMailMock }) }));

import {
  ACCOUNTABILITY_WHATSAPP_URL,
  sendAccountabilityWorkshopEmail,
  sendAccountabilityWorkshopWhatsappEmail,
} from "../../src/lib/mailer";

beforeAll(() => {
  process.env.SMTP_HOST = "smtp.test";
  process.env.SMTP_USER = "user";
  process.env.SMTP_PASS = "pass";
});

test("confirmation email links to the WhatsApp group", async () => {
  await sendAccountabilityWorkshopEmail({ email: "a@example.com", firstName: "Ada" });
  const { html } = sendMailMock.mock.calls.at(-1)[0];
  expect(ACCOUNTABILITY_WHATSAPP_URL).toBe("https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e");
  expect(html).toContain(ACCOUNTABILITY_WHATSAPP_URL);
  expect(html).not.toContain("You’ll be added to a WhatsApp group");
});

test("WhatsApp group email uses the coordinator's message", async () => {
  await sendAccountabilityWorkshopWhatsappEmail({ email: "a@example.com", firstName: "Ada" });
  const { html, subject } = sendMailMock.mock.calls.at(-1)[0];
  expect(subject).toBe("Accountability Workshop: join the WhatsApp group");
  expect(html).toContain("Hi Ada,");
  expect(html).toContain("Reflect on the outcome of the goal you've written to Precious Evans.");
  expect(html).toContain(ACCOUNTABILITY_WHATSAPP_URL);
  expect(html).toContain("Ifeanyi Paulonowu<br />Community Coordinator, Ourtalento.");
});
