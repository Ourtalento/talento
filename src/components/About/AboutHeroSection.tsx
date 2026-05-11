"use client";

// src/components/AboutHeroSection.tsx
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function AboutHeroSection() {
  return (
    <section className="relative">
      <div className="absolute top-[20%] left-[5%] hidden md:block  ">
        <img src="/images/Patrick Star.png" alt="" className="floating w-[80%] cursor-pointer" />
      </div>
      <div className="absolute top-[30%] right-[14%] hidden md:block ">
        <img src="/images/Blue spring.png" alt="" className="floating w-[80%] cursor-pointer" />
      </div>
      <div className="absolute top-[70%] right-[13%] hidden md:block">
        <img src="/images/Yellow curve.png" alt="" className="floating w-[80%] cursor-pointer" />
      </div>

      <div className="relative mx-auto max-w-7xl lg:max-w-[80%] px-4">
        <div className="py-10 sm:py-16 md:py-12">
          <div className="mx-auto max-w
          6-5xl text-center">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mb-4 text-xs font-medium leading-none text-neutral sm:text-sm"
            >
              What is Talento?
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="font-league-spartan text-[24px] font-extrabold leading-[1.08] sm:text-5xl sm:leading-[1.05] md:text-6xl md:leading-[1.05]"
            >
              A Growth Ecosystem Built
              <br />
              to Take You From Confusion
              <br />
              to Clarity to Income.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="mx-auto mt-2 max-w-5xl text-xs font-medium leading-relaxed text-neutral sm:text-sm md:text-lg"
            >
              Talento is not a course. It is not a motivation group. It is not another community where nothing happens. It is a structured transformation system that works on four levels simultaneously - direction, capability, income, and accountability, because real growth requires all four at once. We don't just teach you skills. <br /> <span className="font-semibold text-primary">We build the person behind the brand.</span>
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18 }}
              className="mt-8"
            >
              <Link
                href="/register"
                className="inline-flex items-center gap-3 rounded-full bg-primary px-8 py-5 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(0,0,0,0.10)] transition hover:bg-black sm:text-base"
              >
                Apply to join Talento
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
