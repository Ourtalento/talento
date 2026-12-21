import { redirect } from "next/navigation";

/** Announcements became Notifications. */
export default function AnnouncementsPage() {
  redirect("/coach/notifications");
}
