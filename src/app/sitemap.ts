import type { MetadataRoute } from "next";
import { SITE } from "../lib/site";

// Public marketing pages only. Checkout, dashboards and sign-in pages stay out.
const PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/audit", priority: 0.95 },
  { path: "/brand-build", priority: 0.9 },
  { path: "/growth-circle", priority: 0.8 },
  { path: "/app", priority: 0.8 },
  { path: "/brand-doctor", priority: 0.8 },
  { path: "/about", priority: 0.7 },
  { path: "/workshops", priority: 0.6 },
  { path: "/europe", priority: 0.6 },
  { path: "/contact", priority: 0.5 },
  { path: "/help", priority: 0.5 },
  { path: "/events", priority: 0.5 },
  { path: "/resources", priority: 0.4 },
  { path: "/privacy", priority: 0.3 },
  { path: "/data-protection", priority: 0.3 },
  { path: "/terms", priority: 0.3 },
  { path: "/community-guidelines", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PAGES.map(({ path, priority }) => ({
    url: `${SITE.url}${path === "/" ? "/" : path}`,
    lastModified,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority,
  }));
}
