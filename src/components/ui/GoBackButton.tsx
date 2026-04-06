"use client";

import { useRouter } from "next/navigation";

type GoBackButtonProps = {
  fallbackHref?: string;
  label?: string;
  className?: string;
};

export default function GoBackButton({
  fallbackHref = "/",
  label = "Go Back",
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
        "inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary transition hover:opacity-75",
        className,
      ].join(" ")}
    >
      <img
        src="/images/go back.png"
        alt=""
        aria-hidden="true"
        className="h-5 w-5 object-cover"
      />
      <span>{label}</span>
    </button>
  );
}
