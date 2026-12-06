import { Plus } from "lucide-react";
import { Accent, Container, SectionHeader } from "./primitives";

export type FaqItem = { q: string; a: string };

export const HOME_FAQ: FaqItem[] = [
  {
    q: "Where should I start?",
    a: "Wherever you are. Most people start with the Brand Audit: two 60-minute sessions that give you clear direction on your next 3 steps. The ₦25,000 is credited in full if you sign up for Brand Build within 14 days of your first session.",
  },
  {
    q: "Who is Brand Build Coaching for?",
    a: "Professionals, emerging talent and founders who are ready to be known for something clear. Founders spend weeks 5 and 6 on offer design and monetisation.",
  },
  {
    q: "Can I pay for Brand Build Coaching in instalments?",
    a: "Yes. Pay ₦180,000 in full, or two instalments of ₦95,000. The second instalment is due before week 4. You can also pay manually by bank transfer through WhatsApp.",
  },
  {
    q: "What is the Growth Circle?",
    a: "Our monthly community for group coaching, accountability, training and opportunities. Join on the web today for ₦5,000 a month; it's coming to the Ourtalento app soon. Brand Build clients get it free during their six weeks and for 3 months after.",
  },
  {
    q: "How are sessions held?",
    a: "Online, one-on-one with Precious. After you pay, your booking link arrives by email so you can pick a time from the live calendar. It's in your dashboard too.",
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
