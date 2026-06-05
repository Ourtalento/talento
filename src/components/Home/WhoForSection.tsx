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
    step: "Step 2",
    title: "Learn High-Income Skills:",
    description: "Communication, Personal Branding, Business Skills.",
    badgeSide: "right",
  },
  {
    step: "Step 3",
    title: "Build Income Systems:",
    description: "Turn your skills into services, get clients, create income streams.",
    badgeSide: "left",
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

export default function WhoForSection() {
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
            The System
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="text-[24px] font-extrabold leading-tight text-primary sm:text-5xl md:text-[2.4rem]"
          >
            Ourtalento&apos;s Framework Design
          </motion.h2>
        </div>

        <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:mt-10 sm:gap-5 lg:max-w-4xl lg:grid-cols-2 lg:gap-6">
          {STEPS.map((item, index) => (
            <FrameworkCard key={item.step} {...item} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
