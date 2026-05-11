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
  a?: string;
};

const FAQS: FaqItem[] = [
  {
    q: "Who is Talento for?",
    a: "Talento is for students and young adults who want clarity about who they are, how they show up, and where they are going — beyond grades, pressure, or societal expectations.",
  },
  {
    q: "Will I get a certificate after completing the program?",
    a: "Yes. Participants who complete the program and meet the basic requirements (attendance and assigned reflections) receive a certificate of completion from Talento.",
  },
  {
    q: "How does the 3-month program work?",
    a: "The program runs in cohorts for 3 months. You’ll have weekly guided sessions, reflection prompts and assignments, and structured community conversations. Everything is designed to help you build identity clarity, values, and intentional decision-making step by step.",
  },
  {
    q: "Do I need prior experience or skills to join?",
    a: "No. Talento isn’t about prior achievements or technical skills. If you’re willing to show up, reflect honestly, and do the work, you’re ready.",
  },
  {
    q: "How is Talento different from other programs or communities?",
    a: "Most spaces focus on hype, productivity, or quick motivation. Talento is built around clarity, structure, and accountability. It’s a guided environment that helps you develop identity, influence with integrity, and purpose-driven direction, not just temporary inspiration.",
  },
  {
    q: "What does ₦750,000 actually get me?",
    a: "It gets you direct, unfiltered access to Precious Evans for a defined number of private sessions. In those sessions you receive a complete personal brand audit, a custom positioning and messaging strategy, a content and platform roadmap, an income and monetisation strategy, and ongoing advisory support. Everything is built specifically around you - not a template, not a framework applied generically. Your context. Your strategy.",
  },
];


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
        <span style={{ color: "var(--color-block-green)" }}>—</span>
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

export default function FaqSection() {
  const [openKey, setOpenKey] = React.useState<string>(FAQS[0].q);

  return (
    <section>
      <div className="mx-auto max-w-6xl lg:max-w-[75%] px-4 py-8 sm:py-10">
        <h2 className="text-center text-[24px] font-extrabold text-primary sm:text-5xl md:text-[2.4rem]">
          Frequently Asked Questions
        </h2>

        <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 md:grid-cols-2">
          {/* LEFT COLUMN: 2 cards (first expanded) */}
          <div className="flex flex-col gap-6">
            {[FAQS[0], FAQS[2]].map((item) => (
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

          {/* RIGHT COLUMN: 3 cards */}
          <div className="flex flex-col gap-6">
            {[FAQS[1], FAQS[3], FAQS[4]].map((item) => (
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
