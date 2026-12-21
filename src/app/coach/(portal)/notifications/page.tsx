import type { Metadata } from "next";
import { Types } from "mongoose";
import { redirect } from "next/navigation";
import { NotificationsCenter } from "../../../../components/admin/NotificationsCenter";
import { listBroadcasts, withCircleAccess } from "../../../../lib/broadcasts";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { DeviceToken } from "../../../../models/DeviceToken";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

type Person = { _id: Types.ObjectId; firstName: string; lastName: string; email: string; role: string };

const toComposer = (p: Person) => ({ id: String(p._id), name: `${p.firstName} ${p.lastName}`.trim() || p.email, email: p.email, role: p.role });

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  const { to } = await searchParams;

  const [broadcasts, members, phones, peopleWithPhones, start] = await Promise.all([
    listBroadcasts(),
    User.find({ role: "student", deletedAt: null, email: { $nin: ["", null] } })
      .select("email firstName role coachActive paymentStatus accessStatus accessEndDate subscriptionExpiresAt")
      .lean<Parameters<typeof withCircleAccess>[0]>(),
    DeviceToken.countDocuments(),
    DeviceToken.distinct("userId").then((ids) => ids.length),
    to && Types.ObjectId.isValid(to)
      ? User.findOne({ _id: to, deletedAt: null }).select("firstName lastName email role").lean<Person>()
      : Promise.resolve(null),
  ]);
  const paid = (await withCircleAccess(members)).size;

  return (
    <NotificationsCenter
      broadcasts={broadcasts}
      me={toComposer({ _id: coach._id, firstName: coach.firstName, lastName: coach.lastName, email: coach.email, role: coach.role })}
      reach={{ members: members.length, paid, unpaid: members.length - paid, phones, peopleWithPhones }}
      start={start ? toComposer(start) : null}
    />
  );
}
