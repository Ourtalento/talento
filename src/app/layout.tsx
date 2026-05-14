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
    icon: "/images/favicon.jpg",
    shortcut: "/images/favicon.jpg",
    apple: "/images/favicon.jpg",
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
