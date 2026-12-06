import { headers } from "next/headers";
import BrandFooter from "../../components/brand/BrandFooter";
import BrandNavbar from "../../components/brand/BrandNavbar";
import PersonalBrandingWorkshopPromoModal from "../../components/PersonalBrandingWorkshopPromoModal";

/** Events, resources and programme pages, in the same dark chrome as the main site. */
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
    <div className="brand-grain relative isolate min-h-screen overflow-x-clip bg-ink-950 text-bone">
      <BrandNavbar />
      <PersonalBrandingWorkshopPromoModal isNigeria={isNigeria} />
      <main className="pt-28">{children}</main>
      <BrandFooter />
    </div>
  );
}
