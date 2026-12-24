import { bookingDetail, manageBooking } from "../../../../../lib/admin-bookings";
import { ok } from "../../../../../lib/http";
import { requirePortalUser } from "../../../../../lib/staff";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

export const dynamic = "force-dynamic";

async function actor() {
  // Coaches and mentors host calls; admins and lead coaches manage all of them.
  return requirePortalUser(["coach", "mentor"]);
}

/** One booking for the panel: member, host, call, notes and history. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return ok({ booking: await bookingDetail(await actor(), id) });
  } catch (error) {
    return teamRouteError(error);
  }
}

/** { action: "reschedule" | "cancel" | "host" | "outcome" | "remind", ... } */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    return ok({ booking: await manageBooking(await actor(), id, body) });
  } catch (error) {
    return teamRouteError(error);
  }
}
