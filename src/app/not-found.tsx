import Link from "next/link";

export default function NotFound() {
  return (
    <main className="brand-grain relative grid min-h-screen place-items-center overflow-hidden bg-ink-950 px-6 text-center text-bone">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div aria-hidden className="absolute -top-40 left-1/2 h-[30rem] w-[44rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <div className="relative">
        <p className="font-serif-accent text-[9rem] italic leading-none text-gold-gradient">404</p>
        <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">This page isn&apos;t here.</h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-ash">
          It may have moved. Your greatness, however, is right where you left it.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex h-12 items-center rounded-full bg-gold px-6 font-medium text-on-gold hover:bg-gold-bright">
            Go home
          </Link>
          <Link href="/dashboard" className="inline-flex h-12 items-center rounded-full px-6 text-bone ring-1 ring-white/15 hover:ring-gold/60">
            My dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
