"use client";

// src/components/FaqSection.tsx
import * as React from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

type FaqItem = {
  q: string;
  a?: React.ReactNode;
};

type PlanPrice = {
  formatted: string;
  renewalFormatted: string | null;
};

const CardAccordion = styled(Accordion)(() => ({
  borderRadius: 0,
  border: "1px solid rgba(0,0,0,0.15)",
  boxShadow: "none",
  backgroundColor: "var(--color-white-soft)",
  overflow: "hidden",
  "&:before": { display: "none" },
}));

function IconBox({ expanded }: { expanded: boolean }) {
  return (
    <Box
      sx={{
        width: 40,
        height: 40,
        display: "grid",
        placeItems: "center",
        color: "var(--color-primary)",
        fontSize: 26,
        lineHeight: 1,
        userSelect: "none",
      }}
    >
      {expanded ? (
        <span style={{ color: "var(--color-block-green)" }}>-</span>
      ) : (
        <span>+</span>
      )}
    </Box>
  );
}

function FaqCard({
  item,
  expanded,
  onToggle,
}: {
  item: FaqItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <CardAccordion expanded={expanded} onChange={onToggle} disableGutters>
      <AccordionSummary
        sx={{
          px: 2.5,
          py: 1.5,
          "& .MuiAccordionSummary-content": {
            margin: 0,
            alignItems: "center",
            gap: 2,
          },
        }}
      >
        <IconBox expanded={expanded} />

        <Typography
          sx={{
            fontWeight: 700,
            color: "var(--color-primary)",
            fontSize: { xs: "1rem", sm: "1.05rem" },
          }}
        >
          {item.q}
        </Typography>
      </AccordionSummary>

      {item.a && (
        <AccordionDetails sx={{ px: 7.5, pb: 2.5, pt: 0 }}>
          <Typography
            component="div"
            sx={{
              color: "rgba(37,37,37,0.6)",
              fontSize: "0.95rem",
              lineHeight: 1.7,
              maxWidth: 520,
            }}
          >
            {item.a}
          </Typography>
        </AccordionDetails>
      )}
    </CardAccordion>
  );
}

export default function FaqSection({
  items,
  eyebrow = "Frequently Asked Questions",
  subtitle = "Everything you need to know before joining",
}: {
  items?: FaqItem[];
  eyebrow?: string;
  subtitle?: string;
}) {
  const [openKey, setOpenKey] = React.useState<string>("");
  const [prices, setPrices] = React.useState<Record<string, PlanPrice>>({});

  React.useEffect(() => {
    if (items) return;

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
      .catch(() => {});
  }, [items]);

  const monthlyPrice = prices.monthly?.formatted ?? "$20";
  const threeMonthPrice = prices.three_months?.formatted ?? "$45";
  const renewalPrice = prices.monthly?.renewalFormatted ?? "$10";

  const defaultFaqs: FaqItem[] = [
    {
      q: "What exactly is Ourtalento?",
      a: "Ourtalento is a community membership for young people aged 18-30 who want to build direction, develop a skill, and create income - with structure and accountability. It is not a course, a motivational group, or a chat community. It is an active, weekly, accountable environment that produces real results.",
    },
    {
      q: "How does the pricing work?",
      a: `Your first three months are available at ${threeMonthPrice} as a one-time payment, or ${monthlyPrice}/month for three months. This covers the intensive foundation phase where teaching is heavier and more structured. After month three, membership costs ${renewalPrice}/month and you keep access to everything - calls, accountability, case studies, events, and your full teaching dashboard.`,
    },
    {
      q: "What do I get every week as a member?",
      a: "Every week you get access to live consultation calls with Precious Evans, case study practical teachings, accountability check-ins and follow-up, and access to paid community events. Your teaching dashboard is always available and all content from your first three months is saved permanently.",
    },
    {
      q: "What happens after the first three months?",
      a: `The intensive teaching phase ends, but you keep everything. Weekly calls, accountability, case studies, events, and your dashboard all continue at ${renewalPrice}/month. The difference is the pace of new foundational teaching slows - because by then you have what you need to build.`,
    },
    {
      q: "I'm still in school. Is this right for me?",
      a: "Yes - and honestly, being in school is the best time to start. The members who move fastest after graduation are the ones who started building during it. Ourtalento is designed to fit alongside your academics, not compete with them.",
    },
    {
      q: "I already have a job. Will this still be relevant?",
      a: "Absolutely. Many of our members are young professionals who want to build a personal brand, develop a skill that earns beyond their salary, or start working toward financial independence. Ourtalento fits around your career - not instead of it.",
    },
    {
      q: "Can I cancel anytime?",
      a: `Yes. After your first three months, your ${renewalPrice}/month membership is flexible. You can pause or cancel at any time. We'd rather have members who are here because they want to be than members who feel locked in.`,
    },
    {
      q: "What makes Ourtalento different from other communities?",
      a: "Most communities give you access to content. Ourtalento gives you accountability, consistency, and a community that holds you to a standard. The difference between someone who transforms and someone who just consumes content is almost always the accountability layer. That's what we're built around.",
    },
  ];

  const faqs = items ?? defaultFaqs;
  const leftFaqs = faqs.filter((_, index) => index % 2 === 0);
  const rightFaqs = faqs.filter((_, index) => index % 2 === 1);

  return (
    <section>
      <div className="mx-auto max-w-6xl lg:max-w-[75%] px-4 py-8 sm:py-10">
        <h2 className="text-center text-[24px] font-extrabold text-primary sm:text-5xl md:text-[2.4rem]">
          {eyebrow}
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-sm font-medium leading-relaxed text-neutral sm:text-base">
          {subtitle}
        </p>

        <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-6">
            {leftFaqs.map((item) => (
              <FaqCard
                key={item.q}
                item={item}
                expanded={openKey === item.q}
                onToggle={() =>
                  setOpenKey((prev) => (prev === item.q ? "" : item.q))
                }
              />
            ))}
          </div>

          <div className="flex flex-col gap-6">
            {rightFaqs.map((item) => (
              <FaqCard
                key={item.q}
                item={item}
                expanded={openKey === item.q}
                onToggle={() =>
                  setOpenKey((prev) => (prev === item.q ? "" : item.q))
                }
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
