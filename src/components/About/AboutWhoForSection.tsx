// src/components/WhoForSection.tsx
import { motion } from "framer-motion";

type Pill = {
  text: string;
  variant: "filled" | "outlined";
};

const PILLS: Pill[] = [
  { text: "Feel Disconnected From Themselves", variant: "filled" },
  { text: "Care About Meaning, Not Just Success", variant: "outlined" },
  { text: "Are Ready To Live Intentionally", variant: "filled" },
  { text: "Want Influence Without Losing Integrity", variant: "filled" },
  {
    text: "Want Clarity Before Committing To Life Decisions",
    variant: "outlined",
  },
];

function PillCard({ text, variant, index }: Pill & { index: number }) {
  const base =
    "w-full text-center px-6 py-5 text-sm sm:text-base font-semibold";
  const filled =
    "bg-primary text-white shadow-[8px_8px_0_0_rgba(37,37,37,0.35)]";
  const outlined =
    "bg-white-soft text-primary border-2 border-primary shadow-[8px_8px_0_0_rgba(37,37,37,0.9)]";

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className={[base, variant === "filled" ? filled : outlined].join(" ")}
    >
      {text}
    </motion.div>
  );
}

export default function AboutWhoForSection() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="text-center">
          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="text-4xl font-extrabold text-primary sm:text-5xl"
          >
            Who is Talento for?
          </motion.h2>

          {/* Scribble underline (inline svg so you don’t need another asset) */}
          <div className="mt-2 flex justify-center">
            <svg
              width="320"
              height="14"
              viewBox="0 0 320 14"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M0.137207 12.9958L86.7792 0.995789L59.9989 12.9958L189.962 0.995789L140.34 12.9958L270.303 0.995789L223.043 12.9958L319.137 3.92262"
                stroke="black"
                stroke-width="2"
              />
            </svg>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.06 }}
            className="mx-auto mt-4 max-w-xl text-lg text-[rgba(37,37,37,0.65)]"
          >
            Talento is for students and
            <br className="hidden sm:block" />
            young adults who:
          </motion.p>
        </div>

        {/* Pills layout */}
        <div className="mt-12 space-y-6">
          {/* Row 1: 3 items */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PILLS.slice(0, 3).map((p, i) => (
              <PillCard key={p.text} {...p} index={i} />
            ))}
          </div>

          {/* Row 2: 2 items centered */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:max-w-4xl md:mx-auto">
            {PILLS.slice(3).map((p, i) => (
              <PillCard key={p.text} {...p} index={i + 3} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
