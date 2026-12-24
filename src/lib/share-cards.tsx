import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Community } from "../models/Community";
import { focusSlugOf } from "./communities";
import { getProgress } from "./progress";
import { renderQrPng } from "./qr-code";

/**
 * Branded pictures members share to their socials: their Growth Score, and
 * their profile with a QR code. Portrait 1080 × 1350, which fits Instagram,
 * WhatsApp status, LinkedIn and X.
 */

const SIZE = { width: 1080, height: 1350 };
// The app's orange, so shared pictures match the app.
const GOLD = "#FF742A";
const INK = "#0a0a0a";
const BONE = "#f5f3ee";
const ASH = "#a8a49b";

type Person = {
  _id: unknown;
  firstName: string;
  lastName?: string | null;
  username?: string | null;
  city?: string | null;
  profileImageUrl?: string | null;
  communitySlug?: string | null;
};

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://www.ourtalento.com").replace(/\/+$/, "");
}

/** The public link to someone's profile, by username (or id if they have none). */
export function profileUrl(person: Pick<Person, "_id" | "username">) {
  return `${siteUrl()}/u/${encodeURIComponent(person.username || String(person._id))}`;
}

let assets: Promise<{ logo: string; regular: Buffer; bold: Buffer }> | null = null;
function loadAssets() {
  assets ??= Promise.all([
    readFile(join(process.cwd(), "public/brand/ourtalento-logo-orange.svg")),
    readFile(join(process.cwd(), "public/fonts/GlacialIndifference-Regular.otf")),
    readFile(join(process.cwd(), "public/fonts/GlacialIndifference-Bold.otf")),
  ]).then(([logo, regular, bold]) => ({ logo: `data:image/svg+xml;base64,${logo.toString("base64")}`, regular, bold }));
  return assets;
}

async function render(element: React.ReactElement) {
  const { regular, bold } = await loadAssets();
  return new ImageResponse(element, {
    ...SIZE,
    fonts: [
      { name: "Glacial", data: regular.buffer.slice(regular.byteOffset, regular.byteOffset + regular.byteLength) as ArrayBuffer, weight: 400, style: "normal" },
      { name: "Glacial", data: bold.buffer.slice(bold.byteOffset, bold.byteOffset + bold.byteLength) as ArrayBuffer, weight: 700, style: "normal" },
    ],
    headers: { "Cache-Control": "private, no-store" },
  });
}

const frame = {
  width: "100%",
  height: "100%",
  display: "flex",
  flexDirection: "column" as const,
  justifyContent: "space-between",
  padding: "88px 84px",
  background: `radial-gradient(circle at 50% -5%, rgba(245,184,61,0.38), ${INK} 58%)`,
  color: BONE,
  fontFamily: "Glacial",
};

function Avatar({ person, size }: { person: Person; size: number }) {
  const initials = `${person.firstName?.[0] ?? ""}${person.lastName?.[0] ?? ""}`.toUpperCase() || "O";
  return person.profileImageUrl ? (
    <img src={person.profileImageUrl} width={size} height={size} style={{ borderRadius: size, border: `4px solid ${GOLD}`, objectFit: "cover" }} />
  ) : (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size,
        border: `4px solid ${GOLD}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.38,
        fontWeight: 700,
        background: "#1a1a1a",
        color: GOLD,
      }}
    >
      {initials}
    </div>
  );
}

async function communityName(person: Person) {
  const slug = focusSlugOf(person);
  if (!slug) return "";
  const community = await Community.findOne({ slug }, { name: 1 }).lean<{ name: string }>();
  return community?.name ?? "";
}

/** The Growth Score card. */
export async function growthCard(person: Person) {
  const [{ logo }, progress] = await Promise.all([loadAssets(), getProgress(String(person._id))]);
  const name = `${person.firstName} ${person.lastName ?? ""}`.trim();
  const change = progress.weeklyChange;
  const stats: [string, string][] = [
    [`${progress.streakDays}`, progress.streakDays === 1 ? "day streak" : "day streak"],
    [`${change >= 0 ? "+" : ""}${change}`, "this week"],
    [`${progress.month.showedUp}`, progress.month.showedUp === 1 ? "day shown up this month" : "days shown up this month"],
  ];

  return render(
    <div style={frame}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, letterSpacing: 3, color: GOLD }}>
        <div style={{ width: 14, height: 14, borderRadius: 999, background: GOLD }} />
        MY GROWTH ON OURTALENTO
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <Avatar person={person} size={150} />
        <div style={{ display: "flex", fontSize: 56, fontWeight: 700 }}>{name}</div>
        <div
          style={{
            marginTop: 28,
            width: 420,
            height: 420,
            borderRadius: 420,
            border: `14px solid ${GOLD}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ display: "flex", fontSize: 190, fontWeight: 700, lineHeight: 1 }}>{progress.score}</div>
          <div style={{ display: "flex", fontSize: 34, color: ASH, letterSpacing: 2 }}>GROWTH SCORE</div>
        </div>
        <div style={{ display: "flex", gap: 22, marginTop: 40 }}>
          {stats.map(([value, label]) => (
            <div
              key={label}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 280, padding: "22px 12px", borderRadius: 28, background: "rgba(255,255,255,0.06)" }}
            >
              <div style={{ display: "flex", fontSize: 52, fontWeight: 700, color: GOLD }}>{value}</div>
              <div style={{ display: "flex", fontSize: 24, color: ASH, textAlign: "center" }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <img src={logo} width={249} height={60} />
        <div style={{ display: "flex", fontSize: 28, color: ASH }}>{profileUrl(person).replace(/^https?:\/\/(www\.)?/, "")}</div>
      </div>
    </div>
  );
}

/** The profile card, with a QR code to the public profile. */
export async function profileCard(person: Person) {
  const [{ logo }, community] = await Promise.all([loadAssets(), communityName(person)]);
  const url = profileUrl(person);
  const qr = `data:image/png;base64,${renderQrPng(url, 10, 4).toString("base64")}`;
  const name = `${person.firstName} ${person.lastName ?? ""}`.trim();
  const details = [person.username ? `@${person.username}` : "", community, person.city ?? ""].filter(Boolean).join("  ·  ");

  return render(
    <div style={frame}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, letterSpacing: 3, color: GOLD }}>
        <div style={{ width: 14, height: 14, borderRadius: 999, background: GOLD }} />
        FIND ME ON OURTALENTO
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <Avatar person={person} size={190} />
        <div style={{ display: "flex", fontSize: 64, fontWeight: 700, marginTop: 8 }}>{name}</div>
        {details ? <div style={{ display: "flex", fontSize: 30, color: ASH }}>{details}</div> : null}
        <div style={{ display: "flex", marginTop: 44, padding: 22, borderRadius: 36, background: "#ffffff" }}>
          <img src={qr} width={440} height={440} />
        </div>
        <div style={{ display: "flex", fontSize: 30, color: BONE, marginTop: 18 }}>Scan to see my profile</div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <img src={logo} width={249} height={60} />
        <div style={{ display: "flex", fontSize: 28, color: ASH }}>{url.replace(/^https?:\/\//, "")}</div>
      </div>
    </div>
  );
}
