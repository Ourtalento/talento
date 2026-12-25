import { checkFile } from "../../src/lib/media-check";

const ENV = {
  BUNNY_STREAM_LIBRARY_ID: "123",
  BUNNY_STREAM_API_KEY: "stream-key",
  BUNNY_STREAM_CDN_HOST: "vz-test.b-cdn.net",
  BUNNY_STORAGE_ZONE_NAME: "zone",
  BUNNY_STORAGE_ACCESS_KEY: "storage-key",
  BUNNY_STORAGE_ENDPOINT: "storage.bunnycdn.com",
  NEXT_PUBLIC_BUNNY_CDN_BASE_URL: "https://pull.b-cdn.net",
  BUNNY_PRIVATE_CDN_BASE_URL: "https://private.b-cdn.net",
  BUNNY_CDN_TOKEN_KEY: "token-key",
};

type Reply = { status: number; body?: unknown; type?: string };
function fakeFetch(route: (url: string, headers: Record<string, string>) => Reply) {
  return jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
    const reply = route(String(input), (init?.headers ?? {}) as Record<string, string>);
    const body = typeof reply.body === "string" || reply.body === undefined ? (reply.body as string | undefined) ?? "ok" : JSON.stringify(reply.body);
    return new Response(reply.status === 204 ? null : body, { status: reply.status, headers: { "content-type": reply.type ?? "application/octet-stream" } });
  });
}

beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => jest.restoreAllMocks());

describe("check playback", () => {
  it("says the audio upload never finished when the file isn't in storage", async () => {
    fakeFetch((url) => (url.startsWith("https://storage.bunnycdn.com/") ? { status: 404 } : { status: 200 }));
    const report = await checkFile("Audio version", { publicId: "bunny:library/2026/12/book.mp3", name: "book.mp3" });
    expect(report).toMatchObject({ where: "Bunny Storage", format: "audio", ok: false });
    expect(report!.verdict).toMatch(/upload didn’t finish/);
  });

  it("blames the token key when the signed link is refused", async () => {
    fakeFetch((url) => (url.startsWith("https://private.b-cdn.net/") ? { status: 403 } : { status: 206, type: "audio/mpeg" }));
    const report = await checkFile("Audio version", { publicId: "bunny:library/2026/12/book.mp3", name: "book.mp3" });
    expect(report!.ok).toBe(false);
    expect(report!.verdict).toMatch(/BUNNY_CDN_TOKEN_KEY/);
  });

  it("passes a stored file Bunny serves", async () => {
    fakeFetch(() => ({ status: 206, type: "audio/mpeg" }));
    const report = await checkFile("Audio version", { publicId: "bunny:library/2026/12/book.mp3", name: "book.mp3" });
    expect(report).toMatchObject({ ok: true });
  });

  it("points at Stream security when the video link is refused", async () => {
    fakeFetch((url) =>
      url.startsWith("https://video.bunnycdn.com/")
        ? { status: 200, body: { status: 4, length: 46, availableResolutions: "240p,360p,720p" }, type: "application/json" }
        : { status: 403 }
    );
    const report = await checkFile("Main file", { publicId: "bunnystream:abc-123", resourceType: "video" });
    expect(report).toMatchObject({ where: "Bunny Stream", ok: false });
    expect(report!.verdict).toMatch(/Block direct URL file access/);
    expect(report!.checks.find((c) => c.label === "Video status")!.detail).toMatch(/finished; 46 s/);
  });

  it("says the video is still being prepared", async () => {
    fakeFetch(() => ({ status: 200, body: { status: 3, encodeProgress: 40, availableResolutions: "" }, type: "application/json" }));
    const report = await checkFile("Main file", { publicId: "bunnystream:abc-123", resourceType: "video" });
    expect(report!.checks[1].detail).toMatch(/transcoding \(40%\)/);
  });

  it("says when Bunny has no such video", async () => {
    fakeFetch(() => ({ status: 404 }));
    const report = await checkFile("Main file", { publicId: "bunnystream:gone", resourceType: "video" });
    expect(report!.verdict).toMatch(/isn’t in Bunny Stream/);
  });
});
