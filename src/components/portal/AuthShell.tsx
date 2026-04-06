import GoBackButton from "../ui/GoBackButton";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  showBackButton?: boolean;
  backFallbackHref?: string;
};

export default function AuthShell({
  eyebrow,
  title,
  description,
  children,
  showBackButton = false,
  backFallbackHref = "/",
}: AuthShellProps) {
  return (
    <section className="relative isolate min-h-screen overflow-hidden bg-white-soft">
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-70"
        style={{
          backgroundImage: "url(/homebg.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl items-center px-4 py-12">
        <div className="grid w-full gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div className="max-w-xl">
            {showBackButton ? (
              <GoBackButton
                fallbackHref={backFallbackHref}
                className="mb-5 border border-primary/15 bg-white-soft"
              />
            ) : null}

            <span className="inline-flex bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white">
              {eyebrow}
            </span>

            <h1 className="mt-6 text-4xl leading-tight text-primary sm:text-5xl">
              {title}
            </h1>

            <p className="mt-6 text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
              {description}
            </p>
          </div>

          <div className="border-2 border-primary bg-[#F4F0ED] p-6 shadow-[10px_10px_0_0_rgba(37,37,37,0.16)] sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
