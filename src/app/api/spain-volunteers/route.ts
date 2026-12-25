import { fail, handleRouteError, ok } from "../../../lib/http";
import { sendSpainVolunteerEmail } from "../../../lib/mailer";
import { CV_MAX_BYTES, CV_TYPES, isVolunteerCallOpen, ROLE_LABELS, type VolunteerRoleId } from "../../../lib/spain/volunteers";

export const runtime = "nodejs";

const text = (data: FormData, key: string, max: number) => String(data.get(key) ?? "").trim().slice(0, max);

/**
 * A volunteer application for Ourtalento Spain, with a CV. It's emailed to
 * support@ourtalento.com with the CV attached, and the applicant gets a
 * confirmation. Only people living in Spain can apply.
 */
export async function POST(request: Request) {
  try {
    if (!isVolunteerCallOpen()) return fail("Applications for this call have closed. Thank you for your interest.", 410);

    const data = await request.formData().catch(() => null);
    if (!data) return fail("Send the form again.");
    // A hidden field people can't see: bots fill it in, people don't.
    if (text(data, "website", 200)) return ok({ sent: true }, 201);

    const fullName = text(data, "fullName", 120);
    const email = text(data, "email", 200).toLowerCase();
    const phone = text(data, "phone", 40);
    const city = text(data, "city", 80);
    const role = text(data, "role", 20) as VolunteerRoleId;
    const spanish = text(data, "spanish", 40);
    const about = text(data, "about", 2000);
    const livesInSpain = data.get("livesInSpain") === "yes";
    const cv = data.get("cv");

    if (!fullName || !email || !phone || !city) return fail("Fill in your name, email, WhatsApp number and city.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email address.");
    if (!(role in ROLE_LABELS)) return fail("Choose the role you're applying for.");
    if (!livesInSpain) return fail("This call is only for people living in Spain.");
    if (!(cv instanceof File) || cv.size === 0) return fail("Attach your CV.");
    if (cv.size > CV_MAX_BYTES) return fail("Your CV is too big. Send a file under 4 MB.");
    const extension = CV_TYPES[cv.type] ?? cv.name.split(".").pop()?.toLowerCase();
    if (!extension || !Object.values(CV_TYPES).includes(extension)) return fail("Send your CV as a PDF or Word file.");

    const safeName = fullName.replace(/[^\p{L}\p{N} ]+/gu, "").trim().replace(/\s+/g, "-") || "applicant";
    await sendSpainVolunteerEmail({
      fullName,
      email,
      phone,
      city,
      role: ROLE_LABELS[role],
      spanish: spanish || "Not given",
      about,
      cv: {
        filename: `CV-${safeName}.${extension}`,
        content: Buffer.from(await cv.arrayBuffer()).toString("base64"),
        contentType: cv.type || "application/octet-stream",
      },
    });
    return ok({ sent: true }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
