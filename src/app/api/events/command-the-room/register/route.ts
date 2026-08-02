import { fail } from "../../../../../lib/http";

export async function POST() {
  return fail("Sales for the communication masterclass are now closed.", 410);
}
