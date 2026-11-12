"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

type PlanPrice = {
  formatted: string;
  renewalFormatted: string | null;
};

const MEMBERSHIP_BENEFITS = [
  "One-on-one consultation calls",
  "Bi-weekly newsletters",
  "Weekly teaching sessions",
  "Case study breakdowns",
  "Community accountability check-ins",
  "Access to paid events",
  "Personal dashboard",
  "Community of like minds",
];

const FOUNDERS_BENEFITS = [
  "1-on-1 bi-weekly consultation calls",
  "Weekly personalized teaching + strategy sessions",
  "Real case study sessions applied directly to your business",
  "Dedicated accountability partner & follow-up",
  "Priority access to paid events (early bird + discounted)",
  "Personal dashboard with growth tracking",
  "Founders-only community + networking",
  "Bi-weekly newsletters",
];

const PROGRAMS = [
  {
    code: "monthly",
    title: "Monthly Plan",
    fallbackPrice: "₦3,400",
    image: "/images/programs/t1.png",
    description:
      "Pay monthly for ongoing access to the Ourtalento membership experience. You'll get access to:",
  },
  {
    code: "yearly",
    title: "Yearly Plan",
    fallbackPrice: "₦40,000",
    image: "/images/programs/yearly-plan.png",
    featured: true,
    description:
      "Pay yearly for 12 months of access to the Ourtalento membership experience. You'll get access to:",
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
                  },
                ]
            )
          )
        );
      })
      .catch(() => { });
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
            Our Memberships
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="mt-3 text-[24px] font-extrabold leading-tight text-primary sm:mt-6 sm:text-3xl lg:text-[2.4rem]"
          >
            Choose a Suitable
            <br />
            Membership Plan for You.
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.1 }}
            className="mx-auto mt-2 max-w-2xl text-sm font-medium leading-relaxed text-neutral sm:mt-2 sm:text-lg"
          >
            Get the same membership benefits with monthly or yearly billing.
          </motion.p>
        </div>

        <div className="mx-auto mt-8 grid max-w-5xl gap-5 sm:mt-12 lg:grid-cols-2 xl:gap-6">
          {PROGRAMS.map((program, index) => {
            const featured = Boolean(program.featured);
            const price = prices[program.code];

            return (
              <motion.article
                key={program.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.35, delay: index * 0.08 }}
                className={[
                  "flex h-full flex-col rounded-4xl border-2 p-4 sm:p-5",
                  featured
                    ? "border-primary bg-primary text-white"
                    : "border-primary bg-white-soft text-primary",
                ].join(" ")}
              >
                <div className="h-40 overflow-hidden rounded-3xl bg-[#D9D9D9] sm:h-48">
                  <img
                    src={program.image}
                    alt={program.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-1 flex-col px-1 pt-5 sm:px-0">
                  <div className="mb-4 flex flex-wrap items-center gap-3">
                    <p
                      className={[
                        "inline-flex w-fit min-w-24 max-w-full items-center justify-center rounded-full px-5 py-2 text-xl font-extrabold md:text-2xl",
                        featured ? "bg-white text-primary" : "bg-primary text-white",
                      ].join(" ")}
                    >
                      {price?.formatted ?? program.fallbackPrice}
                    </p>

                    <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                      {featured ? "per year" : "per month"}
                    </span>
                  </div>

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
                    {MEMBERSHIP_BENEFITS.map((benefit) => (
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
                    Start Now
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
        <section
          aria-labelledby="founders-room-heading"
          className="mx-auto mt-12 grid max-w-5xl gap-8 border-t border-primary/20 py-10 text-primary sm:mt-16 lg:grid-cols-2 lg:gap-12"
        >
          <div>
            <h2 id="founders-room-heading" className="text-3xl font-extrabold leading-tight">
              Join the Founders Room
            </h2>
            <p className="mt-3 max-w-sm text-base leading-relaxed text-neutral">
              Book a free consultation call with Precious Evans to talk about your business and explore the Founders Room.
            </p>
            <a
              href="https://cal.com/precious-evans-cch1ym/truecallswithpe"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex rounded-full bg-primary px-7 py-4 text-sm font-semibold text-white hover:bg-black"
            >
              Book a Call
            </a>
          </div>
          <ul className="list-disc space-y-2.5 pl-5 text-sm font-semibold leading-relaxed">
            {FOUNDERS_BENEFITS.map((benefit) => (
              <li key={benefit}>{benefit}</li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
