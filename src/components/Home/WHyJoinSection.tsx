"use client";

// src/components/WhyJoinSection.tsx
import { motion } from "framer-motion";

const cycleItems = [
  "No clear direction or sense of purpose",
  "No monetisable skills to show for your effort",
  "Consuming content but not transforming",
  "Starting things and never finishing them",
  "No structure, no accountability, no results",
];

export default function WhyJoinSection() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 py-10 sm:py-16 md:py-12">
        <div className="grid items-start gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="max-w-2xl"
          >
            <p className="text-sm font-medium leading-none text-neutral sm:text-sm">
              The Real Problem
            </p>

            <h2 className="mt-5 text-3xl font-extrabold leading-[1.18] text-primary sm:text-5xl md:text-[2.4rem]">
              Many Young People are
              <br />
              Stuck in the Wrong System
            </h2>

            <div className="mt-8 max-w-2xl text-base font-medium leading-relaxed text-neutral sm:text-base">
              <p>
                You were told to study hard, get good grades, and figure the rest out
                later. Now you&apos;re here, full of potential, surrounded by noise,
                and genuinely unsure what to do next. It&apos;s not your fault.
              </p>
              <p className="font-bold text-primary">
                But it is your responsibility to change it.
              </p>
            </div>

            <div className="mt-14 rounded-[2rem] bg-[#F4F3F1] px-7 py-8 text-primary sm:px-10 sm:py-10">
              <p className="text-base font-medium sm:text-lg">The cycle looks like this:</p>

              <ul className="mt-8 space-y-2 text-sm font-medium leading-relaxed sm:text-sm">
                {cycleItems.map((item) => (
                  <li key={item} className="flex gap-4">
                    <span aria-hidden="true">-</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-10 max-w-lg text-base font-bold leading-relaxed sm:text-lg">
                Talento exists to break this cycle. Not with motivation. With a
                System.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.08 }}
            className="w-full"
          >
            <div className="h-[32rem] w-full overflow-hidden bg-[#D9D9D9] sm:h-[40rem] lg:h-[46rem]">
              <img
                src="/images/talento.png"
                alt="Talento session"
                className="h-full w-full object-cover"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
