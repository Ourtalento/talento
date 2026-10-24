import { POST } from "../../src/app/api/admin/growth-emails/route";
import { sendGrowthEmail } from "../../src/lib/mailer";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/server-auth", () => ({
  requireAdminUser: jest.fn().mockResolvedValue({ role: "admin" }),
}));

jest.mock("../../src/lib/mailer", () => ({
  sendGrowthEmail: jest.fn().mockResolvedValue(undefined),
}));

const sendGrowthEmailMock = jest.mocked(sendGrowthEmail);

const DAY = 24 * 60 * 60 * 1000;

function sendNewsletter(body: Record<string, unknown>) {
  return POST(
    jsonRequest("/api/admin/growth-emails", "POST", {
      subject: "Weekly growth notes",
      message: "Hello from Ourtalento.",
      ...body,
    })
  );
}

function emailedAddresses() {
  return sendGrowthEmailMock.mock.calls.map(([input]) => input.email).sort();
}

async function seedAudience() {
  await createStudent({
    email: "paid@example.com",
    paymentStatus: true,
    accessStatus: "active",
    accessEndDate: new Date(Date.now() + 30 * DAY),
  });
  await createStudent({
    email: "expired@example.com",
    paymentStatus: true,
    accessStatus: "active",
    accessEndDate: new Date(Date.now() - DAY),
  });
  await createStudent({ email: "unpaid@example.com", paymentStatus: false });
  await User.create({
    role: "admin",
    firstName: "Admin",
    lastName: "User",
    email: "admin@example.com",
    passwordHash: "not-used",
  });
}

beforeEach(async () => {
  await resetDatabase();
  sendGrowthEmailMock.mockReset().mockResolvedValue(undefined);
});

afterAll(disconnectDatabase);

describe("admin growth newsletter audiences", () => {
  beforeEach(seedAudience);

  it("sends to every student, but not admins, for 'all'", async () => {
    const response = await sendNewsletter({ recipientScope: "all" });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.data).toMatchObject({ recipientScope: "all", attempted: 3, sent: 3, failed: 0 });
    expect(emailedAddresses()).toEqual([
      "expired@example.com",
      "paid@example.com",
      "unpaid@example.com",
    ]);
  });

  it("sends only to students with active paid access for 'paid'", async () => {
    const response = await sendNewsletter({ recipientScope: "paid" });

    expect(response.status).toBe(200);
    expect(emailedAddresses()).toEqual(["paid@example.com"]);
  });

  it("sends to unpaid and expired students for 'unpaid'", async () => {
    const response = await sendNewsletter({ recipientScope: "unpaid" });

    expect(response.status).toBe(200);
    expect(emailedAddresses()).toEqual(["expired@example.com", "unpaid@example.com"]);
  });

  it("sends the subject and message the admin wrote", async () => {
    await sendNewsletter({ recipientScope: "paid" });

    expect(sendGrowthEmailMock).toHaveBeenCalledWith({
      email: "paid@example.com",
      subject: "Weekly growth notes",
      message: "Hello from Ourtalento.",
    });
  });

  it("reports addresses that failed without stopping the rest", async () => {
    jest.spyOn(console, "error").mockImplementationOnce(() => {});
    sendGrowthEmailMock.mockImplementation(async ({ email }) => {
      if (email === "unpaid@example.com") throw new Error("Mailbox unavailable");
    });

    const response = await sendNewsletter({ recipientScope: "all" });
    const result = await response.json();

    expect(result.data).toMatchObject({
      attempted: 3,
      sent: 2,
      failed: 1,
      failures: ["unpaid@example.com"],
    });
  });
});

describe("admin sending a newsletter to a single email", () => {
  it("sends only to that email address", async () => {
    await seedAudience();

    const response = await sendNewsletter({
      recipientScope: "single",
      recipientEmail: "  Tester@Example.com ",
    });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.data).toMatchObject({ recipientScope: "single", attempted: 1, sent: 1 });
    expect(emailedAddresses()).toEqual(["tester@example.com"]);
  });

  it("rejects a missing or invalid email address", async () => {
    for (const recipientEmail of [undefined, "", "not-an-email"]) {
      const response = await sendNewsletter({ recipientScope: "single", recipientEmail });
      expect(response.status).toBe(400);
    }

    expect(sendGrowthEmailMock).not.toHaveBeenCalled();
  });
});

describe("admin growth newsletter validation", () => {
  it("rejects an unknown audience", async () => {
    const response = await sendNewsletter({ recipientScope: "everyone" });

    expect(response.status).toBe(400);
    expect(sendGrowthEmailMock).not.toHaveBeenCalled();
  });

  it("requires a subject and message", async () => {
    await seedAudience();

    const response = await sendNewsletter({ recipientScope: "all", subject: " ", message: "" });

    expect(response.status).toBe(400);
    expect(sendGrowthEmailMock).not.toHaveBeenCalled();
  });

  it("returns 404 when the chosen audience is empty", async () => {
    await createStudent({ email: "unpaid@example.com", paymentStatus: false });

    const response = await sendNewsletter({ recipientScope: "paid" });

    expect(response.status).toBe(404);
    expect(sendGrowthEmailMock).not.toHaveBeenCalled();
  });
});
