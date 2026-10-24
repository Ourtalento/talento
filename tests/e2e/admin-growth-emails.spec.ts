import { expect, test, type Page } from "@playwright/test";
import {
  clearInbox,
  createStudentViaApi,
  deleteAllStudents,
  loginAsAdmin,
  readInbox,
  recipientsOf,
  waitForInboxCount,
} from "./helpers";

const PAID = "paid.student@example.com";
const UNPAID_ONE = "unpaid.one@example.com";
const UNPAID_TWO = "unpaid.two@example.com";

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await loginAsAdmin(page);
  await deleteAllStudents(page);
  await createStudentViaApi(page, { firstName: "Paid", email: PAID, paymentStatus: true });
  await createStudentViaApi(page, { firstName: "UnpaidOne", email: UNPAID_ONE, paymentStatus: false });
  await createStudentViaApi(page, { firstName: "UnpaidTwo", email: UNPAID_TWO, paymentStatus: false });
  await page.close();
});

test.beforeEach(async ({ page }) => {
  await loginAsAdmin(page);
  await clearInbox(page.request);
  await page.goto("/silencekeepsitgoingtalentoprecious/dashboard/growth-emails");
});

async function writeNewsletter(page: Page, subject: string) {
  await page.getByLabel("Subject").fill(subject);
  await page.getByLabel("Message").fill("First line of the newsletter.\n\nSecond paragraph.");
}

const bulkAudiences = [
  { radio: "All students", button: "Send to All students", expected: [PAID, UNPAID_ONE, UNPAID_TWO] },
  { radio: "Paid students", button: "Send to Paid students", expected: [PAID] },
  { radio: "Unpaid students", button: "Send to Unpaid students", expected: [UNPAID_ONE, UNPAID_TWO] },
];

for (const audience of bulkAudiences) {
  test(`sends the newsletter to ${audience.radio.toLowerCase()} only`, async ({ page }) => {
    await page.getByRole("radio", { name: new RegExp(`^${audience.radio}`) }).check();
    await writeNewsletter(page, `Newsletter for ${audience.radio}`);

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: audience.button }).click();

    const count = audience.expected.length;
    await expect(page.getByText(`Newsletter sent to ${count} of ${count}`)).toBeVisible();
    const emails = await waitForInboxCount(page.request, count);
    expect(recipientsOf(emails)).toEqual([...audience.expected].sort());
    for (const email of emails) {
      expect(email.subject).toBe(`Newsletter for ${audience.radio}`);
      expect(email.text).toContain("First line of the newsletter.");
      expect(email.text).toContain("Second paragraph.");
    }
    await expect(page.getByLabel("Subject")).toHaveValue("");
  });
}

test("sends a test newsletter to a single email and keeps the draft", async ({ page }) => {
  await page.getByRole("radio", { name: /^Single email/ }).check();
  await page.getByLabel("Recipient email").fill("ceo.tester@example.com");
  await writeNewsletter(page, "Single recipient test");

  await page.getByRole("button", { name: "Send to Email" }).click();

  await expect(page.getByText("Newsletter sent to ceo.tester@example.com.")).toBeVisible();
  const emails = await waitForInboxCount(page.request, 1);
  expect(recipientsOf(emails)).toEqual(["ceo.tester@example.com"]);
  expect(emails[0].subject).toBe("Single recipient test");
  await expect(page.getByLabel("Subject")).toHaveValue("Single recipient test");
});

test("only shows the recipient email field for the single email option", async ({ page }) => {
  await expect(page.getByLabel("Recipient email")).toHaveCount(0);
  await page.getByRole("radio", { name: /^Single email/ }).check();
  await expect(page.getByLabel("Recipient email")).toBeVisible();
});

test("cancelling the bulk send confirmation sends nothing", async ({ page }) => {
  await page.getByRole("radio", { name: /^All students/ }).check();
  await writeNewsletter(page, "Cancelled newsletter");

  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Send to All students" }).click();

  await page.waitForTimeout(2_000);
  expect(await readInbox(page.request)).toEqual([]);
  await expect(page.getByLabel("Subject")).toHaveValue("Cancelled newsletter");
});
