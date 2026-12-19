import { Types } from "mongoose";
import { AppApiError } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { appViewer } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";
import { Block } from "../../../../../models/Block";
import { Community } from "../../../../../models/Community";
import { Message } from "../../../../../models/Message";
import { REPORT_REASONS, REPORT_TARGETS, Report } from "../../../../../models/Report";
import { User } from "../../../../../models/User";

/** Reports a person, community or message to the team. Optionally blocks the person too. */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    const body = await readJson(request);
    const targetType = String(body.targetType ?? "") as (typeof REPORT_TARGETS)[number];
    const targetId = String(body.targetId ?? "");
    const reason = String(body.reason ?? "other") as (typeof REPORT_REASONS)[number];
    const details = String(body.details ?? "").trim();
    if (!REPORT_TARGETS.includes(targetType)) throw new AppApiError("Say what you’re reporting.");
    if (!REPORT_REASONS.includes(reason)) throw new AppApiError("Choose a reason.");
    if (details.length > 1000) throw new AppApiError("Keep the details under 1,000 characters.");

    let personId: string | null = null;
    if (targetType === "community") {
      if (!(await Community.exists({ slug: targetId }))) throw new AppApiError("Community not found.", 404);
    } else {
      if (!Types.ObjectId.isValid(targetId)) throw new AppApiError("Not found.", 404);
      if (targetType === "person") {
        if (targetId === viewer.id || !(await User.exists({ _id: targetId }))) throw new AppApiError("Person not found.", 404);
        personId = targetId;
      } else {
        const message = await Message.findById(targetId, { authorId: 1 }).lean<{ authorId: unknown }>();
        if (!message) throw new AppApiError("Message not found.", 404);
        personId = String(message.authorId);
      }
    }

    const recent = await Report.countDocuments({ reporterId: viewer.id, createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) } });
    if (recent >= 20) throw new AppApiError("You’ve sent a lot of reports. The team will look at them soon.", 429);

    await Report.create({ reporterId: viewer.id, targetType, targetId, reason, details });
    if (body.block === true && personId && personId !== viewer.id) {
      await Block.updateOne({ blockerId: viewer.id, blockedId: personId }, { $setOnInsert: { blockerId: viewer.id, blockedId: personId } }, { upsert: true });
    }
    return ok({ reported: true, blocked: body.block === true && Boolean(personId) }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
