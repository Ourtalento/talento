import { POST as login } from "../../src/app/api/app/v1/auth/login/route";
import { POST as logout } from "../../src/app/api/app/v1/auth/logout/route";
import { POST as refresh } from "../../src/app/api/app/v1/auth/refresh/route";
import { POST as register } from "../../src/app/api/app/v1/auth/register/route";
import { POST as resendCode } from "../../src/app/api/app/v1/auth/resend-code/route";
import { POST as verifyEmail } from "../../src/app/api/app/v1/auth/verify-email/route";
import { DELETE as removeDevice, POST as saveDevice } from "../../src/app/api/app/v1/devices/route";
import { DELETE as deleteMe, GET as getMe, PATCH as patchMe } from "../../src/app/api/app/v1/me/route";
import { GET as getPricing } from "../../src/app/api/app/v1/pricing/route";
import { sendVerificationOtpEmail } from "../../src/lib/mailer";
import { hashPassword } from "../../src/lib/password";
import { DeviceToken } from "../../src/models/DeviceToken";
import { Membership } from "../../src/models/Membership";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/mailer", () => ({
  sendVerificationOtpEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/cloudinary", () => ({
  cloudinary: { uploader: { destroy: jest.fn().mockResolvedValue(undefined) } },
}));

const mailer = jest.mocked(sendVerificationOtpEmail);

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function json(response: Response) {
  return response.status === 204 ? null : response.json();
}

/** Registers, reads the emailed code and verifies: a signed-in app user. */
async function signUp(email = "ada@example.com", password = "showup-daily") {
  mailer.mockClear();
  const res = await register(
    jsonRequest("/api/app/v1/auth/register", "POST", { firstName: "Ada", lastName: "Obi", email, password })
  );
  expect(res.status).toBe(201);
  const code = mailer.mock.calls[0][1] as string;
  const verified = await verifyEmail(jsonRequest("/api/app/v1/auth/verify-email", "POST", { email, code }));
  expect(verified.status).toBe(200);
  return (await verified.json()).data as { tokens: Tokens; user: { id: string; email: string } };
}

