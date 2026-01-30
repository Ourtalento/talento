// src/components/PillarsSection.tsx
import { motion } from "framer-motion";

const ITEMS = [
  { title: "IDENTITY", bg: "bg-block-blue" },
  { title: "INFLUENCE", bg: "bg-block-orange" },
  { title: "PURPOSE", bg: "bg-block-green" },
];

function Card({
  title,
  bg,
  index,
}: {
  title: string;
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
        "min-h-80 sm:min-h-95 md:min-h-110",
        bg,
      ].join(" ")}
    >
      <div className="p-6 sm:p-8">
        <h3 className="font-gluten font-bold text-center text-white text-3xl sm:text-4xl tracking-wide">
          {title}
        </h3>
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

      <div className="relative mx-auto max-w-6xl px-4 pb-16 sm:pb-20 md:pb-24">
        <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-3">
          {ITEMS.map((item, idx) => (
            <Card
              key={item.title}
              title={item.title}
              bg={item.bg}
              index={idx}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
