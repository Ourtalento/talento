"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

type PlanPrice = {
  formatted: string;
  renewalFormatted: string | null;
  pricingRegion: "NG" | "USD";
};

const PROGRAMS = [
  {
    code: "monthly",
    title: "Monthly Plan",
    fallbackPrice: "$25",
    image: "/images/programs/t1.png",
    description:
      "Pay monthly for the first three months, then continue at the lower renewal rate once the initial period is completed.",
    getBenefits: (price?: PlanPrice) => [
      `${price?.formatted ?? "$25"}/month for the first 3 months`,
      `Renews at ${price?.renewalFormatted ?? "$10"}/month after month 3`,
      "Book a call access after payment",
    ],
  },
  {
    code: "three_months",
    title: "Three-Month Plan",
    fallbackPrice: "$65",
    image: "/images/programs/t2.png",
    featured: true,
    description:
      "Pay upfront for three months of Talento access, then continue on the lower monthly renewal rate after the access period.",
    getBenefits: (price?: PlanPrice) => [
      `${price?.formatted ?? "$65"} upfront for 3 months`,
      "Access unlocks after payment is confirmed",
      `Renews at ${price?.renewalFormatted ?? "$10"}/month after 3 months`,
    ],
  },
];

export default function ProgramsSection() {
  const [prices, setPrices] = useState<Record<string, PlanPrice>>({});

  useEffect(() => {
    fetch("/api/pricing", { cache: "no-store" })
      .then((response) => response.json())
      .then((result) => {
        if (!result.success) return;
        setPrices(
          Object.fromEntries(
            result.data.plans.map(
              (plan: {
                code: string;
                formatted: string;
                renewalFormatted: string | null;
              }) => [
                plan.code,
                {
                  formatted: plan.formatted,
                  renewalFormatted: plan.renewalFormatted,
                  pricingRegion: result.data.pricingRegion,
                },
              ]
            )
          )
        );
      })
      .catch(() => {});
  }, []);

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
            Two clear ways to start. Pay monthly for the first three months, or
            pay upfront for three months and renew monthly after that.
          </motion.p>
        </div>

        <div className="mx-auto mt-8 grid max-w-5xl gap-5 sm:mt-12 lg:grid-cols-2 xl:gap-6">
          {PROGRAMS.map((program, index) => {
            const featured = Boolean(program.featured);
            const price = prices[program.code];
            const benefits = program.getBenefits(price);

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
                      "mb-4 inline-flex w-fit min-w-24 max-w-full items-center justify-center rounded-full px-5 py-2 text-lg md:text-xl font-extrabold sm:text-sm",
                      featured ? "bg-white text-primary" : "bg-primary text-white",
                    ].join(" ")}
                  >
                    {price?.formatted ?? program.fallbackPrice}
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
                    {benefits.map((benefit) => (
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
                    href={`/register?program=${program.code}`}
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
