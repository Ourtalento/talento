import { Types } from "mongoose";
import { AppApiError } from "../../../../../../lib/app-auth";
import { handleAppError, noContent } from "../../../../../../lib/app-http";
import { appViewer } from "../../../../../../lib/chat";
import { Block } from "../../../../../../models/Block";
import { User } from "../../../../../../models/User";

type Params = { params: Promise<{ id: string }> };

/** Blocks someone: no direct messages either way, and their messages are hidden. */
export async function PUT(request: Request, { params }: Params) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    if (!Types.ObjectId.isValid(id) || id === viewer.id || !(await User.exists({ _id: id }))) {
      throw new AppApiError("Person not found.", 404);
    }
    await Block.updateOne({ blockerId: viewer.id, blockedId: id }, { $setOnInsert: { blockerId: viewer.id, blockedId: id } }, { upsert: true });
    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    if (Types.ObjectId.isValid(id)) await Block.deleteOne({ blockerId: viewer.id, blockedId: id });
    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
