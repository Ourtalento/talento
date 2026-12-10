import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { clearInbox, loginAsAdmin, readInbox } from "./helpers";

const INK = "rgb(10, 10, 10)";

/** Create an account through the API (as the old signup form did), then verify the email in the browser. */
async function signUp(page: Page, request: APIRequestContext, offer: string, email: string) {
  const created = await page.request.post("/api/auth/register", {
    data: {
      firstName: "Ada",
      lastName: "Circle",
      email,
      phone: "+2348012345678",
      country: "NG",
      password: "CircleMember123!",
      offer,
    },
  });
  expect(created.status()).toBe(201);
  await page.goto(`/verify-email?email=${encodeURIComponent(email)}`);

  await expect
    .poll(async () => (await readInbox(request)).filter((mail) => mail.to.includes(email)).length, { timeout: 30000 })
    .toBeGreaterThan(0);
  const mail = (await readInbox(request)).find((message) => message.to.includes(email))!;
  const otp = (mail.text || mail.html).match(/\b\d{6}\b/)![0];
  await page.getByLabel("OTP").fill(otp);
  await page.getByRole("button", { name: "Verify Email" }).click();
}

async function fillGuestDetails(page: Page, email: string) {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Guest");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("WhatsApp number").fill("+2348012345678");
}

test("every public and sign-in screen uses the dark theme", async ({ page }) => {
  test.setTimeout(600000);
  const routes = [
    "/",
    "/audit",
    "/brand-build",
    "/growth-circle",
    "/workshops",
    "/about",
    "/contact",
    "/events",
    "/resources",
    "/communicationmasterclass",
    "/login",
    "/register",
    "/forgot-password",
    "/start?offer=audit",
    "/start?offer=brand_build",
    "/setup-account",
    "/europe",
    "/coach/login",
    "/silencekeepsitgoingtalentoprecious/login",
    "/this-page-does-not-exist",
  ];
  for (const route of routes) {
    const response = await page.goto(route, { timeout: 120000 });
    expect(response?.status(), route).toBe(route === "/this-page-does-not-exist" ? 404 : 200);
    const colours = await page.evaluate(() => ({
      background: getComputedStyle(document.body).backgroundColor,
      // Any large element with a light background would break the dark theme.
      lightPanels: [...document.querySelectorAll("main *, section, body > div")]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          if (rect.width < 300 || rect.height < 200) return false;
          const match = getComputedStyle(element).backgroundColor.match(/\d+(\.\d+)?/g);
          if (!match) return false;
          const [r, g, b, a = "1"] = match.map(Number) as unknown as number[];
          return Number(a) > 0.8 && (r + g + b) / 3 > 200;
        })
        .map((element) => element.className.toString().slice(0, 80)),
    }));
    expect(colours.background, route).toBe(INK);
    // The coloured CTA band and event artwork are intentional.
    expect(colours.lightPanels.filter((name) => !name.includes("bg-gold")), route).toEqual([]);
  }
});

test("a visitor books an audit without creating an account", async ({ page }) => {
  test.setTimeout(300000);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/It is impossible for you not to be great/i, { timeout: 60000 });
  await page.getByRole("link", { name: "Book your Brand Audit" }).first().click();
  await expect(page).toHaveURL(/\/start\?offer=audit/, { timeout: 60000 });
  await expect(page.getByLabel("Password")).toHaveCount(0);

  await fillGuestDetails(page, `audit-${Date.now()}@ourtalento.test`);
  await page.getByRole("button", { name: "Pay ₦25,000" }).click();
  // Paystack is switched off in the e2e environment.
  // (Next.js has its own hidden role="alert" route announcer, so match the message.)
  await expect(page.getByText(/Online payment is unavailable/)).toBeVisible({ timeout: 45000 });
});

