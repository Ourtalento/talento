import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Smartphone, Users } from "lucide-react";
import { Accent, Container } from "../../../../components/brand/primitives";
import { findPublicProfile } from "../../../../lib/public-profile";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const person = await findPublicProfile(handle);
  if (!person) return { title: "Profile not found", robots: { index: false } };
  const name = `${person.firstName} ${person.lastName}`.trim();
  return {
    title: `${name} on Ourtalento`,
    description: `${person.firstName} is growing with Ourtalento${person.community ? ` in the ${person.community} community` : ""}. Join them.`,
    robots: { index: false },
  };
}

/**
 * Someone's public profile: where their shared link and QR code lead.
 * In the app, "Open in the app" goes straight to their profile there; anyone
 * new is pointed to the app to join.
 */
export default async function PublicProfilePage({ params }: Props) {
  const { handle } = await params;
  const person = await findPublicProfile(handle);
  if (!person) notFound();
  const name = `${person.firstName} ${person.lastName}`.trim();
  const initials = `${person.firstName[0] ?? ""}${person.lastName[0] ?? ""}`.toUpperCase();
  const since = person.memberSince?.toLocaleDateString("en-NG", { month: "long", year: "numeric" });

  return (
    <Container className="flex min-h-[80vh] items-center justify-center py-32">
      <div className="w-full max-w-md rounded-[2rem] bg-ink-900/80 p-8 text-center ring-1 ring-white/10 backdrop-blur">
        {person.photo ? (
          <img src={person.photo} alt="" className="mx-auto size-28 rounded-full object-cover ring-4 ring-gold" />
        ) : (
          <div className="mx-auto grid size-28 place-items-center rounded-full bg-ink-950 text-3xl font-semibold text-gold ring-4 ring-gold">{initials}</div>
        )}
        <h1 className="mt-6 text-3xl font-semibold text-bone">
          {person.firstName} <Accent>{person.lastName}</Accent>
        </h1>
        {person.username ? <p className="mt-1 text-ash">@{person.username}</p> : null}

        <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm text-ash">
          {person.community ? (
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 ring-white/10">
              <Users className="size-4 text-gold" /> {person.community}
            </span>
          ) : null}
          {person.city ? (
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 ring-white/10">
              <MapPin className="size-4 text-gold" /> {person.city}
            </span>
          ) : null}
        </div>

        {person.about ? <p className="mt-6 whitespace-pre-line text-left text-bone/90">{person.about}</p> : null}
        {since ? <p className="mt-6 text-xs text-smoke">On Ourtalento since {since}</p> : null}

        <div className="mt-8 space-y-3">
          <a
            href={`ourtalento://member/${person.id}`}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gold font-medium text-on-gold"
          >
            <Smartphone className="size-4" /> Open {person.firstName}&apos;s profile in the app
          </a>
          <Link href="/app" className="flex h-12 w-full items-center justify-center rounded-full text-bone ring-1 ring-white/15 hover:ring-gold/60">
            New to Ourtalento? Get the app and join {person.firstName}
          </Link>
        </div>
        <p className="mt-4 text-xs text-smoke">{name} shared this link from the Ourtalento app.</p>
      </div>
    </Container>
  );
}
