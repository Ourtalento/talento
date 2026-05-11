"use client";

// src/components/HeroSection.tsx
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function HeroSection() {
  return (
    <section className="relative">
      <div className="absolute top-[20%] left-[3%] hidden md:block  ">
        <img src="/images/Yellow curve.png" alt="" className="floating w-[80%] cursor-pointer" />
      </div>
      <div className="absolute top-[30%] right-[15%] hidden md:block ">
        <img src="/images/Blue spring.png" alt="" className="floating w-[80%] cursor-pointer" />
      </div>
      <div className="absolute top-[70%] right-[13%] hidden md:block">
        <img src="/images/Patrick Star.png" alt="" className="floating w-[80%] cursor-pointer" />
      </div>

      <div className="relative mx-auto max-w-7xl lg:max-w-[80%] px-4">
        <div className="py-10 sm:py-16 md:py-20">
          <div className="mx-auto max-w-5xl text-center">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mb-4 text-xs font-medium leading-none text-neutral sm:text-sm"
            >
              For Ambitious Young People
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="font-league-spartan text-[24px] font-extrabold leading-[1.08] sm:text-5xl sm:leading-[1.05] md:text-6xl md:leading-[1.05]"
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
              className="mx-auto mt-2 max-w-2xl text-sm font-medium leading-relaxed text-neutral md:text-lg"
            >
              Talento is a growth ecosystem for young people aged 18-30 who are done
              drifting and ready to build. We give you clarity, high-income skills,
              income systems, and the accountability to actually follow through.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18 }}
              className="mt-8"
            >
              <Link
                href="/register"
                className="inline-flex items-center gap-3 rounded-full bg-primary px-4 md:px-8 py-4 md:py-5 text-sm font-semibold text-white transition hover:bg-black sm:text-base"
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
