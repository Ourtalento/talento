import { test, expect } from "@playwright/test";
import { clearInbox, readInbox, loginAsAdmin } from "./helpers";

test("workshop registration saves to admin dashboard and delivers the designed confirmation email", async ({ page, request }) => {
  test.setTimeout(180000);
  await clearInbox(request);
  // The workshop card lives on the Resources/Events page since the redesign.
  await page.goto("/resources");
  await page.getByRole("button", { name: "Register for Workshop" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill("Amaka Workshop");
  await dialog.getByLabel("WhatsApp Number").fill("+2348012345678");
  const email = `workshop-${Date.now()}@ourtalento.test`;
  await dialog.getByLabel("Email", { exact: true }).fill(email);
  await dialog.getByLabel("Occupation").fill("Product Designer");
  await dialog.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "You’re registered!" })).toBeVisible({ timeout: 45000 });
  await expect.poll(async () => (await readInbox(request)).filter(mail => mail.to.includes(email)).length).toBe(1);
  const mail = (await readInbox(request)).find(mail => mail.to.includes(email))!;
  expect(mail.subject).toBe("Accountability Workshop Registration Completed!");
  expect(mail.html).toContain("Hi Amaka,");
  expect(mail.html).toContain("27th November 2026");
  expect(mail.html).toContain("8:00PM WAT");
  expect(mail.html).toContain("https://youtube.com/@_preciousevans?si=CyLfAja88aSYHa3M");
  expect(mail.html).toContain("90-day growth plan");
  expect(mail.html).toContain("Reply to this email");
  expect(mail.html).toContain("Ourtalento Support Team");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.screenshot({ path: "/tmp/talento-accountability-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Register for Workshop" }).click();
  // The dialog root has no box of its own (its children are fixed), so check the panel.
  await expect(dialog.getByRole("heading").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "/tmp/talento-accountability-mobile.png" });
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await loginAsAdmin(page);
  await page.goto("/silencekeepsitgoingtalentoprecious/dashboard/event-registrations");
  const row = page.getByRole("row").filter({ hasText: email });
  await expect(row).toContainText("Amaka Workshop");
  await expect(row).toContainText("+2348012345678");
  await expect(row).toContainText("Product Designer");
  await expect(row).toContainText("Sent");
});
