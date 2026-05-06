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
    step: "Step 3",
    title: "Build:",
    description: "Turn lessons into offers, assets, routines, and income-building action.",
    badgeSide: "left",
  },
  {
    step: "Step 2",
    title: "Join the Cohort:",
    description: "Learn inside guided sessions with a community moving in the same direction.",
    badgeSide: "right",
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
    <div className="flex h-16 min-w-[8rem] items-center justify-center rounded-[1.5rem] bg-primary px-6 text-xl font-extrabold text-white sm:h-24 sm:min-w-[11rem] sm:rounded-[2rem] sm:px-8 sm:text-[2rem]">
      {step}
    </div>
  );

  const copy = (
    <p className="text-xl font-medium leading-snug text-neutral sm:text-2xl lg:text-[1.7rem]">
      <span className="font-bold text-primary">{title}</span>
      <span className="block text-sm sm:text-lg">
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
      className="flex min-h-[10.5rem] flex-col items-start gap-6 rounded-[2.25rem] border-[3px] border-[#666] px-7 py-7 sm:px-10 md:flex-row md:items-center md:gap-8 md:rounded-[5rem] lg:px-12"
    >
      {badgeSide === "left" ? (
        <>
          {badge}
          {copy}
        </>
      ) : (
        <>
          {copy}
          <div className="md:ml-auto">{badge}</div>
        </>
      )}
    </motion.article>
  );
}

export default function HowItWorksSection() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-[91rem] px-6 py-16 sm:px-10 sm:py-20 lg:px-12 lg:py-12">
        <div className="text-center">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="text-xl font-medium leading-none text-neutral sm:text-2xl"
          >
            How It Works
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="text-4xl font-extrabold leading-tight text-primary sm:text-5xl lg:text-[3.6rem]"
          >
            From Clarity to Consistent Action
          </motion.h2>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-x-10 gap-y-12 lg:grid-cols-2">
          {STEPS.map((item, index) => (
            <ProcessCard key={item.step} {...item} index={index} />
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="mt-16 flex justify-center"
        >
          <Link
            href="/register"
            className="inline-flex items-center gap-3 rounded-full bg-primary px-8 py-5 text-sm font-semibold text-white transition hover:bg-black sm:text-base"
          >
            Apply to join Talento
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
