import type { Metadata } from "next";
import LoginPage from "../../views/LoginPage";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function Page() {
  return <LoginPage />;
}
