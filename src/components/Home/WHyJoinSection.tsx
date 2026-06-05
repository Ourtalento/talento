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
      <div className="mx-auto max-w-6xl lg:max-w-[75%] px-4 py-10 sm:py-16 md:py-12">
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

            <h2 className="mt-5 text-[24px] font-extrabold leading-[1.18] text-primary sm:text-5xl md:text-[2.4rem]">
              Many Young People are
              <br />
              Stuck in the Wrong System
            </h2>

            <div className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-neutral sm:text-base">
              <p>
                You were told to study hard, get good grades, and figure the rest out
                later. Now you&apos;re here, full of potential, surrounded by noise,
                and genuinely unsure what to do next. It&apos;s not your fault.
              </p>
              <p className="font-bold text-primary">
                But it is your responsibility to change it.
              </p>
            </div>

            <div className="mt-3 rounded-4xl bg-[#F4F3F1] px-7 py-8 text-primary sm:px-10 sm:py-10">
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
                Ourtalento exists to break this cycle. Not with motivation. With a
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
            <div className="h-[28rem] w-full overflow-hidden bg-[#D9D9D9] md:h-[38rem]">
              <img
                src="/images/talento.jpg"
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
