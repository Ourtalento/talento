import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { toAppOrder } from "../../../../../lib/app-orders";
import { ok } from "../../../../../lib/http";
import { Order } from "../../../../../models/Order";

export const dynamic = "force-dynamic";

/** Billing history: the person's payments, newest first. Abandoned checkouts are left out. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const orders = await Order.find({ userId: user._id, status: { $in: ["paid", "failed", "refunded"] } })
      .sort({ createdAt: -1 })
      .limit(50);
    return ok({ orders: orders.map((order) => toAppOrder(order.toObject())) });
  } catch (error) {
    return handleAppError(error);
  }
}
