import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import {
  formatNaira,
  getPaymentWhatsappLink,
  PAYMENT_DETAILS,
  PROGRAM_MAP,
} from "../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { Lesson } from "../../../../models/Lesson";

export async function GET() {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();

    if (user.role !== "student") {
      return fail("Forbidden", 403);
    }

    const program = PROGRAM_MAP[user.program as keyof typeof PROGRAM_MAP];

    if (!user.paymentStatus) {
      return ok({
        paymentStatus: false,
        lessons: [],
        payment: {
          bankName: PAYMENT_DETAILS.bankName,
          accountName: PAYMENT_DETAILS.accountName,
          accountNumber: PAYMENT_DETAILS.accountNumber,
          amount: formatNaira(program.price),
          programName: program.name,
          whatsappLink: getPaymentWhatsappLink(program.name),
        },
      });
    }

    const lessons = await Lesson.find({
      isPublished: true,
      programs: { $in: [user.program] },
    }).sort({ createdAt: -1 });

    return ok({
      paymentStatus: true,
      lessons: lessons.map((lesson) => ({
        id: lesson._id.toString(),
        title: lesson.title,
        description: lesson.description,
        videoUrl: lesson.videoUrl,
        thumbnailUrl: lesson.thumbnailUrl,
        programs: lesson.programs,
        createdAt: lesson.createdAt,
      })),
      payment: null,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
