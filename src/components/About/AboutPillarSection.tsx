// src/components/PillarsSection.tsx
import { motion } from "framer-motion";

const ITEMS = [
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
  {
    title: "PURPOSE",
    bg: "bg-block-green",
    details: "Living intentionally, not reactively.",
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
        "relative w-full",
        "border-2 border-primary",
        "shadow-[8px_8px_0_0_rgba(37,37,37,0.9)]",
        "overflow-hidden",
        "min-h-30 sm:min-h-45 md:min-h-60",
        bg,
      ].join(" ")}
    >
      <div className="p-6 sm:p-8">
        <h3 className="font-gluten font-bold text-center text-white text-3xl sm:text-4xl tracking-wide">
          {title}
        </h3>
        <div className="flex justify-center items-center">
          <p className="text-center text-white text-xl sm:text-2xl">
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
      {/* keep the same line background vibe */}
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage: "url(/linebg.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-16 sm:pb-20 md:pb-24">
        <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-3">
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
