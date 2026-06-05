import type { Metadata } from "next";
import ContactPage from "../../../views/ContactPage";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Get in touch with Ourtalento for student support, partnerships, and general enquiries.",
};

export default function Page() {
  return <ContactPage />;
}
