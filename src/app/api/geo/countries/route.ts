import { getCountries } from "../../../../../src/lib/geo";
import { ok, handleRouteError } from "../../../../../src/lib/http";

export async function GET() {
  try {
    return ok(getCountries());
  } catch (error) {
    return handleRouteError(error);
  }
}
