import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { getSiteSettings, updateSiteSettings } from "../../../../lib/site-settings";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const settings = await getSiteSettings();
    return ok(settings);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const body = await request.json();
    const settings = await updateSiteSettings({
      nigerianFreeProgramEnabled: Boolean(body.nigerianFreeProgramEnabled),
    });

    return ok(settings);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
