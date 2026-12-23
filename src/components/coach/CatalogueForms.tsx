"use client";

import { useState, type ReactNode } from "react";
import { Ban, Check, PackageCheck, ScanLine, Truck, Undo2, Upload } from "lucide-react";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, Spinner, ghostButton, goldButton, send, useAction } from "./form-kit";
import { ImageUploadField, MultiImageUploadField } from "./ImageUploadField";

/** Forms for the catalogue: events, check-in, Library items, merch, promo codes and orders. */

const label = "block space-y-1.5 text-sm text-ash";
const hint = "text-xs text-smoke";

/** Reads a form into JSON: checkboxes become true/false. */
function formJson(form: HTMLFormElement) {
  const data = new FormData(form);
  const out: Record<string, unknown> = {};
  for (const [key, value] of data.entries()) if (typeof value === "string") out[key] = value;
  form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((box) => {
    out[box.name] = box.checked;
  });
  return out;
}

function SaveForm({
  url,
  method,
  resetOnSave,
  submitLabel,
  children,
}: {
  url: string;
  method: "POST" | "PUT";
  resetOnSave?: boolean;
  submitLabel: string;
  children: ReactNode;
}) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const [key, setKey] = useState(0);
  return (
    <form
      key={key}
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaved(false);
        const result = await run("save", () => send(url, method, formJson(event.currentTarget)));
        if (result) {
          setSaved(true);
          if (resetOnSave) setKey((k) => k + 1);
        }
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy !== null} className={goldButton}>
          <Spinner on={busy === "save"} /> {submitLabel}
        </button>
        {saved && <span className="text-sm text-gold">Saved.</span>}
      </div>
      <ErrorText error={error} />
    </form>
  );
}

function Toggle({ name, defaultChecked, children }: { name: string; defaultChecked?: boolean; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm text-bone">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-gold" />
      {children}
    </label>
  );
}

// ---------------------------------------------------------------- events

export type EventFormValues = {
  slug: string;
  title: string;
  description: string;
  coverUrl: string;
  mode: string;
  venue: string;
  joinUrl: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  priceNgn: number;
  pricePoints: number;
  registrationOpen: boolean;
  published: boolean;
};

export function EventForm({ event }: { event?: EventFormValues }) {
  return (
    <SaveForm
      url={event ? `/api/coach/catalogue/events/${event.slug}` : "/api/coach/catalogue/events"}
      method={event ? "PUT" : "POST"}
      resetOnSave={!event}
      submitLabel={event ? "Save event" : "Create event"}
    >
      <label className={label}>
        Title
        <input name="title" required defaultValue={event?.title} className={brandInputClass} />
      </label>
      <label className={label}>
        About
        <textarea name="description" rows={3} defaultValue={event?.description} className={brandInputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Starts (Lagos time)
          <input name="startsAt" type="datetime-local" required defaultValue={event?.startsAt} className={brandInputClass} />
        </label>
        <label className={label}>
          Ends (Lagos time)
          <input name="endsAt" type="datetime-local" required defaultValue={event?.endsAt} className={brandInputClass} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label className={label}>
          Where
          <select name="mode" defaultValue={event?.mode ?? "in_person"} className={brandInputClass}>
            <option value="in_person">In person</option>
            <option value="online">Online</option>
          </select>
        </label>
        <label className={label}>
          Venue (in person)
          <input name="venue" defaultValue={event?.venue} placeholder="The Zone, Gbagada" className={brandInputClass} />
        </label>
      </div>
      <label className={label}>
        Join link (online; shown to ticket holders 30 minutes before)
        <input name="joinUrl" defaultValue={event?.joinUrl} placeholder="https://meet.google.com/…" className={brandInputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={label}>
          Price (₦, 0 = free)
          <input name="priceNgn" inputMode="numeric" defaultValue={event?.priceNgn ?? 0} className={brandInputClass} />
        </label>
        <label className={label}>
          Points price
          <input name="pricePoints" inputMode="numeric" defaultValue={event?.pricePoints ?? 0} className={brandInputClass} />
        </label>
        <label className={label}>
          Capacity (0 = no limit)
          <input name="capacity" inputMode="numeric" defaultValue={event?.capacity ?? 0} className={brandInputClass} />
        </label>
      </div>
      <ImageUploadField name="coverUrl" label="Cover image" sizeHint="1600 × 900 px (16:9 landscape)" defaultValue={event?.coverUrl} folder="events" aspect="aspect-video" />
      <div className="flex flex-wrap gap-5">
        <Toggle name="registrationOpen" defaultChecked={event?.registrationOpen ?? true}>
          Registration open
        </Toggle>
        <Toggle name="published" defaultChecked={event?.published ?? false}>
          Listed in the app
        </Toggle>
      </div>
    </SaveForm>
  );
}

export function CancelEventButton({ slug, title }: { slug: string; title: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={busy !== null}
        className={ghostButton}
        onClick={() => {
          if (window.confirm(`Cancel ${title}? Everyone with a ticket gets a push. Refund paid tickets from Orders.`)) {
            void run("cancel", () => send(`/api/coach/catalogue/events/${slug}/cancel`, "POST"));
          }
        }}
      >
        <Spinner on={busy === "cancel"} /> <Ban className="size-4" /> Cancel event
      </button>
      <ErrorText error={error} />
    </span>
  );
}

export function CheckInForm() {
  const { busy, error, run } = useAction();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<{ name: string; event: string; already: boolean } | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setResult(null);
        const data = await run("checkin", () => send("/api/coach/catalogue/checkin", "POST", { code }));
        if (data) {
          setResult(data);
          setCode("");
        }
      }}
    >
      <div className="flex flex-wrap gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
          placeholder="Ticket code, e.g. OT-3F9A21C0D4 (or scan into this box)"
          className={`${brandInputClass} min-w-0 flex-1`}
          aria-label="Ticket code"
        />
        <button type="submit" disabled={busy !== null || !code.trim()} className={goldButton}>
          <Spinner on={busy === "checkin"} /> <ScanLine className="size-4" /> Check in
        </button>
      </div>
      {result && (
        <p role="status" className={result.already ? "text-sm text-amber-300" : "text-sm text-gold"}>
          {result.already ? "Already checked in: " : "Checked in: "}
          {result.name} · {result.event}
        </p>
      )}
      <ErrorText error={error} />
    </form>
  );
}

