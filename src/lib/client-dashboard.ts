import { asOfferCurrency } from "./offers";
import { redirect } from "next/navigation";
import {
  computePillarProgress,
  loadClientWorkspace,
  toClientCheckIn,
  toClientDeliverable,
} from "./coaching";
import { toClientEngagement } from "./consulting";
import { getCurrentUserDocument } from "./server-auth";

/** Load the signed-in client and everything their dashboard pages show. */
export async function getClientDashboard() {
  const user = await getCurrentUserDocument();
  if (!user) redirect("/login?next=/dashboard");

  const now = new Date();
  const workspace = await loadClientWorkspace(user._id);
  const engagements = workspace.engagements.map((engagement) => toClientEngagement(engagement, user, now));
  const deliverables = workspace.deliverables.map(toClientDeliverable);
  const checkIns = workspace.checkIns.map(toClientCheckIn);
  const orders = workspace.orders.map((order) => ({
    id: String(order._id),
    engagementId: String(order.engagementId),
    offer: order.offer as string,
    name: engagements.find((engagement) => engagement.id === String(order.engagementId))?.name ?? "",
    instalmentNumber: order.instalmentNumber as number,
    plan: order.plan as string,
    amount: order.amount as number,
    creditApplied: order.creditApplied as number,
    currency: asOfferCurrency(order.currency),
    reference: order.reference as string,
    paidAt: order.paidAt as Date | null,
  }));

  const audit = engagements.find((engagement) => engagement.offer === "audit") ?? null;
  const brandBuild = engagements.find((engagement) => engagement.offer === "brand_build") ?? null;

  const sessions = engagements
    .flatMap((engagement) =>
      engagement.sessions.map((session) => ({
        ...session,
        programme: engagement.name,
        engagementId: engagement.id,
        isPast: new Date(session.startsAt).getTime() < now.getTime(),
      }))
    )
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const upcomingSessions = sessions.filter(
    (session) => session.status === "scheduled" && new Date(session.startsAt).getTime() >= now.getTime() - 60 * 60 * 1000
  );
  const pastSessions = sessions.filter((session) => !upcomingSessions.includes(session)).reverse();

  return {
    user: {
      id: String(user._id),
      firstName: user.firstName as string,
      email: user.email as string,
      track: (user.track ?? "community") as string,
      paymentStatus: Boolean(user.paymentStatus),
      pendingOffer: user.pendingOffer?.offer
        ? { offer: user.pendingOffer.offer as string, plan: (user.pendingOffer.plan ?? "full") as string }
        : null,
    },
    engagements,
    audit,
    brandBuild,
    deliverables,
    checkIns,
    orders,
    upcomingSessions,
    pastSessions,
    pillars: computePillarProgress(deliverables, checkIns, brandBuild?.totalWeeks),
  };
}

export type ClientDashboard = Awaited<ReturnType<typeof getClientDashboard>>;

export function isConsultingClient(dashboard: ClientDashboard) {
  return dashboard.user.track === "consulting" || dashboard.engagements.length > 0;
}
