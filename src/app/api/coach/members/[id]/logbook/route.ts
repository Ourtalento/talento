import { requireCoach } from "../../../../../../lib/coaching";
import { fail } from "../../../../../../lib/http";
import { collectLogbook, logbookFileName, renderLogbookPdf } from "../../../../../../lib/logbook";
import { canManageMember, teamRouteError } from "../../../../../../lib/showing-up-admin";

export const dynamic = "force-dynamic";

/** A member's logbook for the team: admins and the lead coach for anyone, coaches for their own members. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    if (!(await canManageMember(coach, id))) return fail("Member not found.", 404);
    const book = await collectLogbook(id);
    if (!book) return fail("Member not found.", 404);
    const pdf = await renderLogbookPdf(book);
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${logbookFileName(book.member.name)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return teamRouteError(error);
  }
}
