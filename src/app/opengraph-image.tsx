import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Ourtalento: personal brand consulting and coaching. It is impossible for you not to be great.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview card shown when an Ourtalento link is shared (WhatsApp, LinkedIn, X, Google). */
export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public/brand/ourtalento-logo.svg"));
  const logoSrc = `data:image/svg+xml;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(circle at 50% -10%, rgba(245,184,61,0.35), #0a0a0a 60%)",
          color: "#f5f3ee",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, letterSpacing: 2, color: "#f5b83d" }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: "#f5b83d" }} />
          PERSONAL BRAND CONSULTING & COACHING
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>
          <span>It is impossible for you</span>
          <span style={{ display: "flex" }}>
            not to be&nbsp;<span style={{ color: "#f5b83d", fontStyle: "italic" }}>great.</span>
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 30 }}>
          <img src={logoSrc} width={249} height={60} />
          <span style={{ color: "#a8a49b" }}>Brand Sprint · Brand Build · Growth Circle</span>
        </div>
      </div>
    ),
    size
  );
}