// ---------------------------------------------------------------- library

export type LibraryFormValues = {
  slug: string;
  type: string;
  title: string;
  author: string;
  description: string;
  coverUrl: string;
  tags: string;
  pages: number;
  minutes: number;
  whatYouGet: string;
  lessons: string;
  access: string;
  priceNgn: number;
  pricePoints: number;
  published: boolean;
  fileName: string;
  fileUrl: string;
  hasUpload: boolean;
};

export function LibraryForm({ item }: { item?: LibraryFormValues }) {
  const [upload, setUpload] = useState<{ publicId: string; resourceType: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const ticket = (await send("/api/coach/catalogue/library/upload", "POST")) as { uploadUrl: string; fields: Record<string, string | number> };
      const form = new FormData();
      for (const [k, v] of Object.entries(ticket.fields)) form.append(k, String(v));
      form.append("file", file);
      const response = await fetch(ticket.uploadUrl, { method: "POST", body: form });
      const body = (await response.json().catch(() => null)) as { public_id?: string; resource_type?: string; error?: { message?: string } } | null;
      if (!response.ok || !body?.public_id) throw new Error(body?.error?.message ?? "Upload failed.");
      setUpload({ publicId: body.public_id, resourceType: body.resource_type ?? "raw", name: file.name });
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <SaveForm
      url={item ? `/api/coach/catalogue/library/${item.slug}` : "/api/coach/catalogue/library"}
      method={item ? "PUT" : "POST"}
      resetOnSave={!item}
      submitLabel={item ? "Save item" : "Add to Library"}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <label className={label}>
          Title
          <input name="title" required defaultValue={item?.title} className={brandInputClass} />
        </label>
        <label className={label}>
          Kind
          <select name="type" defaultValue={item?.type ?? "ebook"} className={brandInputClass}>
            <option value="ebook">Ebook / PDF</option>
            <option value="audiobook">Audiobook</option>
            <option value="template">Template</option>
            <option value="video">Video</option>
            <option value="course">Course</option>
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={label}>
          Author
          <input name="author" defaultValue={item?.author} className={brandInputClass} />
        </label>
        <label className={label}>
          Pages
          <input name="pages" inputMode="numeric" defaultValue={item?.pages ?? 0} className={brandInputClass} />
        </label>
        <label className={label}>
          Minutes
          <input name="minutes" inputMode="numeric" defaultValue={item?.minutes ?? 0} className={brandInputClass} />
        </label>
      </div>
      <label className={label}>
        About
        <textarea name="description" rows={3} defaultValue={item?.description} className={brandInputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={label}>
          Who gets it
          <select name="access" defaultValue={item?.access ?? "members"} className={brandInputClass}>
            <option value="free">Free for everyone</option>
            <option value="members">Growth Circle members</option>
            <option value="paid">Paid</option>
          </select>
        </label>
        <label className={label}>
          Price (₦, paid items)
          <input name="priceNgn" inputMode="numeric" defaultValue={item?.priceNgn ?? 0} className={brandInputClass} />
        </label>
        <label className={label}>
          Points price
          <input name="pricePoints" inputMode="numeric" defaultValue={item?.pricePoints ?? 0} className={brandInputClass} />
        </label>
      </div>

      <div className="space-y-2 rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
        <p className="text-sm text-bone">File</p>
        <p className={hint}>
          Upload it (kept private, opened through links that expire) or paste a link to where it is hosted, such as Bunny.
          {item?.hasUpload ? ` Current upload: ${item.fileName || "a file"}. Leave both empty to keep it.` : ""}
        </p>
        <label className={`${ghostButton} cursor-pointer`}>
          {uploading ? <Spinner on /> : <Upload className="size-4" />} {upload ? `Uploaded: ${upload.name}` : "Upload a file"}
          <input type="file" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
        <input type="hidden" name="filePublicId" value={upload?.publicId ?? ""} />
        <input type="hidden" name="fileResourceType" value={upload?.resourceType ?? "raw"} />
        <input type="hidden" name="fileName" value={upload?.name ?? item?.fileName ?? ""} />
        <input name="fileUrl" defaultValue={item?.fileUrl} placeholder="…or a link: https://…" className={brandInputClass} aria-label="File link" />
        {uploadError && <p className="text-sm text-red-400">{uploadError}</p>}
      </div>

      <label className={label}>
        Lessons (courses), one per line: Title | minutes | link | summary
        <textarea name="lessons" rows={3} defaultValue={item?.lessons} placeholder="Find your angle | 12 | https://video.bunnycdn.com/… | The one-line pitch" className={brandInputClass} />
      </label>
      <label className={label}>
        What you get, one per line
        <textarea name="whatYouGet" rows={2} defaultValue={item?.whatYouGet} className={brandInputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Tags, comma separated
          <input name="tags" defaultValue={item?.tags} placeholder="career, cv" className={brandInputClass} />
        </label>
        <ImageUploadField
          name="coverUrl"
          label="Cover image or video thumbnail"
          sizeHint="books 900 × 1200 px (3:4); videos 1280 × 720 px (16:9)"
          defaultValue={item?.coverUrl}
        />
      </div>
      <Toggle name="published" defaultChecked={item?.published ?? false}>
        Listed in the app
      </Toggle>
    </SaveForm>
  );
}

export function GiftForm({ slug }: { slug: string }) {
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState("");
  const [done, setDone] = useState("");
  return (
    <form
      className="flex flex-wrap items-start gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setDone("");
        if (await run("gift", () => send(`/api/coach/catalogue/library/${slug}/gift`, "POST", { email }))) {
          setDone(`Given to ${email}.`);
          setEmail("");
        }
      }}
    >
      <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Give to (email)" className={`${brandInputClass} min-w-0 flex-1`} aria-label="Gift to email" />
      <button type="submit" disabled={busy !== null || !email.trim()} className={ghostButton}>
        <Spinner on={busy === "gift"} /> Give
      </button>
      {done && <p className="w-full text-sm text-gold">{done}</p>}
      <ErrorText error={error} />
    </form>
  );
}

