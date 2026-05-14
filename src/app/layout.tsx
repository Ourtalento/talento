import type { Metadata } from "next";
import Image from "next/image";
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

export default function RootLayout(
  props: Readonly<{
  children: React.ReactNode;
}>
) {
  void props.children;

  return (
    <html lang="en">
      <body className="bg-white-soft text-primary">
        <AppToaster />
        {/* {children} */}
        <main className="grid min-h-screen place-items-center px-5 py-10">
          <section className="w-full max-w-3xl text-center">
            <Image
              src="/logo.png"
              alt="Talento"
              width={150}
              height={53}
              priority
              className="mx-auto h-auto w-[150px]"
            />

            <p className="mt-10 text-sm font-semibold uppercase tracking-[0.22em] text-neutral">
              Site Update
            </p>

            <h1 className="mt-4 text-4xl leading-tight text-primary sm:text-5xl md:text-6xl">
              Updates are on the way
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[rgba(37,37,37,0.72)] sm:text-lg">
              We are making improvements to Talento right now. Please check
              back soon.
            </p>
          </section>
        </main>
      </body>
    </html>
  );
}
