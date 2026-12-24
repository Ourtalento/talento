"use client";

import { Eye, EyeOff, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { AdminStickerPack } from "../../lib/stickers";
import { Accent, brandInputClass } from "../brand/primitives";
import { DashboardHeading } from "../portal/DashboardHeading";

const goldButton = "inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm font-medium text-on-gold disabled:opacity-50";
const ghostButton = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60 disabled:opacity-50";

/** Chat sticker packs: add your own, publish or hide them. */
export function StickerManager({ initial }: { initial: AdminStickerPack[] }) {
  const [packs, setPacks] = useState(initial);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const call = async (url: string, method: string, body?: unknown) => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Something went wrong.");
      setPacks(json.data.packs);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Manage"
        title={
          <>
            Chat <Accent>stickers</Accent>
          </>
        }
        description="Published packs show in everyone's sticker sheet in the app. New packs start hidden, so you can add stickers first. Square WebP or PNG pictures with a see-through background work best, at 512 × 512 px."
      />

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await call("/api/coach/stickers", "POST", { name })) setName("");
        }}>
        <label className="block space-y-1.5 text-sm text-ash">
          <span>New pack name</span>
          <input className={brandInputClass} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. Christmas" />
        </label>
        <button type="submit" className={goldButton} disabled={busy || !name.trim()}>
          <Plus className="size-4" /> Add pack
        </button>
      </form>

      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      <div className="space-y-6">
        {packs.map((pack) => (
          <PackCard key={pack.id} pack={pack} busy={busy} call={call} />
        ))}
      </div>
    </div>
  );
}

function PackCard({ pack, busy, call }: { pack: AdminStickerPack; busy: boolean; call: (url: string, method: string, body?: unknown) => Promise<boolean> }) {
  const file = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("");
  const [tags, setTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const upload = async (picked: File) => {
    setUploadError("");
    if (!["image/webp", "image/png"].includes(picked.type)) {
      setUploadError("Use a WebP or PNG picture, so the background stays see-through.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", picked);
      form.append("folder", "stickers");
      const res = await fetch("/api/coach/uploads/image", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Upload failed.");
      if (await call(`/api/coach/stickers/${pack.id}`, "PATCH", { addSticker: { url: json.data.url, label, tags } })) {
        setLabel("");
        setTags("");
      }
    } catch (e) {
      setUploadError((e as Error).message);
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };

  return (
    <section className="space-y-4 rounded-2xl bg-ink-900 p-5 ring-1 ring-white/10">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-lg text-bone">
            {pack.name} {pack.isDefault ? <span className="text-xs text-gold">· Everyone&apos;s pack</span> : null}
          </p>
          <p className="text-xs text-smoke">
            {pack.stickers.length} sticker{pack.stickers.length === 1 ? "" : "s"} · Sent {pack.sent} time{pack.sent === 1 ? "" : "s"} ·{" "}
            {pack.published ? "Showing in the app" : "Hidden"}
          </p>
        </div>
        <button type="button" className={ghostButton} disabled={busy} onClick={() => call(`/api/coach/stickers/${pack.id}`, "PATCH", { published: !pack.published })}>
          {pack.published ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {pack.published ? "Hide" : "Publish"}
        </button>
        {!pack.isDefault ? (
          <button
            type="button"
            className={ghostButton}
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Delete the ${pack.name} pack? Stickers already sent stay in chats.`)) void call(`/api/coach/stickers/${pack.id}`, "DELETE");
            }}>
            <Trash2 className="size-4" /> Delete
          </button>
        ) : null}
      </div>

      <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-10">
        {pack.stickers.map((s) => (
          <li key={s.id} className="group relative rounded-xl bg-ink-800 p-1.5 ring-1 ring-white/5">
            <img src={s.url} alt={s.label} title={[s.label, ...s.tags].filter(Boolean).join(" · ")} className="aspect-square w-full object-contain" />
            <button
              type="button"
              aria-label={`Remove ${s.label || "sticker"}`}
              disabled={busy}
              onClick={() => call(`/api/coach/stickers/${pack.id}`, "PATCH", { removeStickerId: s.id })}
              className="absolute right-1 top-1 hidden rounded-full bg-black/70 p-1 text-bone group-hover:block">
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-end gap-3 border-t border-white/5 pt-4">
        <label className="block space-y-1.5 text-sm text-ash">
          <span>Name (optional)</span>
          <input className={brandInputClass} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Merry Christmas" />
        </label>
        <label className="block space-y-1.5 text-sm text-ash">
          <span>Search words, with commas (optional)</span>
          <input className={brandInputClass} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="e.g. christmas, 🎄" />
        </label>
        <input ref={file} type="file" accept="image/webp,image/png" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
        <button type="button" className={goldButton} disabled={busy || uploading} onClick={() => file.current?.click()}>
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Upload sticker
        </button>
      </div>
      {uploadError ? <p className="text-sm text-red-400">{uploadError}</p> : null}
    </section>
  );
}
