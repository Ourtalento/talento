import type { Metadata } from "next";
import "../index.css";
import AppToaster from "../components/AppToaster";
import { SITE } from "../lib/site";

export const metadata: Metadata = {
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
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
      </body>
    </html>
  );
}
