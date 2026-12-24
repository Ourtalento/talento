import { storeImage } from "../../src/lib/media-storage";

jest.mock("../../src/lib/cloudinary", () => ({
  cloudinary: {
    uploader: {
      upload_stream: jest.fn((_options: unknown, done: (error: unknown, res: unknown) => void) => ({
        end: () => done(null, { secure_url: "https://res.cloudinary.com/demo/image/upload/cover.jpg", public_id: "ourtalento/covers/cover" }),
      })),
    },
  },
}));

const ENV = { ...process.env };
const picture = () => new File([Buffer.from("fake-jpeg-bytes")], "My Cover.jpg", { type: "image/jpeg" });

beforeEach(() => {
  process.env = {
    ...ENV,
    BUNNY_STORAGE_ZONE_NAME: "ourtalento-zone",
    BUNNY_STORAGE_ACCESS_KEY: "zone-password",
    NEXT_PUBLIC_BUNNY_CDN_BASE_URL: "https://cdn.example.b-cdn.net",
    CLOUDINARY_CLOUD_NAME: "demo",
  };
});
afterAll(() => {
  process.env = ENV;
});

describe("picture uploads", () => {
  it("signs uploads the S3 way when the zone is set up for S3", async () => {
    process.env.BUNNY_S3_REGION = "uk";
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(new Response("", { status: 200 }));
    const stored = await storeImage(picture(), "covers");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/uk-s3\.storage\.bunnycdn\.com\/ourtalento-zone\/ourtalento\/covers\/\d+-my-cover\.jpg\?/);
    expect(url).toContain("X-Amz-Signature=");
    expect((init.headers as Record<string, string>).AccessKey).toBeUndefined();
    expect(stored).toMatchObject({ provider: "bunny", url: expect.stringMatching(/^https:\/\/cdn\.example\.b-cdn\.net\/ourtalento\/covers\//) });
    fetchMock.mockRestore();
  });

  it("falls back to Cloudinary when Bunny says Access Denied, without showing the raw reply", async () => {
    process.env.BUNNY_S3_REGION = "uk";
    const denied = '<?xml version="1.0" encoding="utf-8"?><Error><Code>AccessDenied</Code><Message>Access Denied</Message></Error>';
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(new Response(denied, { status: 403 }));
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const stored = await storeImage(picture(), "covers");
    expect(stored).toMatchObject({ provider: "cloudinary", url: "https://res.cloudinary.com/demo/image/upload/cover.jpg" });
    expect(logged).toHaveBeenCalled();
    fetchMock.mockRestore();
    logged.mockRestore();
  });

  it("gives a plain message when Bunny refuses and there's no Cloudinary", async () => {
    delete process.env.BUNNY_S3_REGION;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(new Response("<Error><Code>AccessDenied</Code></Error>", { status: 401 }));
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(storeImage(picture(), "covers")).rejects.toThrow("storage refused it");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/storage\.bunnycdn\.com\/ourtalento-zone\//);
    expect((init.headers as Record<string, string>).AccessKey).toBe("zone-password");
    fetchMock.mockRestore();
    logged.mockRestore();
  });
});
