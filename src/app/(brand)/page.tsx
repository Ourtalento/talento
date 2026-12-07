import type { Metadata } from "next";
import BrandHomePage from "../../views/brand/BrandHomePage";
import { SITE } from "../../lib/site";

export const metadata: Metadata = {
  title: { absolute: SITE.title },
  description: SITE.description,
  alternates: { canonical: "/" },
};

export default function Page() {
  return <BrandHomePage />;
}
