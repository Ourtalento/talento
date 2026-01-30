// src/components/WhyJoinSection.tsx
import { motion } from "framer-motion";
import { NavLink } from "react-router-dom";

export default function WhyJoinSection() {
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
              Why Apply to Join
              <br />
              Our Community?
            </motion.h2>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.35, delay: 0.05 }}
              className="mt-6 space-y-6 text-[rgba(37,37,37,0.65)]"
            >
              <p className="text-lg">Growth requires consciousness.</p>

              <p className="max-w-xl text-lg leading-relaxed">
                Talento helps students rediscover their identity, develop
                ethically, and live with purpose, not by motivation, but by
                clarity, structure, and intentional learning.
              </p>

              <p className="max-w-xl text-lg leading-relaxed">
                If you’re ready to stop living on autopilot and start growing
                deliberately, Talento is for you.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.35, delay: 0.1 }}
              className="mt-10"
            >
              <NavLink
                to="/about"
                className="inline-flex items-center gap-3 border-2 border-primary bg-transparent px-8 py-4 font-semibold text-primary shadow-[6px_6px_0_0_rgba(37,37,37,0.7)] hover:-translate-y-px hover:shadow-[8px_8px_0_0_rgba(37,37,37,0.8)] transition"
              >
                More About Us
                <img src="/right-icon.svg" alt="" className="h-5 w-5" />
              </NavLink>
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
            <div className="w-full max-w-xl border-2 border-primary shadow-[10px_10px_0_0_rgba(37,37,37,0.9)]">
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
