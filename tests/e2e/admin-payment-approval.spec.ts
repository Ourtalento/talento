import { expect, test } from "@playwright/test";
import {
  clearInbox,
  createStudentViaApi,
  deleteAllStudents,
  loginAsAdmin,
  readInbox,
  waitForInboxCount,
} from "./helpers";

const CONFIRMATION_SUBJECT = "Your Ourtalento Membership Is Now Active";

test.beforeEach(async ({ page }) => {
  await loginAsAdmin(page);
  await deleteAllStudents(page);
  await clearInbox(page.request);
});

async function openRowAction(page: import("@playwright/test").Page, email: string, action: string) {
  await page.getByRole("row", { name: new RegExp(email) }).getByRole("button", { name: /^Actions for/ }).click();
  await page.getByRole("menuitem", { name: new RegExp(`^${action}`) }).click();
}

async function setPaymentConfirmed(page: import("@playwright/test").Page, value: "Yes" | "No") {
  await page.getByRole("combobox", { name: "Payment Confirmed" }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

test("approving an unpaid student's payment emails them the confirmation", async ({ page }) => {
  const student = await createStudentViaApi(page, {
    firstName: "Chidi",
    email: "chidi@example.com",
    paymentStatus: false,
  });
  await clearInbox(page.request);

  await page.goto("/silencekeepsitgoingtalentoprecious/dashboard/users");
  await openRowAction(page, student.email, "Edit student");
  await setPaymentConfirmed(page, "Yes");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Student updated.")).toBeVisible();

  const [email] = await waitForInboxCount(page.request, 1);
  expect(email.to).toEqual(["chidi@example.com"]);
  expect(email.subject).toBe(CONFIRMATION_SUBJECT);
  expect(email.text).toContain("Hi Chidi");
  expect(email.html).toContain("http://localhost:3100/dashboard");
  await expect(page.getByText("confirmation email could not be sent")).toHaveCount(0);
});

test("creating a student as already paid emails them the confirmation", async ({ page }) => {
  await page.goto("/silencekeepsitgoingtalentoprecious/dashboard/users");
  await page.getByRole("button", { name: "Create Student" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("First Name").fill("Amaka");
  await dialog.getByLabel("Last Name").fill("E2E");
  await dialog.getByLabel("Email", { exact: true }).fill("amaka@example.com");
  await dialog.getByLabel("Password", { exact: true }).fill("Student123!");
  await setPaymentConfirmed(page, "Yes");
  await dialog.getByRole("button", { name: "Create Student" }).click();
  await expect(page.getByText("Student created.")).toBeVisible();

  const [email] = await waitForInboxCount(page.request, 1);
  expect(email.to).toEqual(["amaka@example.com"]);
  expect(email.subject).toBe(CONFIRMATION_SUBJECT);
});

test("editing an already-paid student does not resend the confirmation", async ({ page }) => {
  const student = await createStudentViaApi(page, {
    firstName: "Tobi",
    email: "tobi@example.com",
    paymentStatus: true,
  });
  await waitForInboxCount(page.request, 1);
  await clearInbox(page.request);

  await page.goto("/silencekeepsitgoingtalentoprecious/dashboard/users");
  await openRowAction(page, student.email, "Edit student");
  await page.getByRole("dialog").getByLabel("Phone").fill("+2348000000000");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Student updated.")).toBeVisible();

  // Give any stray email time to arrive before asserting none did.
  await page.waitForTimeout(2_000);
  expect(await readInbox(page.request)).toEqual([]);
});

test("an unverified student can be reminded, then marked verified, from the actions menu", async ({ page }) => {
  const student = await createStudentViaApi(page, {
    firstName: "Favour",
    email: "favour@example.com",
    paymentStatus: false,
    emailVerified: false,
  });
  await clearInbox(page.request);

  await page.goto("/silencekeepsitgoingtalentoprecious/dashboard/users");
  const row = page.getByRole("row", { name: new RegExp(student.email) });
  await expect(row.getByText("Pending")).toBeVisible();

  await openRowAction(page, student.email, "Send verification reminder");
  await expect(page.getByText(`Verification reminder sent to ${student.email}.`)).toBeVisible();
  const [email] = await waitForInboxCount(page.request, 1);
  expect(email.to).toEqual(["favour@example.com"]);
  expect(email.subject).toBe("Reminder: verify your Ourtalento email");
  expect(email.html).toContain("/verify-email?email=favour%40example.com");

  await openRowAction(page, student.email, "Mark email as verified");
  await expect(page.getByText(`${student.email} is now verified.`)).toBeVisible();
  await expect(row.getByText("Verified")).toBeVisible();

  await row.getByRole("button", { name: /^Actions for/ }).click();
  await expect(page.getByRole("menuitem", { name: /Send verification reminder/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
});
