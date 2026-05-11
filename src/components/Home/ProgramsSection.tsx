"use client";

import Link from "next/link";
import { motion } from "framer-motion";

const PROGRAMS = [
  {
    title: "Talento Core Program",
    price: "NG: Free / Intl: $30",
    image: "/images/programs/t1.png",
    description:
      "The starting point. A structured cohort experience for young people who need clarity, direction, and a community that holds them accountable to real growth.",
    benefits: [
      "Weekly guided sessions and teachings",
      "Execution challenges and reflection prompts",
      "Community-based accountability and peer support",
    ],
  },
  {
    title: "Talento Private Program",
    price: "NG: N200,000 / Intl: $150",
    image: "/images/programs/t2.png",
    featured: true,
    description:
      "A more personalised path for those ready to go deeper. Closer guidance, tighter accountability, and a focused growth process built around your specific context and goals.",
    benefits: [
      "Private and tailored individual support",
      "Higher-touch accountability and check-ins",
      "Advanced skill building and personal branding strategy",
    ],
  },
  {
    title: "Talento Elite Program",
    price: "NG: N750,000 / Intl: $500",
    image: "/images/programs/t3.png",
    description:
      "This is not a class. A premium one-on-one strategy experience with Precious Evans - built entirely around who you are, what you've built, and where you're going.",
    benefits: [
      "Private one-on-one sessions with Precious Evans",
      "Personalised brand and income strategy",
      "Intensive support for serious, accelerated growth",
    ],
  },
];

export default function ProgramsSection() {
  return (
    <section className="bg-white-soft">
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 py-10 sm:px-10 sm:py-16 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-4xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="text-xs font-medium leading-none text-neutral sm:text-sm"
          >
            Our Programmes
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="mt-3 text-[24px] font-extrabold leading-tight text-primary sm:mt-6 sm:text-3xl lg:text-[2.4rem]"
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
            className="mx-auto mt-2 max-w-2xl text-sm font-medium leading-relaxed text-neutral sm:mt-2 sm:text-lg"
          >
            Three levels. Each one designed for a specific stage of your growth
            journey. Pick the one that fits where you are, not where you wish
            you were.
          </motion.p>
        </div>

        <div className="mt-8 grid gap-5 sm:mt-12 lg:grid-cols-3 xl:gap-6">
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
                  "flex h-full flex-col rounded-[2rem] border-2 p-4 sm:p-5",
                  featured
                    ? "border-primary bg-primary text-white"
                    : "border-primary bg-white-soft text-primary",
                ].join(" ")}
              >
                <div className="h-40 overflow-hidden rounded-[1.5rem] bg-[#D9D9D9] sm:h-48">
                  <img
                    src={program.image}
                    alt={program.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-1 flex-col px-1 pt-5 sm:px-0">
                  <p
                    className={[
                      "mb-4 w-52 text-center inline-flex rounded-full px-4 py-2 text-xs font-extrabold sm:text-sm",
                      featured ? "bg-white text-primary" : "bg-primary text-white",
                    ].join(" ")}
                  >
                    {program.price}
                  </p>

                  <h3 className="text-2xl font-extrabold leading-tight sm:text-[1.65rem]">
                    {program.title}
                  </h3>

                  <p
                    className={[
                      "mt-3 text-sm font-medium leading-relaxed sm:text-base",
                      featured ? "text-white/75" : "text-neutral",
                    ].join(" ")}
                  >
                    {program.description}
                  </p>

                  <div className="mt-5 space-y-2.5">
                    {program.benefits.map((benefit) => (
                      <div key={benefit} className="flex items-start gap-2.5">
                        <span
                          className={[
                            "mt-2 h-2 w-2 shrink-0 rounded-full",
                            featured ? "bg-white" : "bg-primary",
                          ].join(" ")}
                        />
                        <p
                          className={[
                            "text-sm font-semibold leading-relaxed",
                            featured ? "text-white/85" : "text-primary/80",
                          ].join(" ")}
                        >
                          {benefit}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-auto pb-1 pt-6">
                  <Link
                    href={`/register?program=${program.title.includes("Private") ? "private" : program.title.includes("Elite") ? "elite" : "core"}`}
                    className={[
                      "flex w-full items-center justify-center rounded-full px-7 py-4 text-sm font-semibold transition",
                      featured
                        ? "bg-white text-primary hover:bg-[#F4F3F1]"
                        : "bg-primary text-white hover:bg-black",
                    ].join(" ")}
                  >
                    Apply Now
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
