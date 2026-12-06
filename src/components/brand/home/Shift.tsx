import { Accent, Container, SectionHeader } from "../primitives";
import { Reveal } from "../motion";

const ROWS = [
  ["You're talented, and the right people haven't met you yet.", "You're known for one clear thing, by the people who decide."],
  ["You post when inspiration shows up.", "You show up consistently, regardless of your feelings."],
  ["Opportunities find you by chance.", "Opportunities find you by design."],
  ["You wonder what you're worth.", "You know your value, and you're paid for it."],
];

export default function Shift() {
  return (
    <section className="py-16 sm:py-36">
      <Container>
        <SectionHeader
          eyebrow="The shift"
          title={
            <>
              Talent is the start.
              <br />A brand makes <Accent>greatness</Accent> inevitable.
            </>
          }
          intro="Greatness isn't luck and it isn't hype. It's a system. Put the right pieces in place and staying small stops being an option."
        />

        <div className="mt-10 sm:mt-16 overflow-hidden rounded-[2rem] ring-1 ring-white/10">
          <div className="grid grid-cols-2 bg-ink-900 text-xs uppercase tracking-[0.2em]">
            <p className="p-5 text-smoke sm:px-8">Before</p>
            <p className="border-l border-white/10 p-5 text-gold sm:px-8">With Ourtalento</p>
          </div>
          {ROWS.map(([before, after], index) => (
            <Reveal key={before} delay={index * 0.06}>
              <div className="grid grid-cols-2 border-t border-white/10">
                <p className="p-5 text-sm text-smoke sm:p-8 sm:text-lg">{before}</p>
                <p className="border-l border-white/10 bg-gold/[0.03] p-5 text-sm text-bone sm:p-8 sm:text-lg">
                  {after}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
