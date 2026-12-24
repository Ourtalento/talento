import { POST as openItem } from "../../src/app/api/app/v1/library/[slug]/open/route";
import { GET as libraryItem } from "../../src/app/api/app/v1/library/[slug]/route";
import { DELETE as deleteLibraryReview, GET as libraryReviews, POST as rateLibrary } from "../../src/app/api/app/v1/library/[slug]/reviews/route";
import { POST as viewItem } from "../../src/app/api/app/v1/library/[slug]/view/route";
import { POST as rateProduct } from "../../src/app/api/app/v1/products/[slug]/reviews/route";
import { GET as productDetail } from "../../src/app/api/app/v1/products/[slug]/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { adminItemActivity, libraryStats, setReviewHidden } from "../../src/lib/catalogue/reviews";
import { LibraryItem } from "../../src/models/LibraryItem";
import { LibraryView } from "../../src/models/LibraryView";
import { Order } from "../../src/models/Order";
import { Product } from "../../src/models/Product";
import { Review } from "../../src/models/Review";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));

const json = async (response: Response) => (await response.json()).data;
const slug = (s: string) => ({ params: Promise.resolve({ slug: s }) });

function authed(method: string, token: string, body?: unknown) {
  return new Request("http://localhost/x", {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function person() {
  const user = await createStudent({ emailVerified: true });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken, id: String(user._id) };
}

async function guide() {
  const author = await User.create({ firstName: "P", lastName: "E", email: `a${Math.random()}@example.com`, passwordHash: "x", phone: "0", role: "coach", isLeadCoach: true });
  return LibraryItem.create({
    title: "Brand video",
    slug: "brand-video",
    type: "video",
    access: "free",
    published: true,
    createdBy: author._id,
    file: { url: "https://cdn.example/brand.mp4" },
  });
}

beforeAll(async () => {
  await resetDatabase();
}, 30_000);
beforeEach(resetDatabase);
afterAll(disconnectDatabase);

describe("Library views", () => {
  it("counts opens per person and keeps the furthest progress", async () => {
    const item = await guide();
    const ada = await person();
    const bola = await person();
    await openItem(authed("POST", ada.token, {}), slug("brand-video"));
    await openItem(authed("POST", ada.token, {}), slug("brand-video"));
    await openItem(authed("POST", bola.token, {}), slug("brand-video"));

    expect((await json(await viewItem(authed("POST", ada.token, { progress: 50 }), slug("brand-video"))))).toEqual({ progress: 50, finished: false });
    // Going back to 25% doesn't lower it.
    expect((await json(await viewItem(authed("POST", ada.token, { progress: 25 }), slug("brand-video"))))).toEqual({ progress: 50, finished: false });
    expect((await json(await viewItem(authed("POST", ada.token, { progress: 100 }), slug("brand-video"))))).toEqual({ progress: 100, finished: true });
    expect((await viewItem(authed("POST", ada.token, { progress: 140 }), slug("brand-video"))).status).toBe(400);

    expect(await LibraryView.countDocuments({ itemId: item._id })).toBe(2);
    const stats = (await libraryStats([item._id])).get(String(item._id));
    expect(stats).toMatchObject({ views: 3, people: 2, finished: 1 });
    const activity = await adminItemActivity("library", String(item._id));
    expect(activity.views).toHaveLength(2);
    expect(activity.views.find((v) => v.email === ada.user.email)).toMatchObject({ opens: 2, finished: true });
  });
});

describe("ratings and reviews", () => {
  it("lets people who opened an item rate it once, change it, and see the average", async () => {
    const item = await guide();
    const ada = await person();
    const bola = await person();
    const rate = (token: string, body: unknown) => rateLibrary(authed("POST", token, body), slug("brand-video"));

    // Not opened yet: no rating.
    const before = await json(await libraryReviews(authed("GET", ada.token), slug("brand-video")));
    expect(before).toMatchObject({ canReview: false, mine: null, rating: { average: 0, count: 0 } });
    expect((await rate(ada.token, { rating: 5 })).status).toBe(403);

    await openItem(authed("POST", ada.token, {}), slug("brand-video"));
    await openItem(authed("POST", bola.token, {}), slug("brand-video"));
    expect((await rate(ada.token, { rating: 0 })).status).toBe(400);
    expect((await rate(ada.token, { rating: 4.5 })).status).toBe(400);
    await rate(ada.token, { rating: 5, text: "So clear" });
    await rate(ada.token, { rating: 4, text: "Clear, a bit long" });
    const after = await json(await rate(bola.token, { rating: 2 }));
    expect(after.rating).toEqual({ average: 3, count: 2 });
    expect(await Review.countDocuments({ itemId: item._id })).toBe(2);
    expect(after.reviews.find((r: { mine: boolean }) => r.mine)).toMatchObject({ rating: 2 });

    const detail = await json(await libraryItem(authed("GET", ada.token), slug("brand-video")));
    expect(detail.item.rating).toEqual({ average: 3, count: 2 });

    // The team hides Bola's: it drops out of the average and the list, and stays hidden if edited.
    const bolaReview = await Review.findOne({ userId: bola.user._id });
    await setReviewHidden(String(bolaReview._id), true, ada.user._id);
    await rate(bola.token, { rating: 1, text: "edited" });
    const hidden = await json(await libraryReviews(authed("GET", ada.token), slug("brand-video")));
    expect(hidden.rating).toEqual({ average: 4, count: 1 });
    expect(hidden.reviews).toHaveLength(1);
    const theirs = await json(await libraryReviews(authed("GET", bola.token), slug("brand-video")));
    expect(theirs.mine).toMatchObject({ rating: 1, hidden: true });
    const stats = (await libraryStats([item._id])).get(String(item._id));
    expect(stats).toMatchObject({ average: 4, reviews: 1 });
    expect((await adminItemActivity("library", String(item._id))).reviews).toHaveLength(2);

    expect((await deleteLibraryReview(authed("DELETE", ada.token), slug("brand-video"))).status).toBe(204);
    expect(await Review.countDocuments({ itemId: item._id })).toBe(1);
  });

  it("lets only people who paid for a product rate it", async () => {
    const product = await Product.create({
      name: "Brand tee",
      slug: "brand-tee",
      category: "apparel",
      published: true,
      variants: [{ sku: "TEE-M", size: "M", priceNgn: 15000, stock: 4 }],
    });
    const ada = await person();
    const bola = await person();
    const item = { type: "product", refId: product._id, slug: "brand-tee", sku: "TEE-M", name: "Brand tee", qty: 1, unitPrice: 15000 };
    await Order.create({ userId: ada.user._id, amount: 15000, listPrice: 15000, reference: `r-${Math.random()}`, status: "paid", offer: "catalogue", items: [item] });
    await Order.create({ userId: bola.user._id, amount: 15000, listPrice: 15000, reference: `r-${Math.random()}`, status: "pending", offer: "catalogue", items: [item] });

    expect((await rateProduct(authed("POST", ada.token, { rating: 5 }), slug("brand-tee"))).status).toBe(200);
    expect((await rateProduct(authed("POST", bola.token, { rating: 1 }), slug("brand-tee"))).status).toBe(403);
    const detail = await json(await productDetail(authed("GET", ada.token), slug("brand-tee")));
    expect(detail.product.rating).toEqual({ average: 5, count: 1 });
  });
});