test("a client pays for Brand Build manually, the lead coach confirms it and the client sets up their dashboard", async ({ page, request, browser }) => {
  test.setTimeout(600000);
  await clearInbox(request);
  const email = `manual-${Date.now()}@ourtalento.test`;

  // 1. The client chooses monthly payments and "Pay manually".
  await page.goto("/start?offer=brand_build");
  await fillGuestDetails(page, email);
  await page.getByText("Monthly", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Pay ₦150,000" })).toBeVisible();
  await page.getByRole("button", { name: "Pay manually" }).click();
  const whatsapp = page.getByRole("link", { name: /Continue on WhatsApp/ });
  await expect(whatsapp).toBeVisible({ timeout: 45000 });
  expect(await whatsapp.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/2349049618956\?text=/);

  // 2. The lead coach (here, an admin) confirms the transfer arrived.
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await loginAsAdmin(admin);
  admin.on("dialog", (dialog) => dialog.accept());
  await admin.goto("/coach/payments");
  const row = admin.getByRole("listitem").filter({ hasText: email });
  await expect(row).toContainText("₦150,000", { timeout: 60000 });
  await row.getByRole("button", { name: "Payment received" }).click();
  await expect(admin.getByText("Nothing waiting")).toBeVisible({ timeout: 45000 });
  await adminContext.close();

  // 3. The receipt has the booking link and the dashboard setup link.
  await expect
    .poll(async () => (await readInbox(request)).filter((mail) => mail.to.includes(email) && /You're in/.test(mail.subject)).length, { timeout: 30000 })
    .toBe(1);
  const receipt = (await readInbox(request)).find((mail) => mail.to.includes(email) && /You're in/.test(mail.subject))!;
  expect(receipt.html).toContain("Book your session");
  const token = receipt.html.match(/setup-account\?token=([\w-]+)/)![1];

  // 4. The client sets a password and lands in their dashboard.
  await page.goto(`/setup-account?token=${token}`);
  await page.getByLabel("Password", { exact: true }).fill("ManualClient123!");
  await page.getByLabel("Confirm password", { exact: true }).fill("ManualClient123!");
  await page.getByRole("button", { name: "Open my dashboard" }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 60000 });
  await expect(page.getByText("Brand Build", { exact: true }).first()).toBeVisible({ timeout: 45000 });
});

test("visitors from Europe see the community plans instead of the consulting offers", async ({ browser }) => {
  test.setTimeout(300000);
  const europe = await browser.newContext({ extraHTTPHeaders: { "x-vercel-ip-country": "ES" } });
  const page = await europe.newPage();

  await page.goto("/", { timeout: 120000 });
  await expect(page.getByText("Ourtalento · Spain & Europe")).toBeVisible({ timeout: 60000 });
  await expect(page.getByText("€2.28")).toBeVisible();
  await expect(page.getByText("₦25,000")).toHaveCount(0);

  await page.goto("/audit", { timeout: 120000 });
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Ourtalento · Spain & Europe")).toBeVisible({ timeout: 60000 });

  // A Nigerian visiting Europe can still reach the main site.
  await page.goto("/?region=ng", { timeout: 120000 });
  await expect(page.getByText("Personal Brand Consulting & Coaching Firm")).toBeVisible({ timeout: 60000 });
  await europe.close();
});

test("a member joins the Growth Circle, posts, comments and RSVPs, and the team sees it", async ({ page, request, browser }) => {
  test.setTimeout(600000);
  await clearInbox(request);
  const email = `circle-${Date.now()}@ourtalento.test`;

  // 1. Sign up for the Growth Circle and land on its checkout.
  await page.goto("/growth-circle");
  await page.getByRole("link", { name: "Join the Growth Circle" }).first().click();
  await expect(page).toHaveURL(/\/start\?offer=growth_circle/, { timeout: 60000 });
  await expect(page.getByRole("button", { name: "Pay ₦5,000" })).toBeVisible({ timeout: 45000 });
  await signUp(page, request, "growth_circle", email);
  await page.waitForURL(/\/checkout\?offer=growth_circle/, { timeout: 60000 });
  await expect(page.getByRole("button", { name: "Pay ₦5,000" })).toBeVisible({ timeout: 45000 });

  // 2. Without a membership, the Circle shows the join screen.
  await page.goto("/dashboard/circle");
  await expect(page.getByRole("heading", { name: "Join the Growth Circle" })).toBeVisible({ timeout: 60000 });

  // 3. The team gifts a month, schedules a session and posts an announcement.
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await loginAsAdmin(admin);
  const gift = await admin.request.post("/api/coach/circle/members", { data: { email, months: 1 } });
  expect(gift.status()).toBe(201);
  const session = await admin.request.post("/api/circle/events", {
    data: {
      title: "Monthly group coaching",
      kind: "group_coaching",
      startsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      durationMinutes: 60,
      joinUrl: "https://meet.example.com/circle",
    },
  });
  expect(session.status()).toBe(201);
  const announcement = await admin.request.post("/api/circle/posts", {
    data: { category: "announcement", body: "Welcome to the Circle, everyone!", pinned: true },
  });
  expect(announcement.status()).toBe(201);

  // 4. The member is in: they see the announcement, post, cheer and comment.
  await page.goto("/dashboard/circle");
  await expect(page.getByText("Welcome to the Circle, everyone!")).toBeVisible({ timeout: 60000 });
  await page.getByLabel("Write a post").fill("Just landed my first speaking gig!");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  const myPost = page.getByRole("listitem").filter({ hasText: "Just landed my first speaking gig!" });
  await expect(myPost).toBeVisible();
  await myPost.getByRole("button", { name: /Cheer/ }).click();
  await expect(myPost.getByRole("button", { name: /Cheered/ })).toBeVisible();
  await myPost.getByRole("button", { name: /Comment/ }).click();
  await myPost.getByLabel("Write a comment").fill("Thank you, Circle!");
  await myPost.getByRole("button", { name: "Send comment" }).click();
  await expect(myPost.getByText("Thank you, Circle!")).toBeVisible();
  await expect(myPost.getByRole("button", { name: /1 Comment/ })).toBeVisible();

  // 5. RSVP to the live session.
  await page.goto("/dashboard/circle/sessions");
  const card = page.getByRole("article").filter({ hasText: "Monthly group coaching" });
  await card.getByRole("button", { name: "I'll be there" }).click();
  await expect(card.getByRole("button", { name: "You're going" })).toBeVisible();
  await expect(card).toContainText("1 going");

  // 6. Membership page shows the gifted month.
  await page.goto("/dashboard/circle/membership");
  await expect(page.getByText("Active", { exact: true })).toBeVisible({ timeout: 45000 });

  // 7. The coach view shows the member's post, and the page fits a phone.
  await admin.goto("/coach/circle");
  await expect(admin.getByText("Just landed my first speaking gig!")).toBeVisible({ timeout: 60000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/circle");
  await expect(page.getByText("Just landed my first speaking gig!")).toBeVisible({ timeout: 45000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await adminContext.close();
});
