import type { Metadata } from "next";
import Resources from "../../../views/Resources";

export const metadata: Metadata = {
  title: "Resources",
  description:
    "Explore Ourtalento resources, tools, and learning guides for intentional growth and purposeful living.",
};

export default function Page() {
  return <Resources />;
}
