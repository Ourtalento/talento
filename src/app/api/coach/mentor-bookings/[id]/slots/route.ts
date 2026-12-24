import { bookingSlots } from "../../../../../../lib/admin-bookings";
import { ok } from "../../../../../../lib/http";
import { requirePortalUser } from "../../../../../../lib/staff";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";

export const dynamic = "force-dynamic";

/** Open times with the booking's host on a day (?day=YYYY-MM-DD), for moving it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePortalUser(["coach", "mentor"]);
    const { id } = await params;
    const day = new URL(request.url).searchParams.get("day") ?? "";
    return ok({ slots: await bookingSlots(user, id, day) });
  } catch (error) {
    return teamRouteError(error);
  }
}
