// src/components/HowItWorksSection.tsx
import { motion } from "framer-motion";

type Pill = {
  text: string;
  variant: "filled" | "outlined";
};

const PILLS: Pill[] = [
  { text: "Cohort-Based Learning", variant: "filled" },
  { text: "Weekly Guided Sessions", variant: "outlined" },
  { text: "Reflection And Assignments", variant: "filled" },
  { text: "Community Conversations", variant: "filled" },
  { text: "Accountability And Growth", variant: "outlined" },
];

function Scribble() {
  return (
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
  );
}

function PillCard({ text, variant, index }: Pill & { index: number }) {
  const base =
    "w-full text-center px-7 py-5 text-sm sm:text-base font-semibold";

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

export default function HowItWorksSection() {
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
            How Talento Works
          </motion.h2>

          <Scribble />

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

        <div className="mt-12 space-y-6">
          {/* Row 1: 3 */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PILLS.slice(0, 3).map((p, i) => (
              <PillCard key={p.text} {...p} index={i} />
            ))}
          </div>

          {/* Row 2: 2 centered */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:max-w-4xl md:mx-auto">
            {PILLS.slice(3).map((p, i) => (
              <PillCard key={p.text} {...p} index={i + 3} />
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="mt-14 flex justify-center"
        >
          <button className="bg-primary px-10 py-5 text-sm font-semibold text-white shadow-[10px_10px_0_0_rgba(37,37,37,0.35)] sm:text-base">
            Apply To Join Talento Today
          </button>
        </motion.div>
      </div>
    </section>
  );
}
