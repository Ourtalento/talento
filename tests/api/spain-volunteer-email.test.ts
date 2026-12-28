const sendMailMock = jest.fn().mockResolvedValue(undefined);
jest.mock("nodemailer", () => ({ createTransport: () => ({ sendMail: sendMailMock }) }));

import { sendSpainVolunteerEmail } from "../../src/lib/mailer";

beforeAll(() => {
  for (const prefix of ["SMTP", "SMTP_SUPPORT"]) {
    process.env[`${prefix}_HOST`] = "smtp.test";
    process.env[`${prefix}_USER`] = "user";
    process.env[`${prefix}_PASS`] = "pass";
  }
});

test("volunteer applications go to the Spain inbox, and the applicant's replies do too", async () => {
  await sendSpainVolunteerEmail({
    fullName: "Ana García",
    email: "ana@example.com",
    phone: "+34 600 000 000",
    city: "Madrid",
    role: "Social media & content creator",
    spanish: "Native",
    about: "Hi",
    cv: { filename: "CV-Ana.pdf", content: "JVBERg==", contentType: "application/pdf" },
  });

  const sent = sendMailMock.mock.calls.map(([mail]) => mail);
  const application = sent.find((mail) => String(mail.subject).startsWith("Spain volunteer application"));
  const confirmation = sent.find((mail) => mail.to === "ana@example.com");

  expect(application.to).toBe("spain@ourtalento.com");
  expect(application.replyTo).toBe("ana@example.com");
  expect(application.attachments[0].filename).toBe("CV-Ana.pdf");
  expect(confirmation.replyTo).toBe("spain@ourtalento.com");
});
