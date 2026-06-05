import type { Metadata } from "next";
import About from "../../../views/About";

export const metadata: Metadata = {
  title: "About",
  description:
    "Learn about Ourtalento's mission to help students grow consciously, build character, and live intentionally.",
};

export default function Page() {
  return <About />;
}
