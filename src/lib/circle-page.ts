import { redirect } from "next/navigation";
import { getCircleAccess, isCircleModerator } from "./circle";
import { getCurrentUserDocument } from "./server-auth";

/** The signed-in user and their Growth Circle access, for Circle pages. */
export async function getCircleContext(loginNext = "/dashboard/circle") {
  const user = await getCurrentUserDocument();
  if (!user) redirect(`/login?next=${encodeURIComponent(loginNext)}`);
  const access = await getCircleAccess(user);
  return {
    user,
    access,
    moderator: isCircleModerator(user),
    viewer: { id: String(user._id), moderator: isCircleModerator(user) },
    viewerName: `${user.firstName} ${user.lastName}`.trim(),
  };
}
