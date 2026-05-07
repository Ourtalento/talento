"use client";

import Link from "next/link";
import { motion } from "framer-motion";

type ComingSoonPageProps = {
  eyebrow: string;
  title: string;
  description: string;
};

export default function ComingSoonPage({
  eyebrow,
  title,
  description,
}: ComingSoonPageProps) {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 py-16 sm:py-20 md:py-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative overflow-hidden rounded-[2rem] border-2 border-primary bg-white-soft/90 shadow-[10px_10px_0_0_rgba(37,37,37,0.15)]"
        >
          <div className="absolute -right-10 top-8 h-40 w-40 rounded-full bg-block-orange/20 blur-3xl" />
          <div className="absolute -left-10 bottom-8 h-44 w-44 rounded-full bg-block-blue/20 blur-3xl" />

          <div className="relative grid gap-10 px-6 py-12 sm:px-10 md:grid-cols-[1.2fr_0.8fr] md:px-14 md:py-16">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-neutral">
                {eyebrow}
              </p>

              <h1 className="mt-4 text-4xl leading-tight text-primary sm:text-5xl md:text-6xl">
                {title}
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-relaxed text-[rgba(37,37,37,0.7)]">
                {description}
              </p>

              <div className="mt-10 flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-4 text-sm font-semibold text-white"
                >
                  Join The Waitlist
                </Link>

                <Link
                  href="/about"
                  className="inline-flex items-center justify-center rounded-full border-2 border-primary px-7 py-4 text-sm font-semibold text-primary"
                >
                  Learn More About Talento
                </Link>
              </div>
            </div>

            <div className="flex items-end justify-start md:justify-end">
              <div className="grid w-full max-w-sm gap-4">
                <div className="rounded-[1.5rem] border-2 border-primary bg-block-green px-5 py-5 text-white shadow-[6px_6px_0_0_rgba(37,37,37,0.2)]">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/75">
                    Status
                  </p>
                  <p className="mt-3 text-3xl">Coming Soon</p>
                </div>

                <div className="rounded-[1.5rem] border-2 border-primary bg-white px-5 py-5 shadow-[6px_6px_0_0_rgba(37,37,37,0.12)]">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral">
                    In Progress
                  </p>
                  <p className="mt-3 text-base leading-relaxed text-[rgba(37,37,37,0.72)]">
                    We’re shaping the content, structure, and experience so this
                    page launches with real value instead of filler.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
