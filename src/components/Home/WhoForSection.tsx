"use client";

// src/components/WhoForSection.tsx
import { motion } from "framer-motion";

type FrameworkStep = {
  step: string;
  title: string;
  description: string;
  badgeSide: "left" | "right";
};

const STEPS: FrameworkStep[] = [
  {
    step: "Step 1",
    title: "Discover Your Path:",
    description:
      "Gain clarity on who you are, what you're good at, and what you can monetise.",
    badgeSide: "left",
  },
  {
    step: "Step 3",
    title: "Build Income Systems:",
    description: "Turn your skills into services, get clients, create income streams.",
    badgeSide: "left",
  },
  {
    step: "Step 2",
    title: "Learn High-Income Skills:",
    description: "Communication, Personal Branding, Business Skills.",
    badgeSide: "right",
  },
  {
    step: "Step 4",
    title: "Stay Accountable:",
    description: "Community check-ins, challenges, mentorship, structure.",
    badgeSide: "right",
  },
];

function FrameworkCard({ step, title, description, badgeSide, index }: FrameworkStep & { index: number }) {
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

export default function WhoForSection() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-[91rem] px-6 py-16 sm:px-10 sm:py-20 lg:px-12 lg:py-24">
        <div className="text-center">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="text-xl font-medium leading-none text-neutral sm:text-2xl"
          >
            The System
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="text-4xl font-extrabold leading-tight text-primary sm:text-5xl lg:text-[3.6rem]"
          >
            Talento&apos;s Framework Design
          </motion.h2>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-x-10 gap-y-12 lg:grid-cols-2">
          {STEPS.map((item, index) => (
            <FrameworkCard key={item.step} {...item} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
