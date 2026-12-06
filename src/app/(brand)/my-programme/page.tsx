import { redirect } from "next/navigation";

// The interim programme page now lives in the client dashboard.
export default function MyProgrammePage() {
  redirect("/dashboard");
}
