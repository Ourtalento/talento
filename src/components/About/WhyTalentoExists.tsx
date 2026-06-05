"use client";

// src/components/WhyJoinSection.tsx
import { motion } from "framer-motion";

export default function WhyOurtalentoExists() {
  return (
    <section>
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 py-10 sm:py-14 md:py-16">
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
              Why Ourtalento Exists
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

              <div className="max-w-xl text-lg leading-relaxed">
                <p>Ourtalento exists to help students:</p>
                <ul className="mt-3 list-disc pl-6">
                  <li>Reclaim awareness of their identity</li>
                  <li>Develop ethically and consciously</li>
                  <li>Break free from limiting societal constructs</li>
                  <li>Live with purpose and responsibility</li>
                </ul>
              </div>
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
            <div className="w-full max-w-xl shadow-lg">
              {/* Use whichever image you want here */}
              <img
                src="/images/Ourtalento.png"
                alt="Ourtalento session"
                className="h-80 w-full object-cover sm:h-90 md:h-140"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
