"use client";

// src/components/WhoForSection.tsx
import { motion } from "framer-motion";

type FrameworkStep = {
    title: string;
    description: string;
    badgeSide: "left" | "right";
};

const STEPS: FrameworkStep[] = [
    {
        title: "Weekly Consultation Calls:",
        description:
            "Live calls where you bring your questions, your blockers, and your goals and leave with clarity and a clear next step. Not a lecture. A conversation.",
        badgeSide: "left",
    },
    {
        title: "Accountability & Follow-Up:",
        description: "We don't let you disappear. Regular check-ins ensure you're moving, not just consuming. The accountability layer is what separates people who transform from people who just pay for memberships.",
        badgeSide: "right",
    },
    {
        title: "Weekly Case Study Practical Teachings:",
        description: "Not theory. Real examples, real people, real outcomes. Every week you learn what actually worked and what didn't and apply it to your own journey immediately.",
        badgeSide: "left",
    },
    {
        title: "Your Teaching Dashboard:",
        description: "Every teaching from your first three months lives permanently on your personal dashboard. Your foundation doesn't disappear. It compounds.",
        badgeSide: "right",
    },
    {
        title: "Access to Paid Events:",
        description: "Community members get access to Ourtalento events workshops, bootcamps, and experiences designed to accelerate what you're building.",
        badgeSide: "left",
    },
    {
        title: "The Community:",
        description: "A room full of serious, growth-minded young people who are building alongside you. Your environment determines your pace. This community raises it.",
        badgeSide: "right",
    },
];

function FrameworkCard({ title, description, badgeSide, index }: FrameworkStep & { index: number }) {


    const copy = (
        <p className="text-xs font-medium leading-snug text-neutral sm:text-lg lg:text-xl">
            <span className="font-bold text-primary">{title}</span>
            <span className="mt-2 block text-[0.7rem] sm:text-base">
                {description}
            </span>
        </p>
    );

    return (
        <motion.article
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
            className="flex min-h-[8.5rem] flex-col items-start gap-3 rounded-[1.25rem] border-2 border-[#666] px-3 py-4 md:py-8 sm:min-h-[7.5rem] sm:gap-4 sm:rounded-5xl sm:px-7 md:flex-row md:items-center md:gap-5 md:rounded-[3rem] lg:px-8"
        >
            {badgeSide === "left" ? (
                <>
                    {copy}
                </>
            ) : (
                <>
                    {copy}

                </>
            )}
        </motion.article>
    );
}

export default function InsideOurtalento() {
    return (
        <section className="bg-white-soft">
            <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-10">
                <div className="text-center">
                    <motion.p
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-80px" }}
                        transition={{ duration: 0.35 }}
                        className="text-xs font-medium leading-none text-neutral sm:text-sm"
                    >
                        What's Inside Ourtalento
                    </motion.p>

                    <motion.h2
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-80px" }}
                        transition={{ duration: 0.35, delay: 0.05 }}
                        className="text-[24px] font-extrabold leading-tight text-primary sm:text-5xl md:text-[2.4rem]"
                    >
                        Every Week, Something Moves.
                    </motion.h2>
                </div>

                <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:mt-10 sm:gap-5 lg:max-w-6xl lg:grid-cols-2 lg:gap-6">
                    {STEPS.map((item, index) => (
                        <FrameworkCard key={item.description} {...item} index={index} />
                    ))}
                </div>
            </div>
        </section>
    );
}
