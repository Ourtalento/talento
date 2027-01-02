import type { Metadata } from "next";
import BrandHomePage from "../../views/brand/BrandHomePage";
import { SITE } from "../../lib/site";

export const metadata: Metadata = {
  title: { absolute: SITE.title },
  description: SITE.description,
  alternates: { canonical: "/" },
};

// The Brand Sprint card's button changes when Cohort 1 registration closes.
export const revalidate = 600;

export default function Page() {
  return <BrandHomePage />;
}
