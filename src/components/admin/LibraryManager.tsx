"use client";

import { uploadLibraryFile } from "../coach/library-upload";

import { Button, CircularProgress, FormControlLabel, InputAdornment, MenuItem, Switch, TextField } from "@mui/material";
import { BarChart3, Eye, EyeOff, Gift, Pencil, PlayCircle, Plus, Star, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { ImageUploadField } from "../coach/ImageUploadField";
import { AdminHeader, StatGrid } from "./AdminHeader";
import { ItemActivityDialog } from "./ItemActivityDialog";
import { PlaybackCheckDialog } from "./PlaybackCheckDialog";
import { ConfirmDialog, CreateButton, DataTable, FormDialog, StatusChip, useAdminApi, useQuickAction, type ChipTone, type Column } from "./AdminKit";

export type LibraryRow = {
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
  access: "free" | "members" | "paid";
  priceNgn: number;
  pricePoints: number;
  published: boolean;
  fileName: string;
  fileUrl: string;
  hasUpload: boolean;
  audioName: string;
  audioUrl: string;
  hasAudioUpload: boolean;
  hasContent: boolean;
  owners: number;
  sold: number;
  /** Total opens, people who opened it, people who finished it. */
  views: number;
  people: number;
  finished: number;
  average: number;
  reviews: number;
};

const TYPES: Record<string, string> = { ebook: "Ebook", audiobook: "Audiobook", template: "Template", video: "Video", course: "Course" };
const ACCESS: Record<LibraryRow["access"], { label: string; tone: ChipTone }> = {
  free: { label: "Free", tone: "green" },
  members: { label: "Members", tone: "gold" },
  paid: { label: "Paid", tone: "purple" },
};
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

type Uploaded = { publicId: string; resourceType: string; name: string };

/** Upload one file straight to private storage; used for the main file and the audio version. */
function UploadField({
  prefix,
  title,
  hint,
  accept,
  current,
  currentUrl,
  linkLabel,
  defaultResourceType,
  onUploading,
}: {
  prefix: "file" | "audio";
  title: string;
  hint: string;
  accept?: string;
  current?: string;
  currentUrl?: string;
  linkLabel: string;
  defaultResourceType: string;
  onUploading: (busy: boolean) => void;
}) {
  const [upload, setUpload] = useState<Uploaded | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    onUploading(true);
    setUploadError("");
    try {
      setUpload(await uploadLibraryFile(file, defaultResourceType));
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "Upload failed.");
    } finally {
      setUploading(false);
      onUploading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/10">
      <p className="text-sm font-medium text-bone">{title}</p>
      <p className="text-xs text-ash">
        {hint}
        {current ? ` Current upload: ${current}. Leave both empty to keep it.` : ""}
      </p>
      <Button component="label" variant="outlined" color="inherit" startIcon={uploading ? <CircularProgress size={14} /> : <Upload size={16} />} sx={{ alignSelf: "flex-start" }}>
        {upload ? `Uploaded: ${upload.name}` : "Upload a file"}
        <input type="file" hidden accept={accept} onChange={(event) => void onFile(event.target.files?.[0])} />
      </Button>
      <input type="hidden" name={`${prefix}PublicId`} value={upload?.publicId ?? ""} />
      <input type="hidden" name={`${prefix}ResourceType`} value={upload?.resourceType ?? defaultResourceType} />
      <input type="hidden" name={`${prefix}Name`} value={upload?.name ?? current ?? ""} />
      <TextField name={`${prefix}Url`} label={linkLabel} defaultValue={currentUrl} placeholder="https://…" size="small" fullWidth />
      {uploadError ? <p className="text-sm text-red-400">{uploadError}</p> : null}
    </div>
  );
}

