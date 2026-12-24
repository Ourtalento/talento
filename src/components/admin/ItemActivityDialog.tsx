"use client";

import { Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Tab, Tabs } from "@mui/material";
import { Eye, EyeOff, Star } from "lucide-react";
import { useEffect, useState } from "react";

type Activity = {
  reviews: { id: string; rating: number; text: string; at: string; hidden: boolean; name: string; email: string }[];
  views: { opens: number; progress: number; finished: boolean; lastOpenedAt: string | null; name: string; email: string }[];
};

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "—");

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} className={n <= value ? "fill-gold text-gold" : "text-white/20"} />
      ))}
    </span>
  );
}

/** Who opened an item and everyone's reviews of it; the team can hide a review. */
export function ItemActivityDialog({
  kind,
  item,
  onClose,
}: {
  kind: "library" | "products";
  item: { slug: string; title: string } | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<Activity | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"reviews" | "views">("reviews");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    let live = true;
    setData(null);
    setError("");
    fetch(`/api/coach/catalogue/${kind}/${item.slug}/activity`)
      .then(async (r) => {
        const json = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(json.message ?? "Couldn’t load it.");
        if (live) setData(json.data);
      })
      .catch((e) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [item, kind]);

  const toggle = async (id: string, hidden: boolean) => {
    setBusy(id);
    try {
      const r = await fetch(`/api/coach/catalogue/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message ?? "Couldn’t change it.");
      setData((d) => (d ? { ...d, reviews: d.reviews.map((rv) => (rv.id === id ? { ...rv, hidden } : rv)) } : d));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={Boolean(item)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{item?.title}</DialogTitle>
      <DialogContent dividers>
        {kind === "library" ? (
          <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}>
            <Tab value="reviews" label={`Reviews${data ? ` (${data.reviews.length})` : ""}`} />
            <Tab value="views" label={`Opened by${data ? ` (${data.views.length})` : ""}`} />
          </Tabs>
        ) : null}
        {error ? <p className="mb-3 text-sm text-red-400">{error}</p> : null}
        {!data && !error ? (
          <div className="grid place-items-center py-10">
            <CircularProgress size={24} />
          </div>
        ) : null}
        {data && tab === "reviews" ? (
          data.reviews.length === 0 ? (
            <p className="text-sm text-ash">No reviews yet.</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {data.reviews.map((r) => (
                <li key={r.id} className={`flex items-start gap-4 py-3 ${r.hidden ? "opacity-50" : ""}`}>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Stars value={r.rating} />
                      <span className="text-sm text-bone">{r.name}</span>
                      <span className="text-xs text-smoke">
                        {r.email} · {when(r.at)}
                        {r.hidden ? " · Hidden" : ""}
                      </span>
                    </div>
                    {r.text ? <p className="whitespace-pre-line text-sm text-ash">{r.text}</p> : null}
                  </div>
                  <Button
                    size="small"
                    disabled={busy === r.id}
                    startIcon={r.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                    onClick={() => toggle(r.id, !r.hidden)}>
                    {r.hidden ? "Show" : "Hide"}
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {data && tab === "views" ? (
          data.views.length === 0 ? (
            <p className="text-sm text-ash">Nobody has opened it yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-smoke">
                <tr>
                  <th className="py-2 font-normal">Person</th>
                  <th className="py-2 text-right font-normal">Opens</th>
                  <th className="py-2 text-right font-normal">How far</th>
                  <th className="py-2 text-right font-normal">Last opened</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.views.map((v, i) => (
                  <tr key={i}>
                    <td className="py-2">
                      <span className="text-bone">{v.name}</span> <span className="text-xs text-smoke">{v.email}</span>
                    </td>
                    <td className="py-2 text-right tabular-nums">{v.opens}</td>
                    <td className="py-2 text-right tabular-nums">{v.finished ? "Finished" : `${v.progress}%`}</td>
                    <td className="py-2 text-right">{when(v.lastOpenedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
