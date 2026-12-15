import { test, expect } from "@playwright/test";

test("community membership pricing still matches billing regions", async ({ page, request }) => {
  test.setTimeout(180000);
  // Nigeria has a single plan (Growth Circle, ₦4,800/month); other regions keep theirs.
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
  await expect(offers.getByText("₦4,800")).toBeVisible();
  await expect(offers.getByText("₦463,000")).toBeVisible();
  // Dollar prices only show to visitors from countries that use the US dollar.
  await expect(offers.getByText("$355")).toHaveCount(0);
  await expect(offers.getByText("or ₦155,000 monthly")).toBeVisible();
  await expect(offers.getByText("100% credited toward Brand Build if you sign up within 14 days.")).toBeVisible();
  await expect(offers.getByRole("link", { name: "Book your Brand Audit" })).toHaveAttribute("href", "/start?offer=audit");
  await expect(offers.getByRole("link", { name: "Start Brand Build" })).toHaveAttribute("href", "/start?offer=brand_build");
  await expect(offers.getByRole("link", { name: "Join the Growth Circle" })).toHaveAttribute("href", "/start?offer=growth_circle");

  // Old consulting links redirect into the new signup.
  await page.goto("/register?offer=audit");
  await expect(page).toHaveURL(/\/start\?offer=audit/);
});

test("visitors from dollar countries see dollar prices and pay in US dollars", async ({ browser }) => {
  test.setTimeout(240000);
  const usa = await browser.newContext({ extraHTTPHeaders: { "x-vercel-ip-country": "US" } });
  const page = await usa.newPage();

  await page.goto("/", { timeout: 120000 });
  const offers = page.locator("#offers");
  await expect(offers.getByText("₦463,000")).toBeVisible({ timeout: 45000 });
  await expect(offers.getByText(/^\$355(?!\d)/)).toBeVisible();
  await expect(offers.getByText(/^\$12(?!\d)/)).toBeVisible();
  await expect(offers.getByText(/^\$3(?!\d)/)).toBeVisible();

  await page.goto("/start?offer=brand_build", { timeout: 120000 });
  await expect(page.getByRole("button", { name: "Pay $355" })).toBeVisible({ timeout: 45000 });
  await expect(page.getByRole("button", { name: "Pay manually" })).toHaveCount(0);
  await usa.close();
});
