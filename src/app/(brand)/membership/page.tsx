import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserDocument } from "../../../lib/server-auth";

export const metadata: Metadata = { title: "Growth Circle membership", robots: { index: false, follow: false } };

const TARGET = "/dashboard/circle/membership";

/**
 * A short, easy link (ourtalento.com/membership) for people who use the app
 * and want to pay for the Growth Circle on the website: log in if needed,
 * then straight to their membership and the pay button.
 */
export default async function MembershipShortcut() {
  const user = await getCurrentUserDocument();
  redirect(user ? TARGET : `/login?next=${encodeURIComponent(TARGET)}`);
}
