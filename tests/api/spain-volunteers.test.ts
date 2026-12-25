import { POST } from "../../src/app/api/spain-volunteers/route";
import { sendSpainVolunteerEmail } from "../../src/lib/mailer";

jest.mock("../../src/lib/mailer", () => ({ sendSpainVolunteerEmail: jest.fn().mockResolvedValue(undefined) }));

const send = jest.mocked(sendSpainVolunteerEmail);

function form(overrides: Record<string, string | File | null> = {}) {
  const data = new FormData();
  const base: Record<string, string | File | null> = {
    fullName: "Ana García",
    email: "Ana@Example.com",
    phone: "+34 600 000 000",
    city: "Madrid",
    role: "content",
    spanish: "A little",
    about: "I love making videos.",
    livesInSpain: "yes",
    cv: new File([new Uint8Array([37, 80, 68, 70])], "my cv.pdf", { type: "application/pdf" }),
    ...overrides,
  };
  for (const [key, value] of Object.entries(base)) if (value !== null) data.append(key, value);
  return new Request("http://localhost/api/spain-volunteers", { method: "POST", body: data });
}

const message = async (r: Response) => (await r.json()).message;

beforeEach(() => {
  send.mockClear();
  jest.useRealTimers();
});

describe("Spain volunteer applications", () => {
  it("emails the application to support with the CV attached", async () => {
    jest.useFakeTimers({ now: new Date("2026-12-26T10:00:00Z"), doNotFake: ["nextTick", "setImmediate"] });
    const res = await POST(form());
    expect(res.status).toBe(201);
    expect(send).toHaveBeenCalledTimes(1);
    const sent = send.mock.calls[0][0];
    expect(sent).toMatchObject({ fullName: "Ana García", email: "ana@example.com", city: "Madrid", role: "Social media & content creator" });
    expect(sent.cv).toMatchObject({ filename: "CV-Ana-García.pdf", contentType: "application/pdf" });
    expect(Buffer.from(sent.cv.content, "base64").toString()).toBe("%PDF");
  });

  it("only takes people living in Spain, with a PDF or Word CV under 4 MB", async () => {
    jest.useFakeTimers({ now: new Date("2026-12-26T10:00:00Z"), doNotFake: ["nextTick", "setImmediate"] });
    expect(await message(await POST(form({ livesInSpain: null })))).toMatch(/only for people living in Spain/);
    expect(await message(await POST(form({ cv: null })))).toBe("Attach your CV.");
    expect(await message(await POST(form({ cv: new File(["x"], "cv.png", { type: "image/png" }) })))).toMatch(/PDF or Word/);
    expect(await message(await POST(form({ cv: new File([new Uint8Array(4 * 1024 * 1024 + 1)], "cv.pdf", { type: "application/pdf" }) })))).toMatch(/under 4 MB/);
    expect(await message(await POST(form({ role: "boss" })))).toMatch(/Choose the role/);
    expect(await message(await POST(form({ email: "nope" })))).toMatch(/valid email/);
    expect(send).not.toHaveBeenCalled();
  });

  it("quietly drops bots and closes after 29 December", async () => {
    jest.useFakeTimers({ now: new Date("2026-12-26T10:00:00Z"), doNotFake: ["nextTick", "setImmediate"] });
    expect((await POST(form({ website: "spam.example" }))).status).toBe(201);
    expect(send).not.toHaveBeenCalled();

    jest.setSystemTime(new Date("2026-12-29T22:59:00Z"));
    expect((await POST(form())).status).toBe(201);
    jest.setSystemTime(new Date("2026-12-29T23:00:00Z"));
    const late = await POST(form());
    expect(late.status).toBe(410);
    expect(await message(late)).toMatch(/closed/);
  });
});
