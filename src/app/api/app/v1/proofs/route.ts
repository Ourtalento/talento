import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { addDays, isValidDay, lagosDay } from "../../../../../lib/lagos-time";
import { deleteProofFiles, ownsProofFile } from "../../../../../lib/proof-storage";
import { deleteReviewedProofFiles, toProofView } from "../../../../../lib/proofs";
import { ProofSubmission } from "../../../../../models/ProofSubmission";
import { Task } from "../../../../../models/Task";

export const dynamic = "force-dynamic";

const MAX_FILES = 6;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** The member's recent proof submissions, newest first. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    // Tidy up files that are due, so they go within a day even with a daily cron.
    await deleteReviewedProofFiles().catch((error) => console.error("Proof clean-up failed", error));
    const proofs = await ProofSubmission.find({ userId: user._id }).sort({ day: -1 }).limit(30);
    return ok({ proofs: proofs.map((p) => toProofView(p.toObject())) });
  } catch (error) {
    return handleAppError(error);
  }
}

type FileInput = { publicId?: unknown; resourceType?: unknown; name?: unknown; kind?: unknown; size?: unknown };

/**
 * Sends a finished day for review: the files already uploaded with
 * /proofs/upload, and a note. Sending again for the same day replaces the
 * earlier submission, unless it was already approved.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const userId = String(user._id);
    const body = await readJson(request);

    const day = body.day ?? lagosDay();
    if (!isValidDay(day) || day > lagosDay() || day < addDays(lagosDay(), -2)) {
      throw new AppApiError("You can send proof for today or the last two days.", 400);
    }

    const raw = Array.isArray(body.files) ? (body.files as FileInput[]) : [];
    if (!raw.length) throw new AppApiError("Add at least one screenshot or document.", 400);
    if (raw.length > MAX_FILES) throw new AppApiError(`Send up to ${MAX_FILES} files.`, 400);
    const files = raw.map((file) => {
      const publicId = typeof file.publicId === "string" ? file.publicId : "";
      if (!ownsProofFile(userId, publicId)) throw new AppApiError("One of the files wasn’t uploaded correctly. Try again.", 400);
      const size = Number(file.size) || 0;
      if (size > MAX_FILE_BYTES) throw new AppApiError("Each file must be under 10 MB.", 400);
      return {
        publicId,
        resourceType: file.resourceType === "raw" ? "raw" : "image",
        name: typeof file.name === "string" ? file.name.slice(0, 120) : "",
        kind: file.kind === "document" ? "document" : "image",
        size,
      };
    });

    const tasks = await Task.find({ userId: user._id, day }, { done: 1 });
    if (!tasks.length || tasks.some((t) => !t.done)) {
      throw new AppApiError("Finish the day’s tasks before sending proof.", 409);
    }

    const existing = await ProofSubmission.findOne({ userId: user._id, day });
    if (existing?.status === "approved") throw new AppApiError("This day is already approved.", 409);

    const note = typeof body.note === "string" ? body.note.trim().slice(0, 1000) : "";
    const proof = await ProofSubmission.findOneAndUpdate(
      { userId: user._id, day },
      {
        $set: { files, note, status: "in_review", feedback: "", reviewedBy: null, reviewedAt: null, filesDeletedAt: null },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    // Files from the earlier submission that weren't sent again are no longer needed.
    const kept = new Set(files.map((f) => f.publicId));
    const replaced = (existing?.files ?? []).filter((f: { publicId: string }) => !kept.has(f.publicId));
    if (replaced.length) {
      await deleteProofFiles(replaced).catch((error) => console.error("Could not delete replaced proof files", error));
    }
    return ok({ proof: toProofView(proof.toObject()) }, existing ? 200 : 201);
  } catch (error) {
    return handleAppError(error);
  }
}
