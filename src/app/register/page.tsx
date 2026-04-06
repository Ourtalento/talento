import type { Metadata } from "next";
import RegistrationPage from "../../views/RegistrationPage";

export const metadata: Metadata = {
  title: "Register",
  description:
    "Apply to join Talento and begin a more intentional growth journey with structure, clarity, and support.",
};

export default function Page() {
  return <RegistrationPage />;
}
