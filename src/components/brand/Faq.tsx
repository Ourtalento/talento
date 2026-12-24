import { Plus } from "lucide-react";
import { Accent, Container, SectionHeader } from "./primitives";

export type FaqItem = { q: string; a: string };

export const HOME_FAQ: FaqItem[] = [
  {
    q: "Where should I start?",
    a: "Start with the free Brand Doctor. It's a short assessment that helps you understand where your brand stands, identify areas that need attention and get recommendations on what to do next. Depending on your results and goals, you may be better suited to Brand Sprint, Brand Build or Growth Circle.",
  },
  {
    q: "What is the difference between Brand Sprint and Brand Build?",
    a: "Brand Sprint is a four-week group programme for up to 20 participants. You'll work through our brand development framework, receive guidance and stay accountable alongside other founders and creatives. Brand Build is a six-week, one-on-one experience for people who want more personalised attention, dedicated strategy and hands-on support with developing their brands.",
  },
  {
    q: "Who is Brand Build for?",
    a: "Brand Build is for startup founders, small business owners, product sellers and creatives who are ready for personalised, one-on-one support to develop and position their brands. It's particularly suited to people who want dedicated guidance, strategic direction and hands-on support with implementing their brand.",
  },
  {
    q: "Can I pay for Brand Build in installments?",
    a: "Yes. You can pay ₦173,000 in full or split your payment into two installments of ₦90,000, totalling ₦180,000. Brand Build runs for six weeks and includes personalised brand development, strategy, implementation support and three months of Growth Circle access. Finished a Brand Sprint? You get ₦20,000 off.",
  },
  {
    q: "What is the Growth Circle?",
    a: "A community for creatives, founders and business owners who want continued guidance, accountability, useful connections and opportunities to grow their brands. Membership is ₦4,800 per month, in the Ourtalento app and on the web. Every Brand Build client gets three months free.",
  },
  {
    q: "Do you work with universities and organisations?",
    a: "Yes. We run Talent to Value workshops for universities, student unions, NGOs and companies. Send an enquiry and we'll put together a proposal.",
  },
];

export default function Faq({ items = HOME_FAQ }: { items?: FaqItem[] }) {
  return (
    <section className="py-16 sm:py-36">
      <Container className="grid gap-10 lg:gap-14 lg:grid-cols-[1fr_1.4fr]">
        <SectionHeader
          eyebrow="Questions"
          title={
            <>
              Good <Accent>questions.</Accent>
            </>
          }
          intro="Can't find what you need? Write to us from the contact page."
        />
        <div className="divide-y divide-white/10 border-y border-white/10">
          {items.map((item) => (
            <details key={item.q} className="group py-2 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg text-bone">
                {item.q}
                <span className="grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-white/15 transition-transform duration-300 group-open:rotate-45 group-open:bg-gold group-open:text-on-gold group-open:ring-gold">
                  <Plus className="size-4" />
                </span>
              </summary>
              <p className="max-w-2xl pb-6 leading-relaxed text-ash">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
