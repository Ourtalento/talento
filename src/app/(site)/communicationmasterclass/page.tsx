import type { Metadata } from "next";
import CommunicationMasterclassPage from "../../../views/CommunicationMasterclassPage";

export const metadata: Metadata = {
  title: "Command the Room",
  description:
    "A 4-week live virtual practical masterclass for turning communication into your most powerful career and business asset.",
};

export default function Page() {
  return <CommunicationMasterclassPage />;
}
