import type { Metadata } from "next";
import BrandFooter from "../../components/brand/BrandFooter";
import BrandNavbar from "../../components/brand/BrandNavbar";
import IntroLoader from "../../components/brand/IntroLoader";

export const metadata: Metadata = {
  title: { default: "Ourtalento | Personal Brand Consulting & Coaching", template: "%s | Ourtalento" },
};

/** Public marketing site: dark navbar, footer and film grain. */
export default function BrandLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="brand-grain relative isolate min-h-screen overflow-x-clip bg-ink-950 text-bone">
      <IntroLoader />
      <BrandNavbar />
      <main>{children}</main>
      <BrandFooter />
    </div>
  );
}
