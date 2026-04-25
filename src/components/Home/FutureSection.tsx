"use client";

// src/components/FutureSection.tsx
import { motion } from "framer-motion";

const ITEMS = [
  "Know who you are and what matters to you",
  "Have clear values and ethical boundaries",
  "Communicate authentically and confidently",
  "Build a personal brand rooted in truth",
  "Make decisions from clarity, not pressure",
];

function Scribble() {
  return (
    <div className="mt-12 flex justify-center">
      <svg
        width="320"
        height="14"
        viewBox="0 0 320 14"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="text-white"
      >
        <path
          d="M0.137207 12.9958L86.7792 0.995789L59.9989 12.9958L189.962 0.995789L140.34 12.9958L270.303 0.995789L223.043 12.9958L319.137 3.92262"
          stroke="white"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}

export default function FutureSection() {
  return (
    <section>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35 }}
          className="rounded-[2rem] bg-primary text-white shadow-[12px_12px_0_0_rgba(37,37,37,0.9)]"
        >
          <div className="px-8 py-14 sm:px-12 sm:py-16 md:px-16">
            <h2 className="text-5xl font-extrabold tracking-tight sm:text-6xl">
              Your Future!
            </h2>

            <p className="mt-6 max-w-2xl text-xl font-semibold leading-relaxed text-white/90 sm:text-2xl">
              At the end of your journey with
              <br />
              Talento, you will:
            </p>

            <div className="mt-12 grid gap-10 md:grid-cols-2 md:gap-14">
              {/* Left 1-3 */}
              <div className="space-y-8">
                {ITEMS.slice(0, 3).map((text, idx) => (
                  <div key={text} className="flex gap-4">
                    <div className="text-2xl font-extrabold">{idx + 1}.</div>
                    <div className="text-xl font-semibold leading-snug sm:text-2xl">
                      {text}
                    </div>
                  </div>
                ))}
              </div>

              {/* Right 4-5 */}
              <div className="space-y-8">
                {ITEMS.slice(3).map((text, idx) => (
                  <div key={text} className="flex gap-4">
                    <div className="text-2xl font-extrabold">{idx + 4}.</div>
                    <div className="text-xl font-semibold leading-snug sm:text-2xl">
                      {text}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Scribble />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
