"use client";

import { Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { CheckCircle2, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Report = { part: string; name: string; where: string; format: string; ok: boolean; verdict: string; checks: { label: string; ok: boolean; detail: string }[] };

/** Runs "Check playback" for one Library item and shows, in plain words, where each file breaks. */
export function PlaybackCheckDialog({ item, onClose }: { item: { slug: string; title: string } | null; onClose: () => void }) {
  const [files, setFiles] = useState<Report[] | null>(null);
  const [error, setError] = useState("");

  const run = useCallback(async () => {
    if (!item) return;
    setFiles(null);
    setError("");
    try {
      const r = await fetch(`/api/coach/catalogue/library/${item.slug}/check`, { cache: "no-store" });
      const json = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(json.message ?? "Couldn’t run the check.");
      setFiles(json.data.files);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [item]);

  useEffect(() => {
    void run();
  }, [run]);

  return (
    <Dialog open={Boolean(item)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Check playback: {item?.title}</DialogTitle>
      <DialogContent>
        {error ? (
          <p className="text-sm text-red-300">{error}</p>
        ) : !files ? (
          <div className="flex items-center gap-3 py-6 text-sm text-white/60">
            <CircularProgress size={18} /> Trying each file the way the app does…
          </div>
        ) : files.length === 0 ? (
          <p className="text-sm text-white/60">No files are attached to this item.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {files.map((f) => (
              <div key={f.part} className="rounded-lg border border-white/10 p-3">
                <div className="flex items-center gap-2 font-medium">
                  {f.ok ? <CheckCircle2 size={18} className="text-emerald-400" /> : <XCircle size={18} className="text-red-400" />}
                  {f.part}
                </div>
                <p className="mt-0.5 text-xs text-white/50">
                  {f.where} · {f.format} · {f.name}
                </p>
                <p className={`mt-2 text-sm ${f.ok ? "text-emerald-200" : "text-red-200"}`}>{f.verdict}</p>
                {f.checks.length ? (
                  <ul className="mt-2 space-y-1 text-xs text-white/60">
                    {f.checks.map((c) => (
                      <li key={c.label}>
                        <span className={c.ok ? "text-emerald-400" : "text-red-400"}>{c.ok ? "✓" : "✗"}</span> {c.label}: {c.detail}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => void run()} disabled={!files && !error}>
          Check again
        </Button>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
