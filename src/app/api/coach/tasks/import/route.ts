import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";
import { importTasksCsv, teamRouteError, TeamActionError } from "../../../../../lib/showing-up-admin";

export const maxDuration = 120;

/** Upload a spreadsheet (CSV) of tasks: { csv: "email,goal,day,title,minutes,tip\n…" }. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    const body = await request.json().catch(() => ({}));
    const csv = typeof body.csv === "string" ? body.csv : "";
    if (!csv.trim()) throw new TeamActionError("Choose a CSV file.");
    if (csv.length > 1_000_000) throw new TeamActionError("That file is too big. Split it into smaller files.");
    return ok(await importTasksCsv(coach, csv));
  } catch (error) {
    return teamRouteError(error);
  }
}
