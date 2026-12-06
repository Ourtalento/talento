const WORDS = ["Seen", "Chosen", "Paid", "Identity", "Visibility", "Value", "Accountability", "Growth", "Undeniable"];

export default function Marquee() {
  const items = [...WORDS, ...WORDS];
  return (
    <div className="relative overflow-hidden border-y border-white/10 bg-ink-900 py-6">
      <div className="flex w-max animate-marquee items-center gap-10 pr-10">
        {items.map((word, index) => (
          <span key={`${word}-${index}`} className="flex items-center gap-10" aria-hidden={index >= WORDS.length}>
            <span
              className={`font-display text-4xl sm:text-5xl ${
                index % 2 === 0 ? "text-bone" : "font-serif-accent italic text-gold"
              }`}
            >
              {word}
            </span>
            <span className="size-2 rounded-full bg-white/20" />
          </span>
        ))}
      </div>
    </div>
  );
}
