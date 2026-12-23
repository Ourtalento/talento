import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PopupManager } from "../../../../components/coach/PopupManager";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { connectToDatabase } from "../../../../lib/db";
import { listPopups } from "../../../../lib/popups";

export const metadata: Metadata = { title: "App pop-ups" };
export const dynamic = "force-dynamic";

export default async function PopupsPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  await connectToDatabase();
  return <PopupManager initial={await listPopups()} />;
}
