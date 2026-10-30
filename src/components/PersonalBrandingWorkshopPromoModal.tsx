"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { ArrowRight, CalendarDays, MapPin, Ticket, X } from "lucide-react";
import { PERSONAL_BRANDING_WORKSHOP } from "../lib/events/personal-branding-workshop";

const STORAGE_KEY = "talento:personal-branding-workshop-promo:last-shown";
const COOLDOWN_MS = 24 * 60 * 60 * 1000;
const EVENT_PATH = "/events/personal-branding-workshop";

type PersonalBrandingWorkshopPromoModalProps = {
  isNigeria: boolean;
};

function shouldShowPromo() {
  // Don't show promo if the workshop has been completed
  if (PERSONAL_BRANDING_WORKSHOP.isCompleted) {
    return false;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return true;

    const lastShown = Number(stored);
    return !Number.isFinite(lastShown) || Date.now() - lastShown >= COOLDOWN_MS;
  } catch {
    // If storage is unavailable, avoid repeatedly showing the modal on refresh.
    return false;
  }
}

function rememberPromoShown() {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {
    // Storage can be disabled by the browser. The modal still remains usable.
  }
}

export default function PersonalBrandingWorkshopPromoModal({
  isNigeria,
}: PersonalBrandingWorkshopPromoModalProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isNigeria || pathname.startsWith(EVENT_PATH) || !shouldShowPromo()) {
      return;
    }

    const timer = window.setTimeout(() => {
      rememberPromoShown();
      setOpen(true);
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [isNigeria, pathname]);

  if (!isNigeria) return null;

  return (
    <Dialog
      open={open}
      onClose={setOpen}
      className="relative z-[150]"
    >
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition duration-300 ease-out data-closed:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center overflow-y-auto p-4 sm:p-6">
        <DialogPanel
          transition
          className="relative w-full max-w-lg overflow-hidden rounded-[28px] border-2 border-primary bg-[#fffaf5] shadow-2xl transition duration-300 ease-out data-closed:translate-y-6 data-closed:scale-95 data-closed:opacity-0"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close workshop promotion"
            className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/20 text-white backdrop-blur transition hover:bg-black/35"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="bg-primary px-6 pb-7 pt-8 text-white sm:px-8">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#d7cec4]">
              Asaba · October 2026
            </p>
            <DialogTitle className="mt-3 max-w-md text-3xl font-extrabold leading-tight sm:text-4xl">
              Turn what you know into a visible brand.
            </DialogTitle>
            <p className="mt-4 max-w-md text-sm leading-7 text-white/75">
              The Personal Branding Workshop is a practical one-day experience
              designed to help you clarify your positioning, improve your online
              presence and leave with a 30-day action plan.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <div className="grid gap-3 text-sm font-semibold text-primary sm:grid-cols-3">
              <div className="flex items-center gap-2 rounded-xl bg-[#f7f1eb] px-3 py-3">
                <CalendarDays className="h-4 w-4 shrink-0" />
                October 2026
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#f7f1eb] px-3 py-3">
                <MapPin className="h-4 w-4 shrink-0" />
                Asaba
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#f7f1eb] px-3 py-3">
                <Ticket className="h-4 w-4 shrink-0" />
                ₦{PERSONAL_BRANDING_WORKSHOP.amount.toLocaleString("en-NG")}
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href={EVENT_PATH}
                onClick={() => setOpen(false)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-black"
              >
                View Workshop & Get Ticket
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center rounded-full border-2 border-primary px-6 py-3.5 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
              >
                Close
              </button>
            </div>

            <p className="mt-4 text-center text-xs leading-5 text-neutral">
              This reminder will not appear again for 24 hours after it is shown.
            </p>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
