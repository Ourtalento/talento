import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { ResourceItem } from "../../../../models/DashboardContent";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const resources = await ResourceItem.find().sort({ createdAt: -1 });
    return ok({
      resources: resources.map((item) => ({
        id: item._id.toString(),
        title: item.title,
        description: item.description,
        type: item.type,
        url: item.url,
        isPublished: item.isPublished,
      })),
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const url = String(body.url ?? "").trim();
    if (!title || !url) return fail("Title and URL are required.");

    const resource = await ResourceItem.create({
      title,
      description: String(body.description ?? "").trim(),
      type: String(body.type ?? "material"),
      url,
      isPublished: true,
    });
    return ok({ id: resource._id.toString() }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }
    return handleRouteError(error);
  }
}
