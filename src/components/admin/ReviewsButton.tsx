"use client";

import { useState } from "react";
import { ItemActivityDialog } from "./ItemActivityDialog";

/** "See reviews" for a store product: opens everyone's reviews, with hide and show. */
export function ReviewsButton({ slug, title, label }: { slug: string; title: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="text-sm text-gold hover:underline" onClick={() => setOpen(true)}>
        {label}
      </button>
      <ItemActivityDialog kind="products" item={open ? { slug, title } : null} onClose={() => setOpen(false)} />
    </>
  );
}
