import { sendPushToUser } from "../../src/lib/app-push";
import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { checkInMessage, encouragement, sendCheckIns, sendMorningNudges, sendNewYearGreeting } from "../../src/lib/task-nudges";
import { DeviceToken } from "../../src/models/DeviceToken";
import { Goal } from "../../src/models/Goal";
import { Task } from "../../src/models/Task";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/app-push", () => ({
  sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }),
  sendPushToMany: jest.fn().mockResolvedValue({ sent: 1 }),
}));
jest.setTimeout(30_000);

const push = jest.mocked(sendPushToUser);
let n = 0;

async function person(overrides: Record<string, unknown> = {}, phone = true) {
  n += 1;
  const user = await createStudent({ emailVerified: true, firstName: `P${n}`, email: `p${n}@example.com`, ...overrides });
  if (phone) await DeviceToken.create({ userId: user._id, token: `ExponentPushToken[p${n}]`, platform: "android" });
  return user;
}

async function task(userId: unknown, day: string, done: boolean, title = "Record a reel") {
  const goal = (await Goal.findOne({ userId })) ?? (await Goal.create({ userId, title: "Grow my brand" }));
  return Task.create({ userId, goalId: goal._id, title, day, done });
}

beforeEach(async () => {
  await resetDatabase();
  push.mockClear();
});
afterAll(disconnectDatabase);

describe("daily pushes", () => {
  it("encourages members with nothing planned in the morning, once, and respects the switch", async () => {
    const now = new Date();
    const day = lagosDay(now);
    const planner = await person();
    await task(planner._id, day, false);
    const free = await person();
    const muted = await person({ reminderPrefs: { morning: false, evening: true, streak: true } });
    await person({}, false); // no phone: nothing to send to
    await person({ role: "coach" });

    expect(await sendMorningNudges(now)).toEqual({ morningPlans: 1, checkIns: 0, encouraged: 1 });
    const to = push.mock.calls.map((c) => String(c[0]));
    expect(to).toEqual([String(planner._id), String(free._id)]);
    expect(to).not.toContain(String(muted._id));
    expect(push.mock.calls[1][1].data).toEqual({ url: "/goals" });
    expect(await sendMorningNudges(now)).toEqual({ morningPlans: 0, checkIns: 0, encouraged: 0 });
  });

  it("checks in at 12, 3, 6 and 9 only with open tasks, and encourages everyone else at 3", async () => {
    const now = new Date();
    const day = lagosDay(now);
    const busy = await person();
    await task(busy._id, day, false, "Post a carousel");
    const finished = await person();
    await task(finished._id, day, true);
    const off = await person({ reminderPrefs: { morning: true, evening: false, streak: true } });
    await task(off._id, day, false);

    expect(await sendCheckIns("noon", now)).toEqual({ checkIns: 1, encouraged: 0 });
    expect(push.mock.calls[0][1]).toMatchObject({ title: `1 task still open, ${busy.firstName}` });
    expect(await sendCheckIns("noon", now)).toEqual({ checkIns: 0, encouraged: 0 });

    push.mockClear();
    expect(await sendCheckIns("afternoon", now)).toEqual({ checkIns: 1, encouraged: 2 });
    const byId = new Map(push.mock.calls.map((c) => [String(c[0]), c[1]]));
    expect(byId.get(String(busy._id))?.title).toBe(`It’s 3 PM, ${busy.firstName}`);
    expect(byId.has(String(finished._id))).toBe(true);
    // Check-ins switched off, but the 3 PM encouragement still comes.
    expect(byId.has(String(off._id))).toBe(true);

    expect(await sendCheckIns("six", now)).toMatchObject({ checkIns: 1 });
    expect(await sendCheckIns("night", now)).toMatchObject({ checkIns: 1 });
  });

  it("words the check-ins by time of day", () => {
    const open = [{ title: "A" }, { title: "B" }, { title: "C" }] as never[];
    expect(checkInMessage("noon", "Ada", open).body).toBe("Midday check: A, B and more. Start with one now.");
    expect(checkInMessage("six", "Ada", open.slice(0, 1)).body).toBe("“A” is still open. There’s still time today.");
    expect(encouragement("morning", "Ada", "2026-12-26").title).toMatch(/Ada/);
    expect(encouragement("morning", "Ada", "2027-01-01")).toMatchObject({ title: "Happy New Year, Ada!" });
    expect(encouragement("morning", "Ada", "2027-01-01").body).toMatch(/first goals for 2027/);
  });

  it("greets everyone on the app at New Year, once, and only on 1 January", async () => {
    const member = await person();
    const coach = await person({ role: "coach" });
    await person({ deletedAt: new Date() });
    await person({}, false);

    expect(await sendNewYearGreeting(new Date("2026-12-30T23:10:00Z"))).toEqual({ greeted: 0 });
    // 23:10 UTC on 31 December is 00:10 on 1 January in Lagos.
    const midnight = new Date("2026-12-31T23:10:00Z");
    expect(await sendNewYearGreeting(midnight)).toEqual({ greeted: 2 });
    expect(push.mock.calls.map((c) => String(c[0])).sort()).toEqual([String(member._id), String(coach._id)].sort());
    expect(push.mock.calls[0][1]).toMatchObject({ title: "Happy New Year from Ourtalento!" });
    expect(push.mock.calls[0][1].body).toMatch(/Cheers to 2027/);
    expect(await sendNewYearGreeting(midnight)).toEqual({ greeted: 0 });
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
