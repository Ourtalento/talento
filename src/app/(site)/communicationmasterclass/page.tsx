import type { Metadata } from "next";
import CommunicationMasterclassPage from "../../../views/CommunicationMasterclassPage";

export const metadata: Metadata = {
  title: "Command the Room",
  description:
    "A 4-week live virtual practical masterclass for turning communication into your most powerful career and business asset.",
  // Kept out of Google so search results lead to the consulting offers instead.
  robots: { index: false },
};

export default function Page() {
  return <CommunicationMasterclassPage />;
}
