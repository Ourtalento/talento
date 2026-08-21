import type { Metadata } from "next";
import "../index.css";
import AppToaster from "../components/AppToaster";
import GoogleTranslateSwitcher from "../components/GoogleTranslateSwitcher";
import { SITE } from "../lib/site";

export const metadata: Metadata = {
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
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
    <html lang="en">
      <body className="bg-white-soft text-primary">
        <AppToaster />
        {children}
        <GoogleTranslateSwitcher />
      </body>
    </html>
  );
}
