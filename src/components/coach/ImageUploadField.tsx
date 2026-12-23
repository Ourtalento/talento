"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";

/**
 * Upload a picture instead of pasting a link. Keeps the uploaded URL in a
 * hidden input called `name`, so it saves with the rest of the form.
 */
export function ImageUploadField({
  name,
  label,
  sizeHint,
  defaultValue = "",
  folder = "covers",
  aspect = "aspect-[3/4]",
}: {
  name: string;
  label: string;
  /** e.g. "900 × 1200 px (3:4 portrait)". Shown under the label. */
  sizeHint: string;
  defaultValue?: string;
  folder?: "covers" | "events" | "thumbnails" | "announcements";
  /** Tailwind aspect class for the preview. */
  aspect?: string;
}) {
  const [url, setUrl] = useState(defaultValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setError("");
    if (file.size > 4 * 1024 * 1024) {
      setError("That picture is over 4 MB. Make it smaller and try again.");
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.append("file", file);
    form.append("folder", folder);
    const res = await fetch("/api/coach/uploads/image", { method: "POST", body: form }).catch(() => null);
    setBusy(false);
    const body = res ? await res.json().catch(() => null) : null;
    if (!res?.ok || !body?.data?.url) {
      setError(body?.message ?? "Upload failed. Try again.");
      return;
    }
    setUrl(body.data.url);
  };

  return (
    <div className="space-y-1.5 text-sm text-ash">
      <p>{label}</p>
      <p className="text-xs text-smoke">Best size: {sizeHint}. JPG, PNG or WebP, up to 4 MB.</p>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-end gap-3">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className={`relative grid w-32 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink-950 ring-1 ring-white/10 hover:ring-gold/60 ${aspect}`}
          aria-label={url ? "Change picture" : "Upload picture"}
        >
          {url ? (
            <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs text-smoke">
              <ImagePlus className="size-5" /> Upload
            </span>
          )}
          {busy ? (
            <span className="absolute inset-0 grid place-items-center bg-black/50">
              <Loader2 className="size-5 animate-spin text-gold" />
            </span>
          ) : null}
        </button>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="text-left text-gold hover:underline">
            {url ? "Change picture" : "Choose a picture"}
          </button>
          {url ? (
            <button type="button" onClick={() => setUrl("")} className="flex items-center gap-1 text-left text-smoke hover:text-red-400">
              <X className="size-3.5" /> Remove
            </button>
          ) : null}
        </div>
      </div>
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
    </div>
  );
}

/** Several pictures (e.g. product photos), saved as one URL per line in the hidden input `name`. */
export function MultiImageUploadField({
  name,
  label,
  sizeHint,
  defaultValue = "",
  folder = "covers",
  max = 8,
}: {
  name: string;
  label: string;
  sizeHint: string;
  defaultValue?: string;
  folder?: "covers" | "events" | "thumbnails" | "announcements";
  max?: number;
}) {
  const [urls, setUrls] = useState(() => defaultValue.split(/\s+/).filter(Boolean));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const upload = async (files: File[]) => {
    setError("");
    setBusy(true);
    for (const file of files.slice(0, max - urls.length)) {
      if (file.size > 4 * 1024 * 1024) {
        setError(`${file.name} is over 4 MB, so it was skipped.`);
        continue;
      }
      const form = new FormData();
      form.append("file", file);
      form.append("folder", folder);
      const res = await fetch("/api/coach/uploads/image", { method: "POST", body: form }).catch(() => null);
      const body = res ? await res.json().catch(() => null) : null;
      if (res?.ok && body?.data?.url) setUrls((all) => [...all, body.data.url]);
      else setError(body?.message ?? "An upload failed. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-1.5 text-sm text-ash">
      <p>{label}</p>
      <p className="text-xs text-smoke">Best size: {sizeHint}. JPG, PNG or WebP, up to 4 MB each. The first is the main photo.</p>
      <input type="hidden" name={name} value={urls.join("\n")} />
      <div className="flex flex-wrap gap-3">
        {urls.map((url, i) => (
          <div key={url} className="relative size-24 overflow-hidden rounded-xl ring-1 ring-white/10">
            <img src={url} alt="" className="size-full object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => setUrls((all) => all.filter((_, j) => j !== i))}
              className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/70 text-white"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {urls.length < max ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="grid size-24 place-items-center rounded-xl bg-ink-950 text-xs text-smoke ring-1 ring-white/10 hover:ring-gold/60"
          >
            {busy ? <Loader2 className="size-5 animate-spin text-gold" /> : <span className="flex flex-col items-center gap-1"><ImagePlus className="size-5" /> Add</span>}
          </button>
        ) : null}
      </div>
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) void upload(files);
        }}
      />
    </div>
  );
}
