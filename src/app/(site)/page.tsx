import type { Metadata } from "next";
import HomePage from "../../views/HomePage";
import { SITE } from "../../lib/site";

export const metadata: Metadata = {
  title: "Live Intentionally, Grow Deliberately",
  description: SITE.description,
};

export default function Page() {
  return <HomePage />;
}
