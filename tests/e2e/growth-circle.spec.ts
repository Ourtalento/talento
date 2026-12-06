import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { clearInbox, loginAsAdmin, readInbox } from "./helpers";

const INK = "rgb(10, 10, 10)";

async function signUp(page: Page, request: APIRequestContext, offer: string, email: string) {
  await page.goto(`/start?offer=${offer}`);
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Circle");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("WhatsApp number").fill("+2348012345678");
  await page.getByLabel("Password", { exact: true }).fill("CircleMember123!");
  await page.getByRole("button", { name: "Create account and continue" }).click();
  await page.waitForURL(/\/verify-email/, { timeout: 60000 });

  await expect
    .poll(async () => (await readInbox(request)).filter((mail) => mail.to.includes(email)).length, { timeout: 30000 })
    .toBeGreaterThan(0);
  const mail = (await readInbox(request)).find((message) => message.to.includes(email))!;
  const otp = (mail.text || mail.html).match(/\b\d{6}\b/)![0];
  await page.getByLabel("OTP").fill(otp);
  await page.getByRole("button", { name: "Verify Email" }).click();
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

test("a visitor signs up for an audit and reaches checkout", async ({ page, request }) => {
  test.setTimeout(300000);
  await clearInbox(request);
  const email = `audit-${Date.now()}@ourtalento.test`;
  await signUp(page, request, "audit", email);

  await page.waitForURL(/\/checkout\?offer=audit/, { timeout: 60000 });
  await expect(page.getByRole("button", { name: "Pay ₦25,000" })).toBeVisible({ timeout: 45000 });
  await page.getByRole("button", { name: "Pay ₦25,000" }).click();
  // Paystack is switched off in the e2e environment.
  // (Next.js has its own hidden role="alert" route announcer, so match the message.)
  await expect(page.getByText(/Online payment is unavailable/)).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /clarity/ })).toBeVisible({ timeout: 45000 });
});

test("a member joins the Growth Circle, posts, comments and RSVPs, and the team sees it", async ({ page, request, browser }) => {
  test.setTimeout(600000);
  await clearInbox(request);
  const email = `circle-${Date.now()}@ourtalento.test`;

  // 1. Sign up for the Growth Circle and land on its checkout.
  await page.goto("/growth-circle");
  await page.getByRole("link", { name: "Join the Growth Circle" }).first().click();
  await expect(page).toHaveURL(/\/start\?offer=growth_circle/, { timeout: 60000 });
  await signUp(page, request, "growth_circle", email);
  await page.waitForURL(/\/checkout\?offer=growth_circle/, { timeout: 60000 });
  await expect(page.getByRole("button", { name: "Pay ₦10,000" })).toBeVisible({ timeout: 45000 });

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
