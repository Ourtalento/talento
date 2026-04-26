"use client";

// src/components/HeroSection.tsx
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function HeroSection() {
  return (
    <section className="relative">
      <div className="absolute top-[20%] left-[20%] hidden md:block  ">
        <img src="/images/Yellow curve.png" alt="" className="floating cursor-pointer" />
      </div>
      <div className="absolute top-[30%] right-[18%] hidden md:block ">
        <img src="/images/Blue spring.png" alt="" className="floating cursor-pointer" />
      </div>
      <div className="absolute top-[70%] right-[13%] hidden md:block">
        <img src="/images/Patrick Star.png" alt="" className="floating cursor-pointer" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4">
        <div className="py-16 sm:py-20 md:py-24">
          <div className="mx-auto max-w-5xl text-center">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mb-4 text-xl font-medium leading-none text-neutral sm:text-2xl"
            >
              For Ambitious Young People
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="font-extrabold text-4xl leading-[1.08] sm:text-5xl sm:leading-[1.05] md:text-6xl md:leading-[1.05]"
            >
              You Have the Potential.
              <br />
              What You&apos;re Missing Is the Path,
              <br />
              the Skill, and the People.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="mx-auto mt-8 max-w-5xl text-xl font-medium leading-relaxed text-neutral sm:text-2xl md:text-[1.7rem]"
            >
              Talento is a growth ecosystem for young people aged 18-30 who are done
              drifting and ready to build. We give you clarity, high-income skills,
              income systems, and the accountability to actually follow through.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18 }}
              className="mt-14"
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
