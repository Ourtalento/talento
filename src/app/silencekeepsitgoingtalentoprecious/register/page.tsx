import type { Metadata } from "next";
import AdminRegisterPage from "../../../views/admin/AdminRegisterPage";

export const metadata: Metadata = {
  title: "Admin Register",
  description: "Create a Ourtalento admin account using the bootstrap key.",
};

export default function Page() {
  return <AdminRegisterPage />;
}