beforeEach(async () => {
  await resetDatabase();
  mailer.mockClear();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("app sign-up and email code", () => {
  it("creates a Growth Circle account, emails a code and signs in once it is confirmed", async () => {
    const { tokens, user } = await signUp();

    expect(tokens.accessToken).toBeTruthy();
    expect(tokens.refreshToken).toBeTruthy();
    expect(user.email).toBe("ada@example.com");

    const saved = await User.findOne({ email: "ada@example.com" });
    expect(saved?.emailVerified).toBe(true);
    expect(saved?.track).toBe("consulting");
    expect(saved?.passwordHash).not.toBe("showup-daily");
  });

  it("refuses a wrong code and a duplicate email", async () => {
    await register(
      jsonRequest("/api/app/v1/auth/register", "POST", {
        firstName: "Ada",
        lastName: "Obi",
        email: "ada@example.com",
        password: "showup-daily",
      })
    );
    const wrong = await verifyEmail(
      jsonRequest("/api/app/v1/auth/verify-email", "POST", { email: "ada@example.com", code: "000000x" })
    );
    expect(wrong.status).toBe(400);

    const again = await register(
      jsonRequest("/api/app/v1/auth/register", "POST", {
        firstName: "Ada",
        lastName: "Obi",
        email: "ADA@example.com",
        password: "another-one",
      })
    );
    expect(again.status).toBe(409);
  });

  it("rejects short passwords and bad emails", async () => {
    const short = await register(
      jsonRequest("/api/app/v1/auth/register", "POST", { firstName: "A", lastName: "B", email: "a@b.co", password: "short" })
    );
    expect(short.status).toBe(400);
    const bad = await register(
      jsonRequest("/api/app/v1/auth/register", "POST", { firstName: "A", lastName: "B", email: "nope", password: "long-enough" })
    );
    expect(bad.status).toBe(400);
  });

  it("resends a code only to unverified accounts, without saying whether the email exists", async () => {
    await createStudent({ email: "new@example.com", emailVerified: false });
    await createStudent({ email: "done@example.com", emailVerified: true });

    for (const email of ["new@example.com", "done@example.com", "nobody@example.com"]) {
      const res = await resendCode(jsonRequest("/api/app/v1/auth/resend-code", "POST", { email }));
      expect(res.status).toBe(200);
    }
    expect(mailer).toHaveBeenCalledTimes(1);
    expect(mailer.mock.calls[0][0]).toBe("new@example.com");
  });
});

describe("app log-in", () => {
  it("signs in an existing website account with its password", async () => {
    await createStudent({
      email: "web@example.com",
      passwordHash: await hashPassword("web-password"),
      emailVerified: true,
    });
    const res = await login(
      jsonRequest("/api/app/v1/auth/login", "POST", { email: "WEB@example.com", password: "web-password" })
    );
    expect(res.status).toBe(200);
    expect((await res.json()).data.tokens.accessToken).toBeTruthy();
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await createStudent({ email: "web@example.com", passwordHash: await hashPassword("right-one"), emailVerified: true });
    const wrong = await login(jsonRequest("/api/app/v1/auth/login", "POST", { email: "web@example.com", password: "nope-nope" }));
    const unknown = await login(jsonRequest("/api/app/v1/auth/login", "POST", { email: "x@example.com", password: "nope-nope" }));
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect((await wrong.json()).message).toBe((await unknown.json()).message);
  });

  it("asks unverified people to confirm their email, and guest buyers to choose a password", async () => {
    await createStudent({ email: "unverified@example.com", passwordHash: await hashPassword("password-1"), emailVerified: false });
    await createStudent({ email: "guest@example.com", needsPasswordSetup: true, emailVerified: true });

    const unverified = await login(
      jsonRequest("/api/app/v1/auth/login", "POST", { email: "unverified@example.com", password: "password-1" })
    );
    expect(unverified.status).toBe(403);
    expect((await unverified.json()).details.verificationRequired).toBe(true);

    const guest = await login(jsonRequest("/api/app/v1/auth/login", "POST", { email: "guest@example.com", password: "anything-1" }));
    expect(guest.status).toBe(403);
    expect((await guest.json()).details.passwordSetupRequired).toBe(true);
  });
});

describe("app tokens", () => {
  it("needs a valid access token for /me", async () => {
    const none = await getMe(new Request("http://localhost/api/app/v1/me"));
    expect(none.status).toBe(401);
    const forged = await getMe(authed("/api/app/v1/me", "GET", "not.a.token"));
    expect(forged.status).toBe(401);
  });

  it("swaps a refresh token once, and ends every sign-in if an old one is replayed", async () => {
    const { tokens } = await signUp();

    const first = await refresh(jsonRequest("/api/app/v1/auth/refresh", "POST", { refreshToken: tokens.refreshToken }));
    expect(first.status).toBe(200);
    const next = (await first.json()).data.tokens as Tokens;
    expect(next.refreshToken).not.toBe(tokens.refreshToken);

    // The old token was copied and used again.
    const replay = await refresh(jsonRequest("/api/app/v1/auth/refresh", "POST", { refreshToken: tokens.refreshToken }));
    expect(replay.status).toBe(401);

    // So the newer one no longer works either.
    const afterReplay = await refresh(jsonRequest("/api/app/v1/auth/refresh", "POST", { refreshToken: next.refreshToken }));
    expect(afterReplay.status).toBe(401);
  });

  it("ends the sign-in on log-out and forgets the phone's push token", async () => {
    const { tokens, user } = await signUp();
    await DeviceToken.create({ userId: user.id, token: "ExponentPushToken[abc]", platform: "android" });

    const res = await logout(
      jsonRequest("/api/app/v1/auth/logout", "POST", { refreshToken: tokens.refreshToken, pushToken: "ExponentPushToken[abc]" })
    );
    expect(res.status).toBe(204);
    expect(await DeviceToken.countDocuments()).toBe(0);

    const again = await refresh(jsonRequest("/api/app/v1/auth/refresh", "POST", { refreshToken: tokens.refreshToken }));
    expect(again.status).toBe(401);
  });
});

describe("profile, membership and devices", () => {
  it("returns the person with Growth Circle membership from the website's rules", async () => {
    const { tokens, user } = await signUp();

    let me = (await json(await getMe(authed("/api/app/v1/me", "GET", tokens.accessToken)))).data.user;
    expect(me.membership.status).toBe("none");

    await Membership.create({ userId: user.id, accessEndsAt: new Date(Date.now() + 10 * 86400000) });
    me = (await json(await getMe(authed("/api/app/v1/me", "GET", tokens.accessToken)))).data.user;
    expect(me.membership).toMatchObject({ status: "active", kind: "member" });
  });

  it("updates only the fields sent and never an empty name", async () => {
    const { tokens } = await signUp();

    const res = await patchMe(authed("/api/app/v1/me", "PATCH", tokens.accessToken, { occupation: "Designer", state: "Lagos" }));
    const me = (await json(res)).data.user;
    expect(me).toMatchObject({ firstName: "Ada", occupation: "Designer", state: "Lagos" });

    const empty = await patchMe(authed("/api/app/v1/me", "PATCH", tokens.accessToken, { firstName: "  " }));
    expect(empty.status).toBe(400);
  });

  it("saves a push token and moves it if the phone changes hands", async () => {
    const a = await signUp("a@example.com");
    const b = await signUp("b@example.com");
    const token = "ExponentPushToken[phone-1]";

    expect((await saveDevice(authed("/api/app/v1/devices", "POST", a.tokens.accessToken, { token, platform: "ios" }))).status).toBe(200);
    expect((await saveDevice(authed("/api/app/v1/devices", "POST", b.tokens.accessToken, { token, platform: "ios" }))).status).toBe(200);

    const saved = await DeviceToken.find({ token });
    expect(saved).toHaveLength(1);
    expect(String(saved[0].userId)).toBe(b.user.id);

    const bad = await saveDevice(authed("/api/app/v1/devices", "POST", a.tokens.accessToken, { token: "nope", platform: "ios" }));
    expect(bad.status).toBe(400);

    expect((await removeDevice(authed("/api/app/v1/devices", "DELETE", b.tokens.accessToken, { token }))).status).toBe(204);
    expect(await DeviceToken.countDocuments()).toBe(0);
  });

  it("deletes the account with the password: details wiped, sign-ins ended, email free again", async () => {
    const { tokens, user } = await signUp("gone@example.com", "my-password");
    await DeviceToken.create({ userId: user.id, token: "ExponentPushToken[x]", platform: "android" });

    const wrong = await deleteMe(authed("/api/app/v1/me", "DELETE", tokens.accessToken, { password: "nope" }));
    expect(wrong.status).toBe(403);

    const res = await deleteMe(authed("/api/app/v1/me", "DELETE", tokens.accessToken, { password: "my-password" }));
    expect(res.status).toBe(204);

    const saved = await User.findById(user.id);
    expect(saved?.deletedAt).toBeTruthy();
    expect(saved?.email).not.toBe("gone@example.com");
    expect(saved?.firstName).toBe("Deleted");
    expect(await DeviceToken.countDocuments()).toBe(0);

    expect((await getMe(authed("/api/app/v1/me", "GET", tokens.accessToken))).status).toBe(401);
    expect((await refresh(jsonRequest("/api/app/v1/auth/refresh", "POST", { refreshToken: tokens.refreshToken }))).status).toBe(401);

    // The email can sign up again.
    await signUp("gone@example.com");
  });
});

describe("app pricing", () => {
  it("charges the Growth Circle at ₦4,800 in Nigeria", async () => {
    const res = await getPricing(
      new Request("http://localhost/api/app/v1/pricing", { headers: { "x-vercel-ip-country": "NG" } })
    );
    const { plans } = (await res.json()).data;
    expect(plans).toEqual([
      expect.objectContaining({ code: "growth_circle", amount: 4800, currency: "NGN", cycle: "monthly" }),
      expect.objectContaining({ code: "growth_circle_yearly", amount: 48960, listAmount: 57600, currency: "NGN", cycle: "yearly" }),
    ]);
  });

  it("charges US-dollar countries in dollars, Spain in euros, and everyone else in naira, like the website", async () => {
    const us = (await (await getPricing(new Request("http://localhost/x", { headers: { "x-vercel-ip-country": "US" } }))).json()).data;
    expect(us.plans).toEqual([
      expect.objectContaining({ code: "growth_circle", currency: "USD", amount: 3 }),
      expect.objectContaining({ code: "growth_circle_yearly", currency: "USD", amount: 30, listAmount: 36 }),
    ]);

    const es = (await (await getPricing(new Request("http://localhost/x", { headers: { "x-vercel-ip-country": "ES" } }))).json()).data;
    expect(es.plans).toEqual([
      expect.objectContaining({ code: "growth_circle", currency: "EUR", amount: 14.6, formatted: "€14.60" }),
      expect.objectContaining({ code: "growth_circle_yearly", currency: "EUR", amount: 167, formatted: "€167", listAmount: 175.2, discountPercent: 5 }),
    ]);

    const gh = (await (await getPricing(new Request("http://localhost/x", { headers: { "x-vercel-ip-country": "GH" } }))).json()).data;
    expect(gh.plans[0]).toMatchObject({ currency: "NGN", amount: 4800 });
  });

  it("uses the signed-in person's own country before the request's", async () => {
    const { tokens } = await signUp();
    await User.updateOne({ email: "ada@example.com" }, { country: "Nigeria" });
    const res = await getPricing(
      new Request("http://localhost/x", { headers: { Authorization: `Bearer ${tokens.accessToken}`, "x-vercel-ip-country": "US" } })
    );
    expect((await res.json()).data.plans[0]).toMatchObject({ currency: "NGN", amount: 4800 });
  });
});
