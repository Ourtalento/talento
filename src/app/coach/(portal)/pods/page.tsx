import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PodsManager, type PodRow } from "../../../../components/admin/PodsManager";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { Conversation } from "../../../../models/Conversation";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Pods" };
export const dynamic = "force-dynamic";

type Person = { _id: unknown; firstName: string; lastName: string; email: string };

export default async function PodsPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");

  const pods = await Conversation.find({ kind: "pod" })
    .sort({ archivedAt: 1, createdAt: -1 })
    .limit(500)
    .lean<{ _id: unknown; name: string; checkIn?: string; memberIds: unknown[]; archivedAt?: Date | null; createdAt: Date }[]>();
  const people = await User.find({ _id: { $in: pods.flatMap((p) => p.memberIds) } }, { firstName: 1, lastName: 1, email: 1 }).lean<Person[]>();
  const byId = new Map(people.map((p) => [String(p._id), p]));

  const rows: PodRow[] = pods.map((pod) => ({
    id: String(pod._id),
    name: pod.name,
    checkIn: pod.checkIn ?? "",
    archived: Boolean(pod.archivedAt),
    createdAt: pod.createdAt.toISOString(),
    members: pod.memberIds.map((id) => {
      const p = byId.get(String(id));
      return { id: String(id), name: p ? `${p.firstName} ${p.lastName}` : "Former member", email: p?.email ?? "" };
    }),
  }));

  return <PodsManager pods={rows} />;
}