/** The item form: details, who gets it and the price, the file, an audio version, and course lessons. */
function ItemFields({ item, onUploading }: { item?: LibraryRow; onUploading: (busy: boolean) => void }) {
  const [access, setAccess] = useState<LibraryRow["access"]>(item?.access ?? "free");
  const [type, setType] = useState(item?.type ?? "ebook");

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <TextField name="title" label="Title" required defaultValue={item?.title} size="small" autoFocus />
        <TextField name="type" select label="Kind" value={type} onChange={(event) => setType(event.target.value)} size="small">
          {Object.entries(TYPES).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField name="author" label="Author" defaultValue={item?.author} size="small" />
        <TextField name="pages" label="Pages" type="number" defaultValue={item?.pages ?? 0} size="small" slotProps={{ htmlInput: { min: 0 } }} />
        <TextField name="minutes" label="Minutes" type="number" defaultValue={item?.minutes ?? 0} size="small" slotProps={{ htmlInput: { min: 0 } }} />
      </div>
      <TextField name="description" label="About" defaultValue={item?.description} multiline minRows={3} size="small" />

      <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/10">
        <p className="text-sm font-medium text-bone">Who gets it, and the price</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField
            name="access"
            select
            label="Access"
            value={access}
            onChange={(event) => setAccess(event.target.value as LibraryRow["access"])}
            size="small"
          >
            <MenuItem value="free">Free for everyone</MenuItem>
            <MenuItem value="members">Growth Circle members</MenuItem>
            <MenuItem value="paid">Paid</MenuItem>
          </TextField>
          <TextField
            name="priceNgn"
            label="Price"
            type="number"
            defaultValue={item?.priceNgn || ""}
            disabled={access !== "paid"}
            required={access === "paid"}
            size="small"
            slotProps={{
              input: { startAdornment: <InputAdornment position="start">₦</InputAdornment> },
              htmlInput: { min: 0 },
            }}
          />
          <TextField
            name="pricePoints"
            label="Or points"
            type="number"
            defaultValue={item?.pricePoints || ""}
            helperText="0 = can't buy with points"
            size="small"
            slotProps={{ htmlInput: { min: 0 } }}
          />
        </div>
        <p className="text-xs text-ash">
          {access === "free"
            ? "Open to everyone signed in to the app."
            : access === "members"
              ? "Included for Growth Circle members. Others see it locked."
              : "People buy it in the app (card or points). Growth Circle members pay too."}
        </p>
      </div>

      <UploadField
        prefix="file"
        title="File"
        hint="A PDF opens in the app’s reader and an audio file in its player. Upload it (kept private, opened through links that expire) or paste a link to where it’s hosted."
        current={item?.hasUpload ? item.fileName || "a file" : undefined}
        currentUrl={item?.fileUrl}
        linkLabel="…or a link"
        defaultResourceType="raw"
        onUploading={onUploading}
      />

      {type === "ebook" ? (
        <UploadField
          prefix="audio"
          title="Audio version (optional)"
          hint="The book read aloud. Members can then read it or listen to it in the app."
          accept="audio/*"
          current={item?.hasAudioUpload ? item.audioName || "an audio file" : undefined}
          currentUrl={item?.audioUrl}
          linkLabel="…or a link to the audio"
          defaultResourceType="video"
          onUploading={onUploading}
        />
      ) : null}

      <TextField
        name="lessons"
        label="Lessons (courses)"
        helperText="One per line: Title | minutes | link | summary"
        defaultValue={item?.lessons}
        multiline
        minRows={2}
        size="small"
      />
      <TextField name="whatYouGet" label="What you get, one per line" defaultValue={item?.whatYouGet} multiline minRows={2} size="small" />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField name="tags" label="Tags, comma separated" defaultValue={item?.tags} placeholder="career, cv" size="small" />
        <ImageUploadField
          name="coverUrl"
          label="Cover image or video thumbnail"
          sizeHint="books 900 × 1200 px (3:4); videos 1280 × 720 px (16:9)"
          defaultValue={item?.coverUrl}
        />
      </div>
      <FormControlLabel control={<Switch name="published" defaultChecked={item?.published ?? false} />} label="Listed in the app" />
    </>
  );
}

const toBody = (data: FormData) => ({ ...Object.fromEntries(data), published: data.get("published") === "on" });

