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
        "relative w-full shadow-lg",
        "overflow-hidden",
        "min-h-80 sm:min-h-95 md:min-h-110",
        bg,
      ].join(" ")}
    >
      <div className="flex min-h-80 flex-col items-center justify-center gap-8 p-6 text-center sm:min-h-95 sm:p-8 md:min-h-110">
        <div className="rounded-full border border-white/30 bg-white/10 p-5 backdrop-blur-[2px]">
          <Icon className="h-24 w-24 text-white sm:h-28 sm:w-28 md:h-32 md:w-32" strokeWidth={2.2} />
        </div>

        <span className="font-gluten font-bold text-white text-3xl sm:text-4xl tracking-wide">
          {title}
        </span>
      </div>
    </motion.div>
  );
}

export default function PillarsSection() {
  return (
    <section className="relative">
      {/* keep the same line background vibe */}
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage: "url(/linebg.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-16 sm:pb-20 md:pb-24">
        <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-3">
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
