import type { Metadata } from "next";
import ForgotPasswordPage from "../../views/ForgotPasswordPage";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function Page() {
  return <ForgotPasswordPage />;
}
