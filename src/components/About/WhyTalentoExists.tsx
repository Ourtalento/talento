// src/components/WhyJoinSection.tsx
import { motion } from "framer-motion";
import { NavLink } from "react-router-dom";

export default function WhyTalentoExists() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:py-16 md:py-20">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
          {/* Left text */}
          <div>
            <motion.h2
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.35 }}
              className="text-4xl font-extrabold leading-tight text-primary sm:text-5xl"
            >
              Why Talento Exists
            </motion.h2>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.35, delay: 0.05 }}
              className="mt-6 space-y-6 text-[rgba(37,37,37,0.65)]"
            >
              <p className="text-lg">
                Many students lose consciousness of their identity early.
              </p>

              <p className="max-w-xl text-lg leading-relaxed">
                They adopt expectations. <br />
                They accept definitions. <br />
                They stop questioning.
              </p>

              <p className="max-w-xl text-lg leading-relaxed">
                Talento exists to help students:
                <ul className="list-disc pl-6">
                  <li>Reclaim awareness of their identity</li>
                  <li>Develop ethically and consciously</li>
                  <li>Break free from limiting societal constructs</li>
                  <li>Live with purpose and responsibility</li>
                </ul>
              </p>
            </motion.div>
          </div>

          {/* Right image */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.08 }}
            className="flex md:justify-end"
          >
            <div className="w-full max-w-xl border-2 border-primary shadow-[5px_5px_0_0_rgba(37,37,37,0.9)]">
              {/* Use whichever image you want here */}
              <img
                src="/smiley.png"
                alt="Talento session"
                className="h-80 w-full object-cover sm:h-90 md:h-140"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
