import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { Bricolage_Grotesque, Geist, Instrument_Serif } from "next/font/google";
import "../index.css";
import AppToaster from "../components/AppToaster";
import GoogleTranslateSwitcher from "../components/GoogleTranslateSwitcher";
import MuiDarkProvider from "../components/MuiDarkProvider";
import { SITE, getSiteJsonLd } from "../lib/site";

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
  metadataBase: new URL(SITE.url),
  applicationName: SITE.name,
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  keywords: [
    "Ourtalento",
    "personal brand consulting",
    "personal branding Nigeria",
    "personal brand coach",
    "brand audit",
    "Precious Evans",
    "career visibility",
  ],
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: "en_NG",
    title: SITE.title,
    description: SITE.description,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.title,
    description: SITE.description,
  },
  icons: {
    icon: "/ourtalento-favicon.png",
    shortcut: "/ourtalento-favicon.png",
    apple: "/ourtalento-favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${geist.variable} ${instrument.variable}`}
    >
      <body className="brand-theme bg-ink-950 text-bone">
        <script
          type="application/ld+json"
          // Static, server-built JSON: tells search engines the site is "Ourtalento".
          dangerouslySetInnerHTML={{ __html: JSON.stringify(getSiteJsonLd()) }}
        />
        <AppRouterCacheProvider>
          <MuiDarkProvider>
            <AppToaster />
            {children}
            <GoogleTranslateSwitcher />
          </MuiDarkProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
