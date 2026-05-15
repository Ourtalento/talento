"use client";

// src/components/HowItWorksSection.tsx
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

type ProcessStep = {
  step: string;
  title: string;
  description: string;
  badgeSide: "left" | "right";
};

const STEPS: ProcessStep[] = [
  {
    step: "Step 1",
    title: "Apply:",
    description: "Tell us where you are, what you want to build, and what you need help with.",
    badgeSide: "left",
  },
  {
    step: "Step 2",
    title: "Intensive 3months Learning:",
    description: "Learn inside guided sessions with a community moving in the same direction.",
    badgeSide: "right",
  },
  {
    step: "Step 3",
    title: "Build:",
    description: "Turn lessons into offers, assets, routines, and income-building action.",
    badgeSide: "left",
  },
  {
    step: "Step 4",
    title: "Stay Consistent:",
    description: "Use accountability, feedback, and weekly execution to keep going.",
    badgeSide: "right",
  },
];

function ProcessCard({ step, title, description, badgeSide, index }: ProcessStep & { index: number }) {
  const badge = (
    <div className="flex h-10 min-w-[5.25rem] items-center justify-center rounded-full bg-primary px-3 text-xs font-extrabold text-white sm:h-16 sm:min-w-[8rem] sm:px-6 sm:text-xl">
      {step}
    </div>
  );

  const copy = (
    <p className="text-xs font-medium leading-snug text-neutral sm:text-lg lg:text-xl">
      <span className="font-bold text-primary">{title}</span>
      <span className="block text-[0.7rem] sm:text-base">
        {description}
      </span>
    </p>
  );

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="flex min-h-[8.5rem] flex-col items-start gap-3 rounded-[1.25rem] border-2 border-[#666] px-3 py-4 sm:min-h-[7.5rem] sm:gap-4 sm:rounded-5xl sm:px-7 md:flex-row md:items-center md:gap-5 md:rounded-[3rem] lg:px-8"
    >
      {badgeSide === "left" ? (
        <>
          {badge}
          {copy}
        </>
      ) : (
        <>
          {copy}
          <div className="order-first md:order-none md:ml-auto">{badge}</div>
        </>
      )}
    </motion.article>
  );
}

export default function HowItWorksSection() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-10">
        <div className="text-center">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="text-xs font-medium leading-none text-neutral sm:text-sm"
          >
            How It Works
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="text-[24px] font-extrabold leading-tight text-primary sm:text-3xl lg:text-[2.4rem]"
          >
            From Clarity to Consistent Action
          </motion.h2>
        </div>

        <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:mt-10 sm:gap-5 lg:max-w-4xl lg:grid-cols-2 lg:gap-6">
          {STEPS.map((item, index) => (
            <ProcessCard key={item.step} {...item} index={index} />
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="mt-8 flex justify-center sm:mt-10"
        >
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-4 text-sm font-semibold text-white transition hover:bg-black"
          >
            Join the Community
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
