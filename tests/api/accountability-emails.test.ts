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

import { renderCustomMessage, sendAccountabilityReminderEmail } from "../../src/lib/mailer";

describe("custom reminder email", () => {
  const message = "Hi [recipient's name],\n\nYou made your tea go cold.\nJoin: https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e\n\n{button}\n\nWith love,\nIfeanyi";
  const button = { label: "Join the WhatsApp group", url: "https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e" };

  test("personalises, keeps line breaks, links URLs and places the button", () => {
    const html = renderCustomMessage(message, "Ada", button);
    expect(html).toContain("Hi Ada,");
    expect(html).toContain("You made your tea go cold.<br />Join: <a href=\"https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e\">");
    expect(html.indexOf("Join the WhatsApp group")).toBeLessThan(html.indexOf("With love,"));
    expect(html).not.toContain("{button}");
  });

  test("puts the button at the end when {button} is not used", () => {
    const html = renderCustomMessage("Hi {name}", "Ada", button);
    expect(html.indexOf("Hi Ada")).toBeLessThan(html.indexOf("Join the WhatsApp group"));
  });

  test("escapes HTML in the admin's text and the name", () => {
    const html = renderCustomMessage("<script>x</script> [recipient's name]", "<b>Bo</b>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;b&gt;Bo&lt;/b&gt;");
  });

  test("subject is personalised", async () => {
    await sendAccountabilityReminderEmail({ email: "a@example.com", firstName: "Ada", subject: "Hey {name}", message: "Hi" });
    expect(sendMailMock.mock.calls.at(-1)[0].subject).toBe("Hey Ada");
  });
});
