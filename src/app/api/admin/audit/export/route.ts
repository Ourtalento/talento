import { toCsv } from "../../../../../lib/catalogue/admin";
import { listAudit } from "../../../../../lib/admin-security";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

export const dynamic = "force-dynamic";

/** The audit log as a CSV, with the same filters as the page (up to 5,000 rows). */
export async function GET(request: Request) {
  try {
    await requireAdminUser();
    const url = new URL(request.url);
    const filters = {
      q: url.searchParams.get("q") ?? "",
      category: url.searchParams.get("category") ?? "",
      severity: url.searchParams.get("severity") ?? "",
      days: Number(url.searchParams.get("days")) || 0,
    };
    const rows: (string | number)[][] = [["When (UTC)", "Who", "Email", "Role", "Action", "Area", "Level", "What happened", "About", "Device", "IP"]];
    for (let page = 1; page <= 100; page += 1) {
      const result = await listAudit({ ...filters, page });
      for (const e of result.entries) {
        rows.push([e.at, e.actor, e.actorEmail, e.actorRole, e.action, e.category, e.severity, e.summary, e.target, e.device, e.ip]);
      }
      if (page >= result.pages || rows.length > 5000) break;
    }
    return new Response(toCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ourtalento-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return teamRouteError(error);
  }
}