// ---------------------------------------------------------------- merch

export type ProductFormValues = {
  slug: string;
  name: string;
  category: string;
  description: string;
  photos: string;
  badge: string;
  variants: string;
  published: boolean;
};

export function ProductForm({ product }: { product?: ProductFormValues }) {
  return (
    <SaveForm
      url={product ? `/api/coach/catalogue/products/${product.slug}` : "/api/coach/catalogue/products"}
      method={product ? "PUT" : "POST"}
      resetOnSave={!product}
      submitLabel={product ? "Save product" : "Add product"}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem_10rem]">
        <label className={label}>
          Name
          <input name="name" required defaultValue={product?.name} className={brandInputClass} />
        </label>
        <label className={label}>
          Category
          <input name="category" defaultValue={product?.category} placeholder="hoodie" className={brandInputClass} />
        </label>
        <label className={label}>
          Badge
          <input name="badge" defaultValue={product?.badge} placeholder="New" className={brandInputClass} />
        </label>
      </div>
      <label className={label}>
        About
        <textarea name="description" rows={2} defaultValue={product?.description} className={brandInputClass} />
      </label>
      <label className={label}>
        Variants, one per line: size | colour | #hex | price ₦ | stock
        <textarea
          name="variants"
          rows={4}
          required
          defaultValue={product?.variants}
          placeholder={"M | Black | #14161A | 25000 | 12\nL | Black | #14161A | 25000 | 8\n | | | 8500 | 40"}
          className={`${brandInputClass} font-mono`}
        />
        <span className={hint}>Leave size and colour empty for one-size items. Editing stock here replaces the count.</span>
      </label>
      <MultiImageUploadField name="photos" label="Photos" sizeHint="1200 × 1200 px (square)" defaultValue={product?.photos} />
      <Toggle name="published" defaultChecked={product?.published ?? false}>
        Listed in the store
      </Toggle>
    </SaveForm>
  );
}