export function LibraryManager({ items }: { items: LibraryRow[] }) {
  const call = useAdminApi();
  const quick = useQuickAction();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<LibraryRow | null>(null);
  const [gifting, setGifting] = useState<LibraryRow | null>(null);
  const [deleting, setDeleting] = useState<LibraryRow | null>(null);
  const [activity, setActivity] = useState<LibraryRow | null>(null);
  const [checking, setChecking] = useState<LibraryRow | null>(null);
  const [uploading, setUploading] = useState(false);

  const guardUpload = () => {
    if (uploading) throw new Error("Wait for the upload to finish.");
  };

  const columns: Column<LibraryRow>[] = [
    {
      key: "title",
      label: "Item",
      render: (i) => (
        <div className="flex items-center gap-3">
          {i.coverUrl ? (
            <img src={i.coverUrl} alt="" className="h-11 w-8 shrink-0 rounded object-cover ring-1 ring-white/10" />
          ) : (
            <span className="grid h-11 w-8 shrink-0 place-items-center rounded bg-white/5 text-[10px] text-ash ring-1 ring-white/10">
              {TYPES[i.type]?.slice(0, 3)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-medium text-bone">{i.title}</p>
            <p className="truncate text-xs text-ash">
              {TYPES[i.type] ?? i.type}
              {i.author ? ` · ${i.author}` : ""}
              {!i.hasContent ? " · no file yet" : ""}
            </p>
          </div>
        </div>
      ),
    },
    { key: "access", label: "Access", render: (i) => <StatusChip label={ACCESS[i.access].label} tone={ACCESS[i.access].tone} /> },
    {
      key: "price",
      label: "Price",
      align: "right",
      render: (i) => (
        <span className="whitespace-nowrap tabular-nums">
          {i.access === "paid" ? naira(i.priceNgn) : "—"}
          {i.pricePoints ? <span className="block text-xs text-ash">or {i.pricePoints.toLocaleString()} pts</span> : null}
        </span>
      ),
    },
    { key: "owners", label: "Owners", align: "right", render: (i) => <span className="tabular-nums">{i.owners}</span>, hideOnMobile: true },
    {
      key: "people",
      label: "Opened",
      align: "right",
      hideOnMobile: true,
      render: (i) => (
        <span className="whitespace-nowrap tabular-nums" title={`${i.people} people opened it ${i.views} times`}>
          {i.people}
          <span className="block text-xs text-ash">{i.views} views</span>
        </span>
      ),
    },
    { key: "finished", label: "Finished", align: "right", hideOnMobile: true, render: (i) => <span className="tabular-nums">{i.finished}</span> },
    {
      key: "rating",
      label: "Rating",
      align: "right",
      render: (i) =>
        i.reviews ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
            <Star size={13} className="fill-gold text-gold" /> {i.average.toFixed(1)}
            <span className="text-xs text-ash">({i.reviews})</span>
          </span>
        ) : (
          <span className="text-ash">—</span>
        ),
    },
    { key: "status", label: "Status", render: (i) => (i.published ? <StatusChip label="Listed" tone="green" dot /> : <StatusChip label="Draft" dot />) },
  ];

  const paid = items.filter((i) => i.access === "paid");
  return (
    <div className="space-y-6">
      <AdminHeader
        crumb={{ label: "App", href: "/coach/library" }}
        title="Library"
        description="Books, audio, templates and courses in the app. Choose for each one whether it’s free, for Growth Circle members, or paid, and set its price."
        actions={<CreateButton label="Add item" icon={<Plus size={16} />} onClick={() => setCreating(true)} />}
      />
      <StatGrid
        stats={[
          { label: "Items", value: items.length },
          { label: "Listed", value: items.filter((i) => i.published).length, tone: "good" },
          { label: "Free", value: items.filter((i) => i.access === "free").length },
          { label: "Paid", value: paid.length },
          { label: "Copies sold", value: paid.reduce((sum, i) => sum + i.sold, 0) },
          { label: "Views", value: items.reduce((sum, i) => sum + i.views, 0) },
          { label: "Reviews", value: items.reduce((sum, i) => sum + i.reviews, 0) },
        ]}
      />

      <DataTable
        rows={items}
        columns={columns}
        rowKey={(i) => i.slug}
        searchText={(i) => `${i.title} ${i.author} ${i.tags} ${TYPES[i.type] ?? ""}`}
        searchPlaceholder="Search the Library"
        filters={[
          { value: "free", label: "Free", test: (i) => i.access === "free" },
          { value: "members", label: "Members", test: (i) => i.access === "members" },
          { value: "paid", label: "Paid", test: (i) => i.access === "paid" },
          { value: "draft", label: "Drafts", test: (i) => !i.published },
        ]}
        onRowClick={(i) => setEditing(i)}
        emptyTitle="The Library is empty"
        emptyBody="Add the first item: a free guide, a members’ template, or a paid course."
        actions={(i) => [
          { label: "Edit details and price", icon: <Pencil size={16} />, onClick: () => setEditing(i) },
          { label: "Views and reviews", icon: <BarChart3 size={16} />, onClick: () => setActivity(i) },
          { label: "Check playback", icon: <PlayCircle size={16} />, onClick: () => setChecking(i) },
          i.published
            ? { label: "Hide from the app", icon: <EyeOff size={16} />, onClick: () => quick(`/api/coach/catalogue/library/${i.slug}`, "PATCH", { published: false }, `“${i.title}” is hidden.`) }
            : { label: "List in the app", icon: <Eye size={16} />, onClick: () => quick(`/api/coach/catalogue/library/${i.slug}`, "PATCH", { published: true }, `“${i.title}” is listed.`) },
          { label: "Give to someone", icon: <Gift size={16} />, onClick: () => setGifting(i), disabled: i.access === "free" },
          { label: "Delete", icon: <Trash2 size={16} />, danger: true, divider: true, onClick: () => setDeleting(i), disabled: i.owners > 0 },
        ]}
      />

      <FormDialog
        open={creating}
        title="Add to the Library"
        submitLabel="Add item"
        maxWidth="md"
        onClose={() => setCreating(false)}
        onSubmit={async (data) => {
          guardUpload();
          await call("/api/coach/catalogue/library", "POST", toBody(data), "Added to the Library.");
        }}
      >
        <ItemFields onUploading={setUploading} />
      </FormDialog>

      <FormDialog
        key={editing?.slug ?? "none"}
        open={Boolean(editing)}
        title={`Edit “${editing?.title ?? ""}”`}
        submitLabel="Save changes"
        maxWidth="md"
        onClose={() => setEditing(null)}
        onSubmit={async (data) => {
          guardUpload();
          await call(`/api/coach/catalogue/library/${editing!.slug}`, "PUT", toBody(data), "Saved.");
        }}
      >
        {editing ? <ItemFields item={editing} onUploading={setUploading} /> : null}
      </FormDialog>

      <FormDialog
        key={`g-${gifting?.slug ?? "none"}`}
        open={Boolean(gifting)}
        title={`Give “${gifting?.title ?? ""}”`}
        description="They get it in their Library for free, and a push to say so."
        submitLabel="Give it"
        maxWidth="xs"
        onClose={() => setGifting(null)}
        onSubmit={async (data) => {
          await call(`/api/coach/catalogue/library/${gifting!.slug}/gift`, "POST", { email: data.get("email") }, "Given.");
        }}
      >
        <TextField name="email" label="Their email" type="email" required size="small" autoFocus />
      </FormDialog>

      <ItemActivityDialog kind="library" item={activity} onClose={() => setActivity(null)} />
      <PlaybackCheckDialog item={checking} onClose={() => setChecking(null)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete “${deleting?.title ?? ""}”?`}
        body="It’s removed from the app for good. Items someone owns can only be hidden."
        confirmLabel="Delete"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await call(`/api/coach/catalogue/library/${deleting!.slug}`, "DELETE", undefined, "Deleted.");
        }}
      />
    </div>
  );
}
