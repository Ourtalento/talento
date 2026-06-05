import type { Metadata } from "next";
import AdminLoginPage from "../../../views/admin/AdminLoginPage";

export const metadata: Metadata = {
  title: "Admin Login",
  description: "Log in to the Ourtalento admin dashboard.",
};

export default function Page() {
  return <AdminLoginPage />;
}
