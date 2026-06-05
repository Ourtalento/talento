import type { Metadata } from "next";
import Events from "../../../views/Events";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Discover upcoming Ourtalento events, conversations, and gatherings designed for conscious growth.",
};

export default function Page() {
  return <Events />;
}
