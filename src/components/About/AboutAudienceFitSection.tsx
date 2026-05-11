"use client";

import { motion } from "framer-motion";

const AUDIENCES = [
  {
    title: "Starters: Clarity Seekers",
    description:
      "You don't know what to do with your life. You feel like everyone around you is moving and you're standing still. You have energy but no direction. You've tried things and they haven't worked. You're not lazy, you're just unclear.",
    bestFit: "Talento Core Program",
  },
  {
    title: "Builders: Growth Seekers",
    description:
      "You're already doing something but it's not growing fast enough. You want to build a personal brand, increase your income, or turn what you know into something that pays. You're ready to invest seriously in your next level.",
    bestFit: "Private Program or Strategy Session",
  },
];

export default function AboutAudienceFitSection() {
  return (
    <section className="bg-white-soft py-10 sm:py-16 lg:py-12">
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35 }}
            className="text-xs font-medium leading-none text-neutral sm:text-sm"
          >
            Who Talento Is For?
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="mt-3 text-[24px] font-extrabold leading-tight text-primary sm:text-5xl md:text-[2.4rem]"
          >
            If Any of These Sound Like You, You&apos;re in the Right Place.
          </motion.h2>
        </div>

        <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 lg:mt-16 lg:grid-cols-2">
          {AUDIENCES.map((audience, index) => (
            <motion.article
              key={audience.title}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.35, delay: index * 0.06 }}
              className="flex min-h-[22rem] flex-col justify-between rounded-[2rem] bg-primary px-8 py-10 text-white sm:px-12 lg:min-h-[21rem] lg:rounded-[3rem]"
            >
              <div>
                <h3 className="text-xl font-extrabold leading-tight">
                  {audience.title}
                </h3>
                <p className="mt-7 max-w-xl text-sm sm:text-base leading-relaxed text-white">
                  {audience.description}
                </p>
              </div>

              <p className="mt-6 text-xl font-extrabold leading-snug">
                Best fit: {audience.bestFit}
              </p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
