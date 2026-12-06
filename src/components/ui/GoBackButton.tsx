"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

type GoBackButtonProps = {
  fallbackHref?: string;
  label?: string;
  className?: string;
};

export default function GoBackButton({
  fallbackHref = "/",
  label = "Go back",
  className = "",
}: GoBackButtonProps) {
  const router = useRouter();

  function handleClick() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }

    router.push(fallbackHref);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={[
        "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-bone ring-1 ring-white/15 transition hover:ring-gold/60",
        className,
      ].join(" ")}
    >
      <ArrowLeft aria-hidden className="size-4" />
      <span>{label}</span>
    </button>
  );
}
