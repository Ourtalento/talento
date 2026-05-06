"use client";

import Link from "next/link";
import { motion } from "framer-motion";

const PROGRAMS = [
  {
    title: "Talento Core Program",
    price: "NG: Free / Intl: $30",
    image: "/banner1.png",
    description:
      "A structured cohort experience for young people who want clarity, accountability, and intentional growth.",
    benefits: [
      "Weekly guided sessions",
      "Reflection prompts and assignments",
      "Community-based learning",
    ],
  },
  {
    title: "Talento Private Program",
    price: "NG: N200,000 / Intl: $150",
    image: "/images/talento.png",
    featured: true,
    description:
      "A more personalised path for deeper guidance, tighter support, and a focused growth process tailored around your context.",
    benefits: [
      "Private and tailored support",
      "Higher-touch accountability",
      "Strategic personal development",
    ],
  },
  {
    title: "Talento Elite Program",
    price: "NG: N750,000 / Intl: $500",
    image: "/images/talento.png",
    description:
      "A premium growth experience for people who want deeper mentorship, closer support, and an intensive transformation path.",
    benefits: [
      "Premium one-on-one guidance",
      "Closer accountability and feedback",
      "Extended support for deeper growth",
    ],
  },
];

export default function ProgramsSection() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-[91rem] px-6 py-16 sm:px-10 sm:py-20 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-4xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="text-xl font-medium leading-none text-neutral sm:text-2xl"
          >
            Our Programmes
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="mt-6 text-4xl font-extrabold leading-tight text-primary sm:text-5xl lg:text-[3.5rem]"
          >
            Choose the Path That Matches
            <br />
            Where You Are Right Now.
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.1 }}
            className="mx-auto mt-8 max-w-3xl text-xl font-medium leading-relaxed text-neutral sm:text-2xl"
          >
            Three levels. Each one designed for a specific stage of your growth
            journey. Pick the one that fits where you are, not where you wish
            you were.
          </motion.p>
        </div>

        <div className="mt-20 grid gap-8 lg:grid-cols-3">
          {PROGRAMS.map((program, index) => {
            const featured = Boolean(program.featured);

            return (
              <motion.article
                key={program.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.35, delay: index * 0.08 }}
                className={[
                  "flex min-h-[38rem] flex-col rounded-[3.5rem] border-[2px] p-5 sm:min-h-[44rem]",
                  featured
                    ? "border-primary bg-primary text-white"
                    : "border-primary bg-white-soft text-primary",
                ].join(" ")}
              >
                <div className="h-52 overflow-hidden rounded-[2rem] bg-[#D9D9D9] sm:h-64">
                  <img
                    src={program.image}
                    alt={program.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="px-1 pt-10 sm:px-0">
                  <p
                    className={[
                      "mb-6 inline-flex rounded-full px-5 py-2 text-sm font-extrabold",
                      featured ? "bg-white text-primary" : "bg-primary text-white",
                    ].join(" ")}
                  >
                    {program.price}
                  </p>

                  <h3 className="text-3xl font-extrabold leading-tight sm:text-[2rem]">
                    {program.title}
                  </h3>

                  <p
                    className={[
                      "mt-5 text-base font-medium leading-relaxed sm:text-lg",
                      featured ? "text-white/75" : "text-neutral",
                    ].join(" ")}
                  >
                    {program.description}
                  </p>

                  <div className="mt-7 space-y-3">
                    {program.benefits.map((benefit) => (
                      <div key={benefit} className="flex items-start gap-3">
                        <span
                          className={[
                            "mt-2 h-2.5 w-2.5 shrink-0 rounded-full",
                            featured ? "bg-white" : "bg-primary",
                          ].join(" ")}
                        />
                        <p
                          className={[
                            "text-sm font-semibold leading-relaxed sm:text-base",
                            featured ? "text-white/85" : "text-primary/80",
                          ].join(" ")}
                        >
                          {benefit}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-auto pb-4 pt-10 flex items-center justify-between">
                  <Link
                    href="/register"
                    className={[
                      "block items-center justify-center rounded-full px-7 py-4 text-sm font-semibold transition",
                      featured
                        ? "bg-white text-primary hover:bg-[#F4F3F1]"
                        : "bg-primary text-white hover:bg-black",
                    ].join(" ")}
                  >
                    Apply Now
                  </Link>
                  <p
                    className={[
                      "rounded-full px-5 py-2 text-xl sm:text-3xl font-extrabold",
                      featured ? " text-white" : "text-primary",
                    ].join(" ")}
                  >
                    {program.price}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
