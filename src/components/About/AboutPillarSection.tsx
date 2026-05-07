"use client";

// src/components/PillarsSection.tsx
import { motion } from "framer-motion";

const ITEMS = [
  {
    title: "PURPOSE",
    bg: "bg-block-green",
    details: "Living intentionally, not reactively.",
  },
  {
    title: "IDENTITY",
    bg: "bg-block-blue",
    details: "Knowing who you are before choosing who to become.",
  },
  {
    title: "INFLUENCE",
    bg: "bg-block-orange",
    details: "Expressing yourself authentically and ethically.",
  },
];

function Card({
  title,
  details,
  bg,
  index,
}: {
  title: string;
  details: string;
  bg: string;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
      className={[
        "relative w-full shadow-lg",
        // "border-2 border-primary",
        // "shadow-[8px_8px_0_0_rgba(37,37,37,0.9)]",
        "overflow-hidden rounded-[1.25rem] sm:rounded-[2rem]",
        "min-h-36 sm:min-h-45 md:min-h-60",
        bg,
      ].join(" ")}
    >
      <div className="flex min-h-36 flex-col items-center justify-center gap-2 p-3 text-center sm:min-h-64 sm:gap-4 sm:p-8">
        <span className="font-gluten block text-center text-sm font-bold tracking-wide text-white sm:text-4xl">
          {title}
        </span>
        <div className="flex justify-center items-center">
          <p className="text-center text-[0.68rem] leading-snug text-white sm:text-xl">
            {details}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export default function AboutPillarsSection() {
  return (
    <section className="relative">
      <div className="text-center text-4xl font-extrabold leading-tight text-primary sm:text-5xl">
        <h1>What We Teach</h1>
        <div className="flex items-center justify-center my-3 md:my-6">
          <img src="/images/zigzag line.png" alt="" />
        </div>
      </div>
      <div className="relative mx-auto max-w-7xl lg:max-w-[80%] px-4 pb-10 sm:pb-16 md:pb-20">
        <div className="grid grid-cols-3 gap-3 sm:gap-8">
          {ITEMS.map((item, idx) => (
            <Card
              key={item.title}
              title={item.title}
              details={item.details}
              bg={item.bg}
              index={idx}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
