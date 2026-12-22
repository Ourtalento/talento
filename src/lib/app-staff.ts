import { AppApiError, requireAppUser } from "./app-auth";
import { canUsePortal, type StaffRole } from "./staff";

/** The signed-in app user, who must be on the team (admins always pass). */
export async function requireAppStaff(request: Request, roles?: readonly StaffRole[]) {
  const user = await requireAppUser(request);
  if (!canUsePortal(user)) throw new AppApiError("This is for the Ourtalento team.", 403);
  if (roles && user.role !== "admin" && !roles.includes(user.role as StaffRole)) throw new AppApiError("This is for the Ourtalento team.", 403);
  return user;
}
