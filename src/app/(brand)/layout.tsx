import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Instrument_Serif } from "next/font/google";
import BrandFooter from "../../components/brand/BrandFooter";
import BrandNavbar from "../../components/brand/BrandNavbar";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Ourtalento | Impossible not to be great", template: "%s | Ourtalento" },
};

// The new dark consulting-firm site. Older light pages still live in (site)
// until they are redesigned.
export default function BrandLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`brand-theme brand-grain relative isolate min-h-screen overflow-x-clip bg-ink-950 text-bone ${bricolage.variable} ${geist.variable} ${instrument.variable}`}
    >
      <BrandNavbar />
      <main>{children}</main>
      <BrandFooter />
    </div>
  );
}
