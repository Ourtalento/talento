import { connectToDatabase } from "../../../lib/db";
import { ok, handleRouteError } from "../../../lib/http";
import { getSiteSettings } from "../../../lib/site-settings";

export async function GET() {
  try {
    await connectToDatabase();
    const settings = await getSiteSettings();
    return ok(settings);
  } catch (error) {
    return handleRouteError(error);
  }
}
