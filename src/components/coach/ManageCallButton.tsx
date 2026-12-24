"use client";

import { useCallback, useState } from "react";
import { BookingPanel } from "../admin/BookingPanel";

/** Opens the booking panel for one of a host's own calls: move, cancel, mark done, remind. */
export function ManageCallButton({ id, autoOpen = false }: { id: string; autoOpen?: boolean }) {
  const [open, setOpen] = useState(autoOpen);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center rounded-full px-4 text-sm text-bone ring-1 ring-white/20 hover:ring-white/40">
        Manage
      </button>
      <BookingPanel id={open ? id : null} onClose={close} />
    </>
  );
}
