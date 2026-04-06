import { getStates } from "../../../../../src/lib/geo";
import { fail, ok, handleRouteError } from "../../../../../src/lib/http";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const countryCode = searchParams.get("countryCode");

    if (!countryCode) {
      return fail("countryCode is required.");
    }

    return ok(getStates(countryCode));
  } catch (error) {
    return handleRouteError(error);
  }
}
