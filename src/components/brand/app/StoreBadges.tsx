import type { ReactNode } from "react";
import { APP_LINKS } from "../../../lib/site";

function AppleMark() {
  return (
    <svg viewBox="0 0 17 20" aria-hidden className="h-6 w-auto" fill="currentColor">
      <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1ZM11.6 3.1c.7-.9 1.2-2 1.1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1.1 3 1.1.1 2.2-.5 2.9-1.4Z" />
    </svg>
  );
}

function PlayMark() {
  return (
    <svg viewBox="0 0 20 22" aria-hidden className="h-6 w-auto">
      <path d="M.6.4C.3.7.2 1.2.2 1.8v18.4c0 .6.1 1.1.4 1.4l.1.1L11 11.4v-.2L.7.3l-.1.1Z" fill="#00d7fe" />
      <path d="m14.4 14.8-3.4-3.4v-.2l3.4-3.4h.1l4 2.3c1.2.7 1.2 1.7 0 2.4l-4 2.3h-.1Z" fill="#ffce00" />
      <path d="M14.5 14.8 11 11.3.6 21.7c.4.4 1 .4 1.7.1l12.2-7Z" fill="#ff3a44" />
      <path d="M14.5 7.8 2.3.9C1.6.5 1 .5.6.9L11 11.3l3.5-3.5Z" fill="#00f076" />
    </svg>
  );
}

function Badge({ href, mark, small, big }: { href: string | null; mark: ReactNode; small: string; big: string }) {
  const body = (
    <>
      {mark}
      <span className="text-left leading-tight">
        <span className="block text-[11px] text-ash">{href ? small : "Coming soon on"}</span>
        <span className="block text-lg font-semibold text-bone">{big}</span>
      </span>
    </>
  );
  const base = "inline-flex h-14 min-w-[11.5rem] items-center gap-3 rounded-2xl bg-black px-5 ring-1";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={`${base} ring-white/25 transition hover:ring-gold/70`}>
      {body}
    </a>
  ) : (
    <span aria-label={`${big}: coming soon`} className={`${base} cursor-default ring-white/10 opacity-80`}>
      {body}
    </span>
  );
}

/** App Store and Google Play badges. A store without a link in APP_LINKS shows as "Coming soon". */
export default function StoreBadges({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <Badge href={APP_LINKS.appStore} mark={<AppleMark />} small="Download on the" big="App Store" />
      <Badge href={APP_LINKS.playStore} mark={<PlayMark />} small="Get it on" big="Google Play" />
    </div>
  );
}
