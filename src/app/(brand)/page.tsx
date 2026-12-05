import type { Metadata } from "next";
import BrandHomePage from "../../views/brand/BrandHomePage";

export const metadata: Metadata = {
  title: { absolute: "Ourtalento | Impossible not to be great" },
  description:
    "Ourtalento is a personal brand consulting firm. We build the identity, visibility and value that turn your talent into a future you can count on.",
};

export default function Page() {
  return <BrandHomePage />;
}
