import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SecurityView } from "../../../../components/admin/SecurityView";
import { securityOverview } from "../../../../lib/admin-security";
import { getCurrentUserDocument } from "../../../../lib/server-auth";

export const metadata: Metadata = { title: "Security | Ourtalento admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const admin = await getCurrentUserDocument();
  if (!admin || admin.role !== "admin") redirect("/silencekeepsitgoingtalentoprecious/login");
  return <SecurityView overview={await securityOverview()} />;
}
