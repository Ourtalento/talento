import { audit } from "../../../../lib/audit";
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
    const actor = await requireAdminUser();

    const body = await request.json();
    const settings = await updateSiteSettings({
      nigerianFreeProgramEnabled: Boolean(body.nigerianFreeProgramEnabled),
    });

    await audit({ actor, action: "settings.update", category: "content", summary: `Changed site settings: ${Object.keys(body ?? {}).join(", ")}` });
    return ok(settings);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
