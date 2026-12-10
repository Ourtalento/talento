import { test, expect } from "@playwright/test";

test("community membership pricing still matches billing regions", async ({ page, request }) => {
  test.setTimeout(180000);
  // Nigeria has a single plan (Growth Circle, ₦5,000/month); other regions keep theirs.
  for (const [country, amounts, cycles] of [
    ["NG", [5000], [1]],
    ["US", [2.52, 29.64], [1, 12]],
    ["DE", [2.28, 26.84], [1, 12]],
  ] as const) {
    const response = await request.get("/api/pricing", { headers: { "x-vercel-ip-country": country } });
    expect(response.ok()).toBeTruthy();
    const { data } = await response.json();
    expect(data.plans.map((plan: { amount: number }) => plan.amount)).toEqual(amounts);
    expect(data.plans.map((plan: { cycleMonths: number }) => plan.cycleMonths)).toEqual(cycles);
  }

  // Community (Europe) signups keep the full membership registration form.
  await page.goto("/register?program=yearly");
  await expect(page.getByRole("heading", { name: "Create your account." })).toBeVisible({ timeout: 45000 });
  await expect(page.getByLabel("Choose Plan")).toBeVisible();
});

test("homepage sells the three consulting offers", async ({ page }) => {
  test.setTimeout(180000);
  await page.goto("/");
  const offers = page.locator("#offers");
  await expect(offers.getByRole("heading", { name: "Three options. One direction." })).toBeVisible({ timeout: 45000 });
  await expect(offers.getByRole("heading", { name: "Brand Audit", exact: true })).toBeVisible();
  await expect(offers.getByText(/^Step \d/)).toHaveCount(0);
  await expect(offers.getByText("₦5,000")).toBeVisible();
  await expect(offers.getByText("₦450,000")).toBeVisible();
  await expect(offers.getByText("or ₦150,000 monthly")).toBeVisible();
  await expect(offers.getByText("100% credited toward Brand Build if you sign up within 14 days.")).toBeVisible();
  await expect(offers.getByRole("link", { name: "Book your Brand Audit" })).toHaveAttribute("href", "/start?offer=audit");
  await expect(offers.getByRole("link", { name: "Start Brand Build" })).toHaveAttribute("href", "/start?offer=brand_build");
  await expect(offers.getByRole("link", { name: "Join the Growth Circle" })).toHaveAttribute("href", "/start?offer=growth_circle");

  // Old consulting links redirect into the new signup.
  await page.goto("/register?offer=audit");
  await expect(page).toHaveURL(/\/start\?offer=audit/);
});
