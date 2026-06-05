"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function AboutFounderSection() {
  return (
    <section className="bg-white-soft px-1 py-10 sm:py-16 lg:py-20">
      <div className="mx-auto grid max-w-7xl lg:max-w-[80%] items-center gap-10 px-4  px-4 lg:grid-cols-[1fr_0.92fr] lg:gap-8 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35 }}
          className="min-h-[24rem] bg-[#d9d9d9] sm:min-h-[32rem] lg:min-h-[41rem]"
          aria-label="Precious Evans"
          // TODO: Replace with actual image of Precious Evans when available
        >
          <img
            src="/images/peman.jpg"
            alt="Precious Evans"
            className="h-full w-full object-cover object-top"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35, delay: 0.06 }}
          className="lg:pl-5"
        >
          <p className="text-xs font-medium leading-none text-neutral sm:text-sm">
            The Person Behind Ourtalento
          </p>

          <h2 className="mt-3 max-w-2xl text-2xl font-extrabold leading-tight text-primary sm:text-5xl md:text-[2.4rem]">
            Built by Someone Who Has Been Exactly Where You Are
          </h2>

          <p className="mt-4 max-w-2xl text-sm md:text-lg font-medium leading-relaxed text-primary">
            Precious Evans is a Personal Brand Strategist &amp; Educator{" "}
            <span className="text-neutral">
              helping ambitious young people build influence, attract
              opportunities, and monetise who they are.
            </span>
          </p>

          <div className="mt-8 max-w-2xl space-y-8 text-sm md:text-lg font-medium leading-relaxed text-neutral">
            <p>
              Ourtalento wasn&apos;t born from theory. It was born from failure,
              confusion, and the hard lessons that come from starting over more
              than once. Precious built and lost communities, co-founded a
              startup that didn&apos;t survive, and spent years figuring out what
              actually works before building the system that Ourtalento is today.
            </p>

            <p>
              That experience is exactly why Ourtalento works. Every framework,
              every session, every challenge inside Ourtalento was built by someone
              who needed it first.
            </p>
          </div>

          <Link
            href="https://preciousevans.com"
            className="mt-8 inline-flex items-center gap-3 rounded-full bg-primary px-8 py-5 text-base font-extrabold text-white transition hover:bg-black"
          >
            More About Pe
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
