import { eventAttendees, requireCatalogueTeam, toCsv } from "../../../../../../../lib/catalogue/admin";
import { catalogueTeamError } from "../../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../../lib/coaching";

/** The attendee list as a CSV file. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const { slug } = await params;
    const { attendees } = await eventAttendees(slug);
    const csv = toCsv([
      ["Name", "Email", "Phone", "Ticket", "Booked", "Checked in"],
      ...attendees.map((a) => [a.name, a.email, a.phone, a.ticketCode, a.bookedAt?.toISOString() ?? "", a.checkedInAt?.toISOString() ?? ""]),
    ]);
    return new Response(csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${slug}-attendees.csv"` },
    });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
