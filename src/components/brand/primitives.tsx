import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Magnetic } from "./motion";

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: "gold" | "ghost" | "light" | "dark";
  size?: "md" | "lg";
  className?: string;
  arrow?: boolean;
};

const VARIANTS = {
  gold: "bg-gold text-on-gold hover:bg-gold-bright",
  light: "bg-bone text-ink-950 hover:bg-white",
  dark: "bg-ink-950 text-bone hover:bg-ink-800",
  ghost: "text-bone ring-1 ring-inset ring-white/15 hover:ring-white/40 hover:bg-white/5",
};

const SIZES = {
  md: "h-11 px-5 text-sm",
  lg: "h-14 px-7 text-base",
};

export function ButtonLink({
  href,
  children,
  variant = "gold",
  size = "md",
  className = "",
  arrow = true,
}: ButtonLinkProps) {
  const link = (
    <Link
      href={href}
      className={`group inline-flex flex-1 items-center justify-center gap-2 rounded-full font-medium transition-colors duration-200 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      <span>{children}</span>
      {arrow ? (
        <ArrowUpRight
          aria-hidden
          className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      ) : null}
    </Link>
  );
  // Full-width buttons stay put; the effect is for standalone calls to action.
  return className.includes("w-full") ? link : <Magnetic>{link}</Magnetic>;
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={`inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-gold ${className}`}
    >
      <span aria-hidden className="h-px w-6 bg-gold/60" />
      {children}
    </p>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  intro,
  align = "left",
}: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: "left" | "center";
}) {
  const centered = align === "center";
  return (
    <div className={centered ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      {eyebrow ? <Eyebrow className={centered ? "justify-center" : ""}>{eyebrow}</Eyebrow> : null}
      <h2 className="mt-5 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl lg:text-6xl">
        {title}
      </h2>
      {intro ? (
        <p className={`mt-6 text-lg leading-relaxed text-ash ${centered ? "mx-auto max-w-2xl" : "max-w-2xl"}`}>
          {intro}
        </p>
      ) : null}
    </div>
  );
}

/** Serif italic accent word inside display headings. */
export function Accent({ children, gold = true }: { children: ReactNode; gold?: boolean }) {
  return (
    <span
      className={`font-serif-accent font-normal italic tracking-normal ${gold ? "text-gold-gradient pr-1" : ""}`}
    >
      {children}
    </span>
  );
}

export const brandInputClass =
  "w-full rounded-2xl bg-ink-950 px-4 py-3.5 text-bone placeholder:text-smoke ring-1 ring-white/10 outline-none transition focus:ring-gold/70";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 ${className}`}>{children}</div>;
}
