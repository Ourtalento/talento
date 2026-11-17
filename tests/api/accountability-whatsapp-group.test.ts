import { GET, POST } from "../../src/app/api/admin/accountability-registrations/whatsapp-group/route";
import { POST as register } from "../../src/app/api/events/accountability-workshop/register/route";
import {
  sendAccountabilityWorkshopEmail,
  sendAccountabilityWorkshopWhatsappEmail,
} from "../../src/lib/mailer";
import { requireAdminUser } from "../../src/lib/server-auth";
import { AccountabilityRegistration } from "../../src/models/AccountabilityRegistration";
import { disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/mailer", () => ({
  sendAccountabilityWorkshopEmail: jest.fn(),
  sendAccountabilityWorkshopWhatsappEmail: jest.fn(),
}));
jest.mock("../../src/lib/server-auth", () => ({ requireAdminUser: jest.fn() }));

const whatsappMock = jest.mocked(sendAccountabilityWorkshopWhatsappEmail);
const confirmationMock = jest.mocked(sendAccountabilityWorkshopEmail);
const adminMock = jest.mocked(requireAdminUser);

function earlierRegistrant(email: string, confirmationEmailSentAt: Date | null = new Date()) {
  return AccountabilityRegistration.create({
    name: "Chidi Okafor",
    phone: "+2348012345678",
    email,
    occupation: "Student",
    confirmationEmailSentAt,
  });
}

beforeEach(async () => {
  await resetDatabase();
  await AccountabilityRegistration.init();
  jest.resetAllMocks();
  adminMock.mockResolvedValue({ role: "admin" } as never);
  whatsappMock.mockResolvedValue(undefined);
  confirmationMock.mockResolvedValue(undefined);
});
afterAll(disconnectDatabase);

test("sends the group link once to everyone whose confirmation lacked it", async () => {
  await earlierRegistrant("one@example.com");
  await earlierRegistrant("two@example.com");
  await earlierRegistrant("unconfirmed@example.com", null);

  // A new sign-up gets the link in the confirmation, so is skipped.
  const response = await register(
    new Request("http://localhost/api/events/accountability-workshop/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "New Person",
        phone: "+2348011111111",
        email: "new@example.com",
        occupation: "Designer",
      }),
    })
  );
  expect(response.status).toBe(201);

  expect((await (await GET()).json()).data).toEqual({ pending: 2, sent: 0 });

  const first = await (await POST()).json();
  expect(first.data).toMatchObject({ sent: 2, failed: 0, remaining: 0 });
  expect(whatsappMock.mock.calls.map(([args]) => args.email).sort()).toEqual([
    "one@example.com",
    "two@example.com",
  ]);
  expect(whatsappMock.mock.calls[0][0].firstName).toBe("Chidi");

  await POST();
  expect(whatsappMock).toHaveBeenCalledTimes(2);
});

test("failed sends are retried on the next click", async () => {
  await earlierRegistrant("one@example.com");
  whatsappMock.mockRejectedValueOnce(new Error("SMTP down"));

  expect((await (await POST()).json()).data).toMatchObject({ sent: 0, failed: 1, remaining: 1 });
  expect((await (await POST()).json()).data).toMatchObject({ sent: 1, remaining: 0 });
});
