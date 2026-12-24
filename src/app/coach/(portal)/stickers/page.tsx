import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StickerManager } from "../../../../components/coach/StickerManager";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { connectToDatabase } from "../../../../lib/db";
import { listStickerPacks } from "../../../../lib/stickers";

export const metadata: Metadata = { title: "Chat stickers" };
export const dynamic = "force-dynamic";

export default async function StickersPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  await connectToDatabase();
  return <StickerManager initial={await listStickerPacks()} />;
}
