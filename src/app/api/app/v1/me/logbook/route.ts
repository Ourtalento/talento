import { requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { collectLogbook, logbookFileName, renderLogbookPdf } from "../../../../../../lib/logbook";
import { fail } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";

/** The signed-in member's own logbook, as a PDF. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const book = await collectLogbook(user._id);
    if (!book) return fail("Account not found.", 404);
    const pdf = await renderLogbookPdf(book);
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${logbookFileName(book.member.name)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleAppError(error);
  }
}
