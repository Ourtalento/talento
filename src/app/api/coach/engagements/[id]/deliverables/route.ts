import { Types } from "mongoose";
import { cloudinary } from "../../../../../../lib/cloudinary";
import { canCoachEngagement, requireCoach, toClientDeliverable } from "../../../../../../lib/coaching";
import { coachRouteError } from "../../../../../../lib/coach-route";
import { notifyDeliverableAdded } from "../../../../../../lib/consulting-emails";
import { fail, ok } from "../../../../../../lib/http";
import { DELIVERABLE_TYPES, Deliverable } from "../../../../../../models/Deliverable";
import { Engagement } from "../../../../../../models/Engagement";

const MAX_FILE_BYTES = 15 * 1024 * 1024;

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

async function uploadFile(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer());
  return new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "Ourtalento/deliverables", resource_type: "auto", use_filename: true, unique_filename: true },
      (error, result) => (error || !result ? reject(error ?? new Error("Upload failed.")) : resolve(result))
    );
    stream.end(bytes);
  });
}

/** Add a deliverable to a client's Brand Vault: text, a link, a file, or a mix. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Engagement not found.", 404);

    const engagement = await Engagement.findById(id);
    if (!engagement || !canCoachEngagement(coach, engagement)) return fail("Engagement not found.", 404);
    if (engagement.status === "awaiting_payment") return fail("This engagement hasn't been paid for yet.", 409);

    const form = await request.formData();
    const title = String(form.get("title") ?? "").trim().slice(0, 200);
    const type = String(form.get("type") ?? "other");
    const body = String(form.get("body") ?? "").trim().slice(0, 50000);
    const linkUrl = String(form.get("linkUrl") ?? "").trim();
    const file = form.get("file");
    const hasFile = file instanceof File && file.size > 0;

    if (!title) return fail("Give the deliverable a title.");
    if (!DELIVERABLE_TYPES.includes(type as (typeof DELIVERABLE_TYPES)[number])) return fail("Choose a deliverable type.");
    if (linkUrl && !isHttpUrl(linkUrl)) return fail("The link must start with https://");
    if (!body && !linkUrl && !hasFile) return fail("Add some text, a link or a file.");
    if (hasFile && file.size > MAX_FILE_BYTES) return fail("Files can be up to 15 MB.");

    let upload: { secure_url: string; public_id: string } | null = null;
    if (hasFile) {
      if (!process.env.CLOUDINARY_CLOUD_NAME) return fail("File uploads aren't configured. Share a link instead.", 503);
      upload = await uploadFile(file);
    }

    const deliverable = await Deliverable.create({
      engagementId: engagement._id,
      userId: engagement.userId,
      type,
      title,
      body,
      linkUrl,
      fileUrl: upload?.secure_url ?? "",
      filePublicId: upload?.public_id ?? "",
      fileName: hasFile ? file.name.slice(0, 200) : "",
      createdBy: coach._id,
    });

    if (form.get("notify") === "true") await notifyDeliverableAdded(engagement.userId, title);
    return ok({ deliverable: toClientDeliverable(deliverable) }, 201);
  } catch (error) {
    return coachRouteError(error);
  }
}
