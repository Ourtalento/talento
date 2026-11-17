import { GET, POST } from "../../src/app/api/admin/accountability-registrations/date-change/route";
import { sendAccountabilityWorkshopDateChangeEmail } from "../../src/lib/mailer";
import { requireAdminUser } from "../../src/lib/server-auth";
import { AccountabilityRegistration } from "../../src/models/AccountabilityRegistration";
import { disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/mailer", () => ({
  sendAccountabilityWorkshopDateChangeEmail: jest.fn(),
}));
jest.mock("../../src/lib/server-auth", () => ({ requireAdminUser: jest.fn() }));

const sendMock = jest.mocked(sendAccountabilityWorkshopDateChangeEmail);
const adminMock = jest.mocked(requireAdminUser);

const BEFORE_CHANGE = new Date("2026-11-15T10:00:00+01:00");
const AFTER_CHANGE = new Date("2026-11-17T18:00:00+01:00");

function registrant(email: string, confirmationEmailSentAt: Date | null) {
  return AccountabilityRegistration.create({
    name: `Ada ${email}`,
    phone: "+2348012345678",
    email,
    occupation: "Designer",
    confirmationEmailSentAt,
  });
}

beforeEach(async () => {
  await resetDatabase();
  jest.resetAllMocks();
  adminMock.mockResolvedValue({ role: "admin" } as never);
  sendMock.mockResolvedValue(undefined);
});
afterAll(disconnectDatabase);

test("emails only people who were told 20 November, once each", async () => {
  await registrant("early1@example.com", BEFORE_CHANGE);
  await registrant("early2@example.com", BEFORE_CHANGE);
  await registrant("late@example.com", AFTER_CHANGE);
  await registrant("unconfirmed@example.com", null);

  expect((await (await GET()).json()).data).toEqual({ pending: 2, sent: 0 });

  const first = await (await POST()).json();
  expect(first.data).toMatchObject({ sent: 2, failed: 0, remaining: 0 });
  expect(sendMock.mock.calls.map(([args]) => args.email).sort()).toEqual([
    "early1@example.com",
    "early2@example.com",
  ]);
  expect(sendMock.mock.calls[0][0].firstName).toBe("Ada");

  const second = await (await POST()).json();
  expect(second.data).toMatchObject({ sent: 0, remaining: 0 });
  expect(sendMock).toHaveBeenCalledTimes(2);
  expect((await (await GET()).json()).data).toEqual({ pending: 0, sent: 2 });
});

test("a failed send stays pending so it can be retried", async () => {
  await registrant("early@example.com", BEFORE_CHANGE);
  sendMock.mockRejectedValueOnce(new Error("SMTP down"));

  const first = await (await POST()).json();
  expect(first.data).toMatchObject({ sent: 0, failed: 1, remaining: 1 });

  const retry = await (await POST()).json();
  expect(retry.data).toMatchObject({ sent: 1, failed: 0, remaining: 0 });
});

test("requires an admin", async () => {
  adminMock.mockRejectedValue(new Error("Unauthorized"));
  expect((await POST()).status).toBe(401);
  expect(sendMock).not.toHaveBeenCalled();
});
