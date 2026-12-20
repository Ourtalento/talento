import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { GiftForm, LibraryForm } from "../../../../components/coach/CatalogueForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { naira } from "../../../../lib/catalogue/common";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { Entitlement } from "../../../../models/Entitlement";
import { LibraryItem } from "../../../../models/LibraryItem";

export const metadata: Metadata = { title: "Library" };

const ACCESS: Record<string, string> = { free: "Free", members: "Members", paid: "Paid" };
const TYPES: Record<string, string> = { ebook: "Ebook", audiobook: "Audiobook", template: "Template", video: "Video", course: "Course" };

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
};

export default async function LibraryAdminPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");

  const items = await LibraryItem.find().sort({ position: 1, createdAt: -1 }).limit(300).lean<ItemRow[]>();
  const owners = await Entitlement.aggregate<{ _id: unknown; n: number }>([
    { $match: { revokedAt: null } },
    { $group: { _id: "$itemId", n: { $sum: 1 } } },
  ]);
  const ownersOf = new Map(owners.map((o) => [String(o._id), o.n]));

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Library"
        title={
          <>
            Books, audio and <Accent>courses.</Accent>
          </>
        }
        description="Free items are open to everyone signed in, members’ items to the Growth Circle, and paid items to people who buy them. Files stay private and open through links that expire."
      />
      <Panel title={`In the Library (${items.length})`}>
        {items.length ? (
          <ul className="space-y-4">
            {items.map((i) => (
              <li key={i.slug} className="space-y-3 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
                <div>
                  <p className="text-bone">{i.title}</p>
                  <p className="text-sm text-ash">
                    {TYPES[i.type]} · {ACCESS[i.access]}
                    {i.access === "paid" ? ` · ${naira(i.priceNgn)} · ${ownersOf.get(String(i._id)) ?? 0} owners` : ""} · {i.published ? "Listed" : "Draft"}
                    {i.file?.publicId || i.file?.url || i.lessons?.length ? "" : " · no file yet"}
                  </p>
                </div>
                {i.access !== "free" && <GiftForm slug={i.slug} />}
                <details>
                  <summary className="cursor-pointer text-sm text-gold">Edit</summary>
                  <div className="mt-4">
                    <LibraryForm
                      item={{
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
                        access: i.access,
                        priceNgn: i.priceNgn,
                        pricePoints: i.pricePoints,
                        published: i.published,
                        fileName: i.file?.name ?? "",
                        fileUrl: i.file?.url ?? "",
                        hasUpload: Boolean(i.file?.publicId),
                      }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="The Library is empty" body="Add the first item below." />
        )}
      </Panel>
      <Panel title="Add to the Library">
        <LibraryForm />
      </Panel>
    </div>
  );
}
