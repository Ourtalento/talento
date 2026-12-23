import { requireAppStaff } from "../../../../../lib/app-staff";
import { handleAppError } from "../../../../../lib/app-http";
import { managerOverview } from "../../../../../lib/community-manager";
import { ok } from "../../../../../lib/http";
import { mentorCalls } from "../../../../../lib/mentor-calls";
import { isSupportAgent, waitingSupportCount } from "../../../../../lib/support";
import { ROLE_LABELS, type StaffRole } from "../../../../../lib/staff";
import { MentorProfile } from "../../../../../models/MentorProfile";

export const dynamic = "force-dynamic";

/**
 * The team member's dashboard in the app: the communities they manage and
 * the calls they take. Coaches and admins see whichever applies to them.
 */
export async function GET(request: Request) {
  try {
    const user = await requireAppStaff(request);
    const managesCommunities = user.role === "manager" || user.role === "admin" || Boolean(user.isLeadCoach);
    const takesCalls = user.role === "mentor" || Boolean(await MentorProfile.exists({ userId: user._id }));
    const [communities, calls, waiting] = await Promise.all([
      managesCommunities ? managerOverview(user) : Promise.resolve(null),
      takesCalls ? mentorCalls(user._id) : Promise.resolve(null),
      isSupportAgent(user) ? waitingSupportCount() : Promise.resolve(null),
    ]);
    return ok({
      role: user.role,
      label: user.isLeadCoach ? "Lead coach" : ROLE_LABELS[user.role as StaffRole] ?? "Admin",
      communities,
      calls,
      /** Customer support and admins: support chats waiting for a reply. */
      support: waiting === null ? null : { waiting },
    });
  } catch (error) {
    return handleAppError(error);
  }
}
