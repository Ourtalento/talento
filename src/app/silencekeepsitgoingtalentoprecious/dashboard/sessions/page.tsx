import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SessionsManager } from "../../../../components/admin/SessionsManager";
import { listAppSessions, recentlyActive } from "../../../../lib/admin-people";
import { getCurrentUserDocument } from "../../../../lib/server-auth";

export const metadata: Metadata = { title: "Signed in now | Ourtalento admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SessionsPage() {
  const admin = await getCurrentUserDocument();
  if (!admin || admin.role !== "admin") redirect("/silencekeepsitgoingtalentoprecious/login");
  const [active, sessions] = await Promise.all([recentlyActive(60), listAppSessions()]);
  return <SessionsManager active={active} sessions={sessions} />;
}
