import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuditLogView } from "../../../../components/admin/AuditLogView";
import { listAudit } from "../../../../lib/admin-security";
import { getCurrentUserDocument } from "../../../../lib/server-auth";

export const metadata: Metadata = { title: "Audit log | Ourtalento admin", robots: { index: false } };
export const dynamic = "force-dynamic";

type Params = { q?: string; category?: string; severity?: string; days?: string; page?: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<Params> }) {
  const admin = await getCurrentUserDocument();
  if (!admin || admin.role !== "admin") redirect("/silencekeepsitgoingtalentoprecious/login");
  const params = await searchParams;
  const result = await listAudit({ ...params, page: Number(params.page) || 1, days: Number(params.days) || 0 });
  return <AuditLogView {...result} />;
}
