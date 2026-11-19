import { GET, POST } from "../../src/app/api/admin/accountability-registrations/reminders/route";
import { POST as sendBatch } from "../../src/app/api/admin/accountability-registrations/reminders/[id]/send/route";
import { sendAccountabilityReminderEmail } from "../../src/lib/mailer";
import { requireAdminUser } from "../../src/lib/server-auth";
import { AccountabilityRegistration } from "../../src/models/AccountabilityRegistration";
import { disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/mailer", () => ({ sendAccountabilityReminderEmail: jest.fn() }));
jest.mock("../../src/lib/server-auth", () => ({ requireAdminUser: jest.fn() }));

const sendMock = jest.mocked(sendAccountabilityReminderEmail);
const adminMock = jest.mocked(requireAdminUser);

const form = {
  subject: "Join the group, [recipient's name]",
  message: "Hi [recipient's name],\n\nPlease join here.\n\n{button}\n\nIfeanyi",
  ctaLabel: "Join the WhatsApp group",
  ctaUrl: "https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e",
};

const create = (body: Record<string, unknown>) =>
  POST(jsonRequest("/api/admin/accountability-registrations/reminders", "POST", body));
const send = (id: string) =>
  sendBatch(new Request("http://localhost/x", { method: "POST" }), { params: Promise.resolve({ id }) });

async function registrants(...emails: string[]) {
  for (const email of emails) {
    await AccountabilityRegistration.create({ name: `Ngozi ${email}`, phone: "+2348012345678", email, occupation: "Student" });
  }
}

beforeEach(async () => {
  await resetDatabase();
  jest.resetAllMocks();
  adminMock.mockResolvedValue({ role: "admin", email: "admin@ourtalento.com", firstName: "Precious" } as never);
  sendMock.mockResolvedValue(undefined);
});
afterAll(disconnectDatabase);

test("sends the admin's message to every registrant once", async () => {
  await registrants("a@example.com", "b@example.com", "c@example.com");

  const created = await create(form);
  expect(created.status).toBe(201);
  const { reminderId } = (await created.json()).data;

  const first = await (await send(reminderId)).json();
  expect(first.data).toMatchObject({ sent: 3, failed: 0, remaining: 0, sentTotal: 3, total: 3 });
  expect(sendMock.mock.calls.map(([args]) => args.email).sort()).toEqual([
    "a@example.com",
    "b@example.com",
    "c@example.com",
  ]);
  expect(sendMock.mock.calls[0][0]).toMatchObject({ firstName: "Ngozi", ...form });

  // Clicking send again, or a late batch, reaches nobody twice.
  await send(reminderId);
  expect(sendMock).toHaveBeenCalledTimes(3);

  const history = (await (await GET()).json()).data;
  expect(history.recipients).toBe(3);
  expect(history.reminders[0]).toMatchObject({ subject: form.subject, sent: 3, total: 3 });
});

test("failed sends are retried by Resume", async () => {
  await registrants("a@example.com", "b@example.com");
  sendMock.mockRejectedValueOnce(new Error("SMTP down"));
  const { reminderId } = (await (await create(form)).json()).data;

  expect((await (await send(reminderId)).json()).data).toMatchObject({ sent: 1, failed: 1, remaining: 1 });
  expect((await (await send(reminderId)).json()).data).toMatchObject({ sent: 1, failed: 0, remaining: 0 });
  expect(sendMock).toHaveBeenCalledTimes(3);
});

test("a test send goes only to the admin and saves nothing", async () => {
  await registrants("a@example.com");
  const response = await create({ ...form, test: true });
  expect((await response.json()).data).toEqual({ test: true, sentTo: "admin@ourtalento.com" });
  expect(sendMock).toHaveBeenCalledTimes(1);
  expect(sendMock.mock.calls[0][0].email).toBe("admin@ourtalento.com");
  expect((await (await GET()).json()).data.reminders).toHaveLength(0);
});

test.each([
  [{ ...form, subject: "" }, "subject"],
  [{ ...form, message: "  " }, "message"],
  [{ ...form, ctaUrl: "" }, "both"],
  [{ ...form, ctaUrl: "javascript:alert(1)" }, "https://"],
])("rejects invalid input", async (body, text) => {
  const response = await create(body);
  expect(response.status).toBe(400);
  expect((await response.json()).message).toContain(text);
  expect(sendMock).not.toHaveBeenCalled();
});

test("admins only", async () => {
  adminMock.mockRejectedValue(new Error("Forbidden"));
  expect((await create(form)).status).toBe(403);
});
