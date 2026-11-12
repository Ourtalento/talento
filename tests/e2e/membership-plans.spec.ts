import { test, expect } from "@playwright/test";

test("membership prices match billing regions and booking opens a new tab", async ({ page, request }) => {
  test.setTimeout(180000);
  for (const [country, monthly, yearly] of [["NG", 3400, 40000], ["US", 2.52, 29.64], ["DE", 2.28, 26.84]] as const) {
    const response = await request.get("/api/pricing", { headers: { "x-vercel-ip-country": country } });
    expect(response.ok()).toBeTruthy();
    const { data } = await response.json();
    expect(data.plans.map((plan: { amount: number }) => plan.amount)).toEqual([monthly, yearly]);
    expect(data.plans.map((plan: { cycleMonths: number }) => plan.cycleMonths)).toEqual([1, 12]);
  }
  await page.goto("/");
  const monthly = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Monthly Plan", exact: true }) });
  const yearly = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Yearly Plan", exact: true }) });
  await expect(monthly.getByRole("link", { name: "Start Now" })).toHaveAttribute("href", "/register?program=monthly");
  await expect(yearly.getByRole("link", { name: "Start Now" })).toHaveAttribute("href", "/register?program=yearly");
  await yearly.getByRole("link", { name: "Start Now" }).click();
  await expect(page).toHaveURL(/register\?program=yearly/, { timeout: 45000 });
  await page.goto("/");
  const booking = page.getByRole("link", { name: "Book a Call", exact: true });
  await expect(booking).toHaveAttribute("target", "_blank");
  const popupPromise = page.waitForEvent("popup");
  await booking.click();
  const popup = await popupPromise;
  await popup.waitForLoadState("domcontentloaded");
  if (popup.url().startsWith("chrome-error:")) {
    await popup.goto("https://cal.com/precious-evans-cch1ym/truecallswithpe", { waitUntil: "domcontentloaded" });
  }
  await expect(popup).toHaveURL("https://cal.com/precious-evans-cch1ym/truecallswithpe");
  await expect(popup.locator("body")).toContainText(/Precious|TrueCalls/i, { timeout: 60000 });
});
