import { headers } from "next/headers";
import Footer from "../../components/Footer";
import Navbar from "../../components/Navbar";
import PersonalBrandingWorkshopPromoModal from "../../components/PersonalBrandingWorkshopPromoModal";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const countryCode =
    requestHeaders.get("x-vercel-ip-country") ??
    requestHeaders.get("cf-ipcountry") ??
    requestHeaders.get("x-country-code") ??
    "";
  const isNigeria = countryCode.toUpperCase() === "NG";

  return (
    <div className="relative isolate min-h-screen bg-white-soft text-primary">
      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />
        <PersonalBrandingWorkshopPromoModal isNigeria={isNigeria} />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
