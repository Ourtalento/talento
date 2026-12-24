import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LibraryManager, type LibraryRow } from "../../../../components/admin/LibraryManager";
import { libraryStats } from "../../../../lib/catalogue/reviews";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { Entitlement } from "../../../../models/Entitlement";
import { LibraryItem } from "../../../../models/LibraryItem";

export const metadata: Metadata = { title: "Library" };
export const dynamic = "force-dynamic";

type ItemRow = {
  _id: unknown;
  slug: string;
  type: string;
  title: string;
  author?: string;
  description?: string;
  coverUrl?: string;
  tags?: string[];
  pages?: number;
  minutes?: number;
  whatYouGet?: string[];
  lessons?: { title: string; minutes?: number; summary?: string; file?: { publicId?: string; url?: string } }[];
  access: string;
  priceNgn: number;
  pricePoints: number;
  published: boolean;
  file?: { publicId?: string; url?: string; name?: string };
  audio?: { publicId?: string; url?: string; name?: string };
};

export default async function LibraryAdminPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");

  const items = await LibraryItem.find().sort({ position: 1, createdAt: -1 }).limit(500).lean<ItemRow[]>();
  const owners = await Entitlement.aggregate<{ _id: unknown; n: number; sold: number }>([
    { $match: { revokedAt: null } },
    { $group: { _id: "$itemId", n: { $sum: 1 }, sold: { $sum: { $cond: [{ $eq: ["$source", "purchase"] }, 1, 0] } } } },
  ]);
  const ownersOf = new Map(owners.map((o) => [String(o._id), o]));
  const stats = await libraryStats(items.map((i) => i._id));

  const rows: LibraryRow[] = items.map((i) => ({
    slug: i.slug,
    type: i.type,
    title: i.title,
    author: i.author ?? "",
    description: i.description ?? "",
    coverUrl: i.coverUrl ?? "",
    tags: (i.tags ?? []).join(", "),
    pages: i.pages ?? 0,
    minutes: i.minutes ?? 0,
    whatYouGet: (i.whatYouGet ?? []).join("\n"),
    lessons: (i.lessons ?? [])
      .map((l) => [l.title, l.minutes ?? 0, l.file?.url || l.file?.publicId || "", l.summary ?? ""].join(" | "))
      .join("\n"),
    access: i.access === "paid" || i.access === "members" ? i.access : "free",
    priceNgn: i.priceNgn,
    pricePoints: i.pricePoints,
    published: i.published,
    fileName: i.file?.name ?? "",
    fileUrl: i.file?.url ?? "",
    hasUpload: Boolean(i.file?.publicId),
    audioName: i.audio?.name ?? "",
    audioUrl: i.audio?.url ?? "",
    hasAudioUpload: Boolean(i.audio?.publicId),
    hasContent: Boolean(i.file?.publicId || i.file?.url || i.lessons?.length),
    owners: ownersOf.get(String(i._id))?.n ?? 0,
    sold: ownersOf.get(String(i._id))?.sold ?? 0,
    ...(stats.get(String(i._id)) ?? { views: 0, people: 0, finished: 0, average: 0, reviews: 0 }),
  }));

  return <LibraryManager items={rows} />;
}
