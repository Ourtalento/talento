import { POST } from "../../src/app/api/events/accountability-workshop/register/route";
import { GET } from "../../src/app/api/admin/accountability-registrations/route";
import { AccountabilityRegistration } from "../../src/models/AccountabilityRegistration";
import { sendAccountabilityWorkshopEmail } from "../../src/lib/mailer";
import { requireAdminUser } from "../../src/lib/server-auth";
import { resetDatabase, disconnectDatabase } from "./helpers";

jest.mock("../../src/lib/mailer", () => ({ sendAccountabilityWorkshopEmail: jest.fn() }));
jest.mock("../../src/lib/server-auth", () => ({ requireAdminUser: jest.fn() }));
const sendEmail = jest.mocked(sendAccountabilityWorkshopEmail);
const admin = jest.mocked(requireAdminUser);
const details = { name: "Ada Okafor", phone: "+2348012345678", email: "ada@example.com", occupation: "Designer" };
const register = (data = details) => POST(new Request("http://localhost/api/events/accountability-workshop/register", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
}));

beforeEach(async () => {
  await resetDatabase();
  await AccountabilityRegistration.init();
  jest.resetAllMocks();
  sendEmail.mockResolvedValue(undefined);
});
afterAll(disconnectDatabase);

test("saves all fields, sends personalized confirmation and avoids duplicate registrations", async () => {
  expect((await register()).status).toBe(201);
  expect(await AccountabilityRegistration.findOne({ email: details.email }).lean()).toMatchObject(details);
  expect(sendEmail).toHaveBeenCalledWith({ email: details.email, firstName: "Ada" });
  expect((await register()).status).toBe(200);
  expect(await AccountabilityRegistration.countDocuments()).toBe(1);
  expect(sendEmail).toHaveBeenCalledTimes(1);
});

test("failed email preserves registration and can be retried", async () => {
  sendEmail.mockRejectedValueOnce(new Error("SMTP unavailable"));
  expect((await register()).status).toBe(503);
  expect(await AccountabilityRegistration.findOne({ email: details.email }).lean()).toMatchObject({ confirmationEmailSentAt: null });
  expect((await register()).status).toBe(201);
  expect(await AccountabilityRegistration.countDocuments()).toBe(1);
  expect(sendEmail).toHaveBeenCalledTimes(2);
});

test("concurrent submissions send one confirmation", async () => {
  sendEmail.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
  const results = await Promise.all([register(), register()]);
  expect(results.map(r => r.status).sort()).toEqual([201, 409]);
  expect(sendEmail).toHaveBeenCalledTimes(1);
  expect(await AccountabilityRegistration.countDocuments()).toBe(1);
});

test("rejects incomplete or invalid input", async () => {
  expect((await register({ ...details, email: "bad" })).status).toBe(400);
  expect((await register({ ...details, phone: "123" })).status).toBe(400);
  expect((await register({ ...details, occupation: "" })).status).toBe(400);
  expect(await AccountabilityRegistration.countDocuments()).toBe(0);
});

test("only admins can read workshop registrations", async () => {
  admin.mockRejectedValueOnce(new Error("Unauthorized"));
  expect((await GET()).status).toBe(401);
  admin.mockRejectedValueOnce(new Error("Forbidden"));
  expect((await GET()).status).toBe(403);
  await register();
  admin.mockResolvedValueOnce({ role: "admin" } as Awaited<ReturnType<typeof requireAdminUser>>);
  const response = await GET();
  expect(response.status).toBe(200);
  expect((await response.json()).data.registrations[0]).toMatchObject(details);
});
