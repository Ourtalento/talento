import { ProofSubmission } from "../models/ProofSubmission";
import { deleteProofFiles, proofFileUrl } from "./proof-storage";

/** Files are kept this long after review, so people can still see them the day they get feedback. */
export const KEEP_FILES_AFTER_REVIEW_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes proof files reviewed more than 24 hours ago. The submission stays,
 * without its files. Runs in the daily cron and whenever proofs are listed, so
 * files go within a day of becoming due even on a once-a-day schedule.
 */
export async function deleteReviewedProofFiles(now = new Date(), limit = 50) {
  const due = await ProofSubmission.find({
    reviewedAt: { $ne: null, $lte: new Date(now.getTime() - KEEP_FILES_AFTER_REVIEW_MS) },
    filesDeletedAt: null,
  }).limit(limit);

  let deleted = 0;
  for (const proof of due) {
    try {
      if (proof.files.length) await deleteProofFiles(proof.files);
      await ProofSubmission.updateOne({ _id: proof._id }, { $set: { files: [], filesDeletedAt: now } });
      deleted += 1;
    } catch (error) {
      console.error(`Could not delete proof files for ${String(proof._id)}`, error);
    }
  }
  return { deleted };
}

type ProofLike = {
  _id: unknown;
  day: string;
  files: { publicId: string; resourceType?: string | null; name?: string | null; kind?: string | null; size?: number | null }[];
  note?: string | null;
  status: string;
  feedback?: string | null;
  reviewedAt?: Date | null;
  filesDeletedAt?: Date | null;
  createdAt?: Date | null;
};

/** A submission as the app or a reviewer sees it, with short-lived links to its files. */
export function toProofView(proof: ProofLike) {
  return {
    id: String(proof._id),
    day: proof.day,
    note: proof.note ?? "",
    status: proof.status as "in_review" | "approved" | "changes_requested",
    feedback: proof.feedback ?? "",
    submittedAt: proof.createdAt ?? null,
    reviewedAt: proof.reviewedAt ?? null,
    filesDeleted: Boolean(proof.filesDeletedAt),
    files: proof.files.map((file) => ({
      name: file.name ?? "",
      kind: (file.kind ?? "image") as "image" | "document",
      size: file.size ?? 0,
      url: proofFileUrl(file),
    })),
  };
}
