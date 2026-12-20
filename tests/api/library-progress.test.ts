import { POST as openItem } from "../../src/app/api/app/v1/library/[slug]/open/route";
import { GET as getProgress, POST as postProgress } from "../../src/app/api/app/v1/library/progress/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { LibraryItem } from "../../src/models/LibraryItem";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));

const json = async (response: Response) => (await response.json()).data;

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function person() {
  const user = await createStudent({ emailVerified: true });
  const { accessToken } = await issueAppTokens(user.toObject());
  return accessToken;
}

async function course() {
  const author = await User.create({ firstName: "P", lastName: "E", email: `a${Math.random()}@example.com`, passwordHash: "x", phone: "0", role: "coach", isLeadCoach: true });
  return LibraryItem.create({
    title: "Personal brand course",
    slug: "personal-brand-course",
    type: "course",
    access: "free",
    published: true,
    createdBy: author._id,
    lessons: [
      { key: "intro", title: "Intro", file: { url: "https://cdn.example/intro.mp4" } },
      { key: "story", title: "Your story", file: { url: "https://docs.example/story.pdf" } },
    ],
  });
}

beforeAll(async () => {
  await resetDatabase();
});
beforeEach(resetDatabase);
afterAll(disconnectDatabase);

describe("Library progress", () => {
  it("keeps finished lessons and the last page on the server, only adding lessons", async () => {
    await course();
    const token = await person();
    const other = await person();
    const save = (t: string, items: unknown) => postProgress(authed("/x", "POST", t, { items }));

    // The one-time upload from the phone: an unknown item and lesson are skipped.
    const first = await json(
      await save(token, [
        { id: "personal-brand-course", completedLessons: ["intro", "made-up"], page: 4 },
        { id: "no-such-item", completedLessons: ["x"] },
      ])
    );
    expect(first.saved).toBe(1);
    expect(first.progress).toEqual([{ id: "personal-brand-course", completedLessons: ["intro"], page: 4 }]);

    await save(token, [{ id: "personal-brand-course", completedLessons: ["story", "intro"] }]);
    const mine = await json(await getProgress(authed("/x", "GET", token)));
    expect(mine.progress).toEqual([{ id: "personal-brand-course", completedLessons: ["intro", "story"], page: 4 }]);

    // Someone else's progress is their own.
    expect((await json(await getProgress(authed("/x", "GET", other)))).progress).toEqual([]);
    expect((await save(token, [])).status).toBe(400);
  });

  it("says whether a lesson plays in the app or opens in the browser", async () => {
    await course();
    const token = await person();
    const open = (lesson: string) => openItem(authed("/x", "POST", token, { lesson }), { params: Promise.resolve({ slug: "personal-brand-course" }) });
    expect(await json(await open("intro"))).toMatchObject({ url: "https://cdn.example/intro.mp4", kind: "video" });
    expect(await json(await open("story"))).toMatchObject({ kind: "file" });
  });
});