export function PromoForm() {
  return (
    <SaveForm url="/api/coach/catalogue/promos" method="POST" resetOnSave submitLabel="Create code">
      <div className="grid gap-3 sm:grid-cols-4">
        <label className={label}>
          Code
          <input name="code" required placeholder="SHOWUP10" className={`${brandInputClass} uppercase`} />
        </label>
        <label className={label}>
          Kind
          <select name="kind" defaultValue="percent" className={brandInputClass}>
            <option value="percent">Percent off</option>
            <option value="fixed">₦ off</option>
          </select>
        </label>
        <label className={label}>
          Amount
          <input name="value" required inputMode="numeric" placeholder="10" className={brandInputClass} />
        </label>
        <label className={label}>
          Usage limit (0 = none)
          <input name="maxUses" inputMode="numeric" defaultValue={0} className={brandInputClass} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Starts (optional)
          <input name="startsAt" type="datetime-local" className={brandInputClass} />
        </label>
        <label className={label}>
          Ends (optional)
          <input name="endsAt" type="datetime-local" className={brandInputClass} />
        </label>
      </div>
    </SaveForm>
  );
}

export function PromoToggle({ code, active }: { code: string; active: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => run("toggle", () => send(`/api/coach/catalogue/promos/${code}`, "PATCH", { active: !active }))}
        className="text-xs text-gold underline disabled:opacity-60"
      >
        {active ? "Turn off" : "Turn on"}
      </button>
      <ErrorText error={error} />
    </span>
  );
}

const NEXT_STEP: Record<string, { status: string; label: string; Icon: typeof Check } | undefined> = {
  paid: { status: "packed", label: "Mark packed", Icon: PackageCheck },
  packed: { status: "shipped", label: "Mark shipped", Icon: Truck },
  shipped: { status: "delivered", label: "Mark delivered", Icon: Check },
};

export function FulfilmentActions({ orderId, status }: { orderId: string; status: string }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const next = NEXT_STEP[status];
  if (!next) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={next.status === "shipped" ? "Note for the buyer, e.g. rider’s name and number" : "Note for the buyer (optional)"}
          className={brandInputClass}
          aria-label="Note for the buyer"
        />
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => run("step", () => send(`/api/coach/catalogue/orders/${orderId}/fulfil`, "POST", { status: next.status, note }))}
          className={`${goldButton} self-start`}
        >
          <Spinner on={busy === "step"} /> <next.Icon className="size-4" /> {next.label}
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}

export function RefundButton({ orderId, amount }: { orderId: string; amount: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => {
          if (window.confirm(`Refund ${amount} through Paystack? This takes back the ticket, Library item or (if not shipped) the stock. It can’t be undone.`)) {
            void run("refund", () => send(`/api/coach/catalogue/orders/${orderId}/refund`, "POST"));
          }
        }}
        className="inline-flex items-center gap-1.5 text-xs text-red-300 underline disabled:opacity-60"
      >
        <Spinner on={busy === "refund"} /> <Undo2 className="size-3.5" /> Refund
      </button>
      <ErrorText error={error} />
    </span>
  );
}
