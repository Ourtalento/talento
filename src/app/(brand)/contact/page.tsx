import type { Metadata } from "next";
import { Mail, MessageCircle, Building2 } from "lucide-react";
import LeadForm from "../../../components/brand/LeadForm";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with Ourtalento about consulting, workshops, partnerships or support.",
};

const CHANNELS = [
  { icon: Mail, label: "General enquiries", value: "contact@ourtalento.com", href: "mailto:contact@ourtalento.com" },
  { icon: MessageCircle, label: "Support", value: "support@ourtalento.com", href: "mailto:support@ourtalento.com" },
  { icon: Building2, label: "Workshops for institutions", value: "Request a proposal", href: "/workshops#enquire" },
];

export default function ContactPage() {
  return (
    <section className="relative overflow-hidden pb-14 pt-32 sm:pb-24 sm:pt-48">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div aria-hidden className="absolute -top-48 left-1/3 h-[36rem] w-[50rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative grid gap-14 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <Eyebrow>Contact</Eyebrow>
          <h1 className="mt-6 text-5xl font-semibold leading-[0.95] text-bone sm:text-6xl">
            Let&apos;s <Accent>talk.</Accent>
          </h1>
          <p className="mt-6 max-w-md text-lg text-ash">
            Questions about the Brand Audit or Brand Build Coaching, partnerships, or anything else.
            We reply within two working days.
          </p>
          <ul className="mt-12 space-y-3">
            {CHANNELS.map((channel) => (
              <li key={channel.label}>
                <a
                  href={channel.href}
                  className="flex items-center gap-4 rounded-2xl bg-ink-900 p-5 ring-1 ring-white/10 transition hover:ring-gold/40"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/20">
                    <channel.icon className="size-5" />
                  </span>
                  <span>
                    <span className="block text-sm text-ash">{channel.label}</span>
                    <span className="block text-bone">{channel.value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <LeadForm
          subject="Website contact"
          submitLabel="Send message"
          successTitle="Message sent."
          successBody="Thanks for reaching out. We'll reply within two working days."
          fields={[
            { name: "fullName", label: "Full name", required: true, placeholder: "Ada Obi" },
            { name: "email", label: "Email", type: "email", required: true, placeholder: "ada@example.com" },
            {
              name: "topic",
              label: "What's this about?",
              type: "select",
              wide: true,
              options: ["Brand Audit", "Brand Build Coaching", "Growth Circle", "Workshops and partnerships", "Support", "Something else"],
            },
            { name: "message", label: "Message", type: "textarea", required: true, placeholder: "Tell us a little about what you need." },
          ]}
        />
      </Container>
    </section>
  );
}
