import { GET as nextPopup } from "../../src/app/api/app/v1/popups/route";
import { POST as seen } from "../../src/app/api/app/v1/popups/[id]/seen/route";
import { DELETE as deletePopup, PATCH as editPopup } from "../../src/app/api/coach/popups/[id]/route";
import { GET as listPopups, POST as createPopup } from "../../src/app/api/coach/popups/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { getCurrentUserDocument } from "../../src/lib/server-auth";
import { Membership } from "../../src/models/Membership";
import { Popup } from "../../src/models/Popup";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/server-auth", () => ({ getCurrentUserDocument: jest.fn(), requireAuthenticatedUser: jest.fn() }));
jest.setTimeout(30_000);

const currentUser = jest.mocked(getCurrentUserDocument);
const json = async (r: Response) => (await r.json()).data;
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const post = (body: unknown) => new Request("http://localhost/api/coach/popups", { method: "POST", body: JSON.stringify(body) });
const app = (url: string, token: string, method = "GET", body?: unknown) =>
  new Request(`http://localhost${url}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

async function staff(role: string, extra: Record<string, unknown> = {}) {
  return User.create({ role, firstName: role, lastName: "T", email: `${role}${Math.random()}@example.com`, passwordHash: "x", emailVerified: true, coachActive: true, ...extra });
}
async function member(paid: boolean) {
  const user = await createStudent({ emailVerified: true });
  if (paid) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * 86_400_000), paidMonths: 1 });
  return { user, token: (await issueAppTokens(user.toObject())).accessToken };
}

beforeEach(resetDatabase);
afterAll(disconnectDatabase);

describe("app pop-ups", () => {
  it("lets only admins and the lead coach manage pop-ups", async () => {
    currentUser.mockResolvedValue((await staff("coach")) as never);
    expect((await createPopup(post({ title: "Hi" }))).status).toBe(403);
    currentUser.mockResolvedValue((await staff("support")) as never);
    expect((await listPopups()).status).toBe(403);
    currentUser.mockResolvedValue((await staff("admin")) as never);
    expect((await createPopup(post({ title: "Hi" }))).status).toBe(201);
  });

  it("needs a button's text and link together, and a safe link", async () => {
    currentUser.mockResolvedValue((await staff("admin")) as never);
    expect((await createPopup(post({ title: "Hi", ctaLabel: "Go" }))).status).toBe(400);
    expect((await createPopup(post({ title: "Hi", ctaLabel: "Go", ctaUrl: "javascript:alert(1)" }))).status).toBe(400);
    expect((await createPopup(post({ title: "Hi", ctaLabel: "Go", ctaUrl: "/store" }))).status).toBe(201);
    expect((await createPopup(post({ title: "Hi", ctaLabel: "Go", ctaUrl: "https://ourtalento.com" }))).status).toBe(201);
  });

  it("shows a pop-up once to the right members, until they close it", async () => {
    currentUser.mockResolvedValue((await staff("admin")) as never);
    const everyone = (await json(await createPopup(post({ title: "Welcome", body: "New look!" })))).popup;
    const unpaidOnly = (await json(await createPopup(post({ title: "Join Growth", audience: "unpaid", ctaLabel: "Join", ctaUrl: "/membership" })))).popup;
    const paid = await member(true);
    const free = await member(false);

    // The newest one that fits comes first.
    expect((await json(await nextPopup(app("/api/app/v1/popups", free.token)))).popup).toMatchObject({ id: unpaidOnly.id, cta: { label: "Join", url: "/membership" } });
    expect((await json(await nextPopup(app("/api/app/v1/popups", paid.token)))).popup).toMatchObject({ id: everyone.id, cta: null });

    await seen(app(`/api/app/v1/popups/${unpaidOnly.id}/seen`, free.token, "POST", { clicked: true }), byId(unpaidOnly.id));
    expect((await json(await nextPopup(app("/api/app/v1/popups", free.token)))).popup.id).toBe(everyone.id);
    await seen(app(`/api/app/v1/popups/${everyone.id}/seen`, free.token, "POST", {}), byId(everyone.id));
    await seen(app(`/api/app/v1/popups/${everyone.id}/seen`, free.token, "POST", {}), byId(everyone.id));
    expect((await json(await nextPopup(app("/api/app/v1/popups", free.token)))).popup).toBeNull();
    expect(await Popup.findById(unpaidOnly.id)).toMatchObject({ seenCount: 1, clickCount: 1 });
    expect(await Popup.findById(everyone.id)).toMatchObject({ seenCount: 1, clickCount: 0 });

    // Switched off or expired pop-ups don't show.
    await editPopup(new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ active: false }) }), byId(everyone.id));
    expect((await json(await nextPopup(app("/api/app/v1/popups", paid.token)))).popup).toBeNull();
    await createPopup(post({ title: "Old", endsAt: new Date(Date.now() - 1000).toISOString(), startsAt: new Date(Date.now() - 60_000).toISOString() }));
    expect((await json(await nextPopup(app("/api/app/v1/popups", paid.token)))).popup).toBeNull();

    expect((await deletePopup(new Request("http://localhost"), byId(everyone.id))).status).toBe(200);
  });
});
