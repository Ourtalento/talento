import Link from "next/link";
import { Check } from "lucide-react";
import GoBackButton from "../ui/GoBackButton";
import BrandLogo from "../brand/BrandLogo";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  showBackButton?: boolean;
  backFallbackHref?: string;
};

const PROMISES = ["Identity", "Visibility", "Value", "Accountability"];

/** Dark split-screen layout for sign in, sign up, verification and password reset. */
export default function AuthShell({
  eyebrow,
  title,
  description,
  children,
  showBackButton = false,
  backFallbackHref = "/",
}: AuthShellProps) {
  return (
    <section className="brand-grain relative isolate min-h-screen overflow-hidden bg-ink-950 text-bone">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div
        aria-hidden
        className="absolute -top-40 left-1/4 h-[36rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col px-5 py-8 sm:px-8">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Ourtalento home">
            <BrandLogo className="h-8" />
          </Link>
          {showBackButton ? <GoBackButton fallbackHref={backFallbackHref} /> : null}
        </div>

        <div className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1fr_1fr] lg:gap-16">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-gold">
              <span aria-hidden className="h-px w-6 bg-gold/60" />
              {eyebrow}
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl lg:text-6xl">
              {title}
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-ash">{description}</p>

            <ul className="mt-10 hidden flex-wrap gap-3 lg:flex">
              {PROMISES.map((item) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-sm text-bone/85 ring-1 ring-white/10"
                >
                  <Check className="size-3.5 text-gold" strokeWidth={3} />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[2rem] bg-gradient-to-b from-white/15 to-white/[0.02] p-px">
            <div className="rounded-[2rem] bg-ink-900/90 p-6 backdrop-blur-xl sm:p-10">{children}</div>
          </div>
        </div>

        <p className="text-xs text-smoke">Impossible not to be great.</p>
      </div>
    </section>
  );
}
