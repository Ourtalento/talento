import { PATCH } from "../../src/app/api/admin/users/[id]/route";
import { POST } from "../../src/app/api/admin/users/route";
import { sendPaymentConfirmationEmail } from "../../src/lib/mailer";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/server-auth", () => ({
  requireAdminUser: jest.fn().mockResolvedValue({ role: "admin" }),
}));

jest.mock("../../src/lib/mailer", () => ({
  sendPaymentConfirmationEmail: jest.fn().mockResolvedValue(undefined),
}));

const sendPaymentConfirmationEmailMock = jest.mocked(sendPaymentConfirmationEmail);

function approvePayment(userId: string, body: Record<string, unknown> = { paymentStatus: true }) {
  return PATCH(jsonRequest(`/api/admin/users/${userId}`, "PATCH", body), {
    params: Promise.resolve({ id: userId }),
  });
}

function createStudentAsAdmin(body: Record<string, unknown>) {
  return POST(
    jsonRequest("/api/admin/users", "POST", {
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      program: "monthly",
      country: "NG",
      ...body,
    })
  );
}

beforeEach(async () => {
  await resetDatabase();
  sendPaymentConfirmationEmailMock.mockReset().mockResolvedValue(undefined);
});

afterAll(disconnectDatabase);

describe("admin manually approving an existing student's payment", () => {
  it("activates the student and sends the payment confirmation email", async () => {
    const student = await createStudent();

    const response = await approvePayment(student.id);
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.data.paymentConfirmationEmailFailed).toBe(false);
    expect(sendPaymentConfirmationEmailMock).toHaveBeenCalledTimes(1);
    expect(sendPaymentConfirmationEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: student.email,
        firstName: student.firstName,
        dashboardUrl: "http://localhost/dashboard",
      })
    );

    const saved = await User.findById(student.id);
    expect(saved.paymentStatus).toBe(true);
    expect(saved.accessStatus).toBe("active");
    expect(saved.paymentConfirmationEmailSent).toBe(true);
  });

  it("does not resend the email when an already-paid student is saved again", async () => {
    const student = await createStudent();
    await approvePayment(student.id);

    await approvePayment(student.id, { paymentStatus: true, firstName: "Renamed" });

    expect(sendPaymentConfirmationEmailMock).toHaveBeenCalledTimes(1);
  });

  it("sends the email again after payment is revoked and re-approved", async () => {
    const student = await createStudent();
    await approvePayment(student.id);
    await approvePayment(student.id, { paymentStatus: false });

    await approvePayment(student.id);

    expect(sendPaymentConfirmationEmailMock).toHaveBeenCalledTimes(2);
  });

  it("does not send the email when payment stays unpaid", async () => {
    const student = await createStudent();

    await approvePayment(student.id, { paymentStatus: false, firstName: "Renamed" });

    expect(sendPaymentConfirmationEmailMock).not.toHaveBeenCalled();
  });

  it("keeps the approval but reports when the email fails to send", async () => {
    sendPaymentConfirmationEmailMock.mockRejectedValueOnce(new Error("SMTP down"));
    jest.spyOn(console, "error").mockImplementationOnce(() => {});
    const student = await createStudent();

    const response = await approvePayment(student.id);
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.data.paymentConfirmationEmailFailed).toBe(true);
    const saved = await User.findById(student.id);
    expect(saved.paymentStatus).toBe(true);
    expect(saved.paymentConfirmationEmailSent).toBe(false);
  });
});

describe("admin creating a student who has already paid", () => {
  it("sends the payment confirmation email", async () => {
    const response = await createStudentAsAdmin({ paymentStatus: true });
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result.data.paymentConfirmationEmailFailed).toBe(false);
    expect(sendPaymentConfirmationEmailMock).toHaveBeenCalledTimes(1);
    expect(sendPaymentConfirmationEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ email: "ada@example.com", firstName: "Ada" })
    );

    const saved = await User.findOne({ email: "ada@example.com" });
    expect(saved.accessStatus).toBe("active");
    expect(saved.paymentConfirmationEmailSent).toBe(true);
  });

  it("does not send the email for an unpaid student", async () => {
    const response = await createStudentAsAdmin({ paymentStatus: false });

    expect(response.status).toBe(201);
    expect(sendPaymentConfirmationEmailMock).not.toHaveBeenCalled();
  });
});
