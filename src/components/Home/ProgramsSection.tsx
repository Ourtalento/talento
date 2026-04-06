"use client";

import Link from "next/link";
import { motion } from "framer-motion";

const PROGRAMS = [
  {
    title: "Talento Core Program",
    price: "N45,000",
    image: "/banner1.png",
    accentClass: "bg-block-orange",
    description:
      "A structured cohort experience for students and young adults who want clarity, accountability, and intentional growth.",
    bullets: [
      "Weekly guided sessions",
      "Reflection prompts and assignments",
      "Community-based learning",
    ],
  },
  {
    title: "Talento Private Program",
    price: "N200,000",
    image: "/images/talento.png",
    accentClass: "bg-block-blue",
    description:
      "A more personalised path for deeper guidance, tighter support, and a focused growth process tailored around your context.",
    bullets: [
      "More private and tailored support",
      "Higher-touch accountability",
      "Deeper strategic personal development",
    ],
  },
  {
    title: "Talento Elite Program",
    price: "N750,000",
    image: "/images/talento.png",
    accentClass: "bg-primary",
    description:
      "A premium growth experience for people who want deeper mentorship, closer support, and a more intensive path to personal transformation.",
    bullets: [
      "Premium one-on-one guidance",
      "Closer accountability and strategic feedback",
      "Extended support for deeper growth",
    ],
  },
];

export default function ProgramsSection() {
  return (
    <section>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-neutral">
            Our Programs
          </p>
          <h2 className="mt-4 text-4xl text-primary sm:text-5xl">
            Choose The Path That Fits
            <br />
            Your Growth Season.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
            Whether you want a cohort-based journey or a more focused private
            experience, Talento has a program designed to help you grow with
            structure and intention.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-3">
          {PROGRAMS.map((program, index) => (
            <motion.article
              key={program.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.35, delay: index * 0.08 }}
              className="flex h-full flex-col overflow-hidden border-2 border-primary bg-white-soft/90 shadow-[10px_10px_0_0_rgba(37,37,37,0.16)]"
            >
              <div className="relative h-72 overflow-hidden border-b-2 border-primary bg-[#f6efe8]">
                <span
                  className={[
                    "absolute left-5 top-5 z-10 inline-flex px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white",
                    program.accentClass,
                  ].join(" ")}
                >
                  {program.price}
                </span>
                <img
                  src={program.image}
                  alt={program.title}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex flex-1 flex-col p-6 sm:p-8">
                <h3 className="text-3xl text-primary sm:text-4xl">
                  {program.title}
                </h3>

                <p className="mt-4 text-base leading-relaxed text-[rgba(37,37,37,0.72)] sm:text-lg">
                  {program.description}
                </p>

                <div className="mt-6 space-y-3">
                  {program.bullets.map((bullet) => (
                    <div key={bullet} className="flex items-start gap-3">
                      <span
                        className={[
                          "mt-1 h-3.5 w-3.5 shrink-0 border border-primary",
                          program.accentClass,
                        ].join(" ")}
                      />
                      <p className="text-[rgba(37,37,37,0.78)]">{bullet}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-auto pt-8">
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-3 bg-primary px-7 py-4 text-sm font-semibold text-white shadow-[8px_8px_0_0_rgba(37,37,37,0.2)] transition hover:-translate-y-px"
                  >
                    Enroll Now
                    <img src="/text-icon.svg" alt="" className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
