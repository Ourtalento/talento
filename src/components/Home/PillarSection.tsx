"use client";

// src/components/PillarsSection.tsx
import { motion } from "framer-motion";
import {
  Fingerprint,
  Magnet,
  Puzzle,
  type LucideIcon,
} from "lucide-react";

const ITEMS = [
  { title: "PURPOSE", bg: "bg-block-green", icon: Puzzle },
  { title: "IDENTITY", bg: "bg-block-blue", icon: Fingerprint },
  { title: "INFLUENCE", bg: "bg-block-orange", icon: Magnet },
];

function Card({
  title,
  bg,
  icon: Icon,
  index,
}: {
  title: string;
  bg: string;
  icon: LucideIcon;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
      className={[
        "relative w-full",
        "overflow-hidden rounded-[1.25rem] sm:rounded-[2rem]",
        "min-h-36 sm:min-h-95 md:min-h-110",
        bg,
      ].join(" ")}
    >
      <div className="flex min-h-36 flex-col items-center justify-center gap-3 p-3 text-center sm:min-h-95 sm:gap-8 sm:p-8 md:min-h-110">
        <div className="rounded-full border border-white/30 bg-white/10 p-3 backdrop-blur-[2px] sm:p-5">
          <Icon className="h-10 w-10 text-white sm:h-28 sm:w-28 md:h-32 md:w-32" strokeWidth={2.2} />
        </div>

        <span className="font-gluten text-sm font-bold tracking-wide text-white sm:text-4xl">
          {title}
        </span>
      </div>
    </motion.div>
  );
}

export default function PillarsSection() {
  return (
    <section className="relative">
      <div className="relative mx-auto max-w-6xl lg:max-w-[75%] px-4 pb-10 sm:pb-16 md:pb-20">
        <div className="grid grid-cols-3 gap-3 sm:gap-8">
          {ITEMS.map((item, idx) => (
            <Card
              key={item.title}
              title={item.title}
              bg={item.bg}
              icon={item.icon}
              index={idx}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
