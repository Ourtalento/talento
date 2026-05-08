import ContactSection from "../components/About/ContactSection";

const supportAreas = [
  {
    title: "Student Support",
    description:
      "Ask questions about programs, enrollment, payments, and how the Talento journey works.",
  },
  {
    title: "Partnerships",
    description:
      "Reach out if you want to collaborate, sponsor a program, or support the Talento mission.",
  },
  {
    title: "General Enquiries",
    description:
      "Share feedback, ideas, or any request that would help us serve students better.",
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 pb-14 pt-6">
      <section className="rounded-[2rem] border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <span className="inline-flex rounded-full bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white">
          Contact Us
        </span>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <h1 className="text-4xl leading-tight text-primary sm:text-5xl">
              Start a conversation with the Talento team.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
              Whether you need help choosing a program, following up on your
              application, or sharing feedback, use the form below and we will
              respond as quickly as possible.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            {supportAreas.map((area) => (
              <article
                key={area.title}
                className="rounded-[1.25rem] border border-primary/15 bg-[#FFF7F0] p-5"
              >
                <h2 className="text-xl text-primary">{area.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[rgba(37,37,37,0.68)]">
                  {area.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <ContactSection />
    </div>
  );
}
