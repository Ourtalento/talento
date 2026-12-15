import { Plus } from "lucide-react";
import { Accent, Container, SectionHeader } from "./primitives";

export type FaqItem = { q: string; a: string };

export const HOME_FAQ: FaqItem[] = [
  {
    q: "Where should I start?",
    a: "Wherever you are. Most people start with the Brand Audit: a focused 90-minute session that shows where your brand stands, what needs to change and how to change it. The audit fee is credited in full if you sign up for Brand Build within 14 days of your audit session.",
  },
  {
    q: "Who is Brand Build for?",
    a: "Entrepreneurs, founders, professionals, creatives and individuals who want to establish a strong personal brand and create more opportunities through their expertise.",
  },
  {
    q: "Can I pay for Brand Build monthly?",
    a: "Yes. Pay ₦463,000 in full, or ₦155,000 a month for the three months. If you're in a country that uses the US dollar, it's $355, or $120 a month. In naira you can also pay manually by bank transfer through WhatsApp.",
  },
  {
    q: "What is the Growth Circle?",
    a: "A community for people committed to developing themselves, building their personal brands and creating opportunities: monthly practical training, group consultations, accountability and networking. ₦4,800 a month on the web today, and coming to the Ourtalento app soon. Brand Build includes 3 months of Growth Circle at no extra cost.",
  },
  {
    q: "How are sessions held?",
    a: "Online. After you pay, your booking link arrives by email so you can pick a time from the live calendar. It's in your dashboard too.",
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
