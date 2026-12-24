"use client";

import { Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, TextField } from "@mui/material";
import { ExternalLink, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { send } from "../coach/form-kit";
import { useAdminApi, StatusChip } from "./AdminKit";
import type { bookingDetail } from "../../lib/admin-bookings";
import { showError } from "../../lib/toast";

type Detail = Awaited<ReturnType<typeof bookingDetail>>;
type Mode = null | "reschedule" | "cancel" | "host";

const LAGOS = "Africa/Lagos";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: LAGOS });
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: LAGOS });
const lagosDay = (iso: string) => new Date(new Date(iso).getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);

/**
 * One call on our own calendar, with everything the team needs: who, what,
 * free or paid, their notes, the link and the history. And the actions:
 * move it, cancel it (credits back), change host, mark done or no-show, and
 * send the reminder now. Each one emails and pushes the member.
 */
export function BookingPanel({ id, onClose }: { id: string | null; onClose: () => void }) {
  const call = useAdminApi();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slot, setSlot] = useState("");
  const [reason, setReason] = useState("");
  const [hostId, setHostId] = useState("");

  useEffect(() => {
    setDetail(null);
    setMode(null);
    if (!id) return;
    send(`/api/coach/mentor-bookings/${id}`, "GET")
      .then((data) => setDetail((data as { booking: Detail }).booking))
      .catch((error: Error) => {
        showError(error.message);
        onClose();
      });
  }, [id, onClose]);

  const loadSlots = useCallback(
    async (nextDay: string) => {
      setDay(nextDay);
      setSlot("");
      setSlots(null);
      if (!id || !nextDay) return;
      const data = (await send(`/api/coach/mentor-bookings/${id}/slots?day=${nextDay}`, "GET").catch(() => ({ slots: [] }))) as { slots: string[] };
      setSlots(data.slots);
    },
    [id]
  );

  async function act(body: Record<string, unknown>, success: string) {
    setBusy(true);
    try {
      const data = await call<{ booking: Detail }>(`/api/coach/mentor-bookings/${id}`, "PATCH", body, success);
      setDetail(data.booking);
      setMode(null);
      setReason("");
    } catch (error) {
      showError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const upcoming = detail ? detail.status === "booked" && new Date(detail.startsAt) > new Date() : false;
  const started = detail ? detail.status === "booked" && new Date(detail.startsAt) <= new Date() : false;

  return (
    <Dialog open={Boolean(id)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pr: 6 }}>
        {detail ? detail.callName.replace(/^./, (c) => c.toUpperCase()) : "Booking"}
        <IconButton aria-label="Close" size="small" onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}>
          <X size={18} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {!detail ? (
          <div className="flex justify-center py-10">
            <CircularProgress size={28} />
          </div>
        ) : (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap gap-2">
              {detail.status === "cancelled" ? (
                <StatusChip label="Cancelled" tone="red" />
              ) : detail.outcome === "done" ? (
                <StatusChip label="Done" tone="green" />
              ) : detail.outcome === "no_show" ? (
                <StatusChip label="No-show" tone="red" />
              ) : upcoming ? (
                <StatusChip label="Booked" tone="green" />
              ) : (
                <StatusChip label="Not marked yet" tone="gold" />
              )}
              <StatusChip label={detail.free ? "Free" : `${detail.credits} credit${detail.credits === 1 ? "" : "s"}`} tone="blue" />
              {detail.status === "cancelled" ? <StatusChip label={detail.creditsRefunded ? "Credits returned" : "Credits kept"} /> : null}
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Item label="When">
                {longDate(detail.startsAt)}
                <br />
                {time(detail.startsAt)} to {time(detail.endsAt)} (Lagos) · {detail.minutes} min
              </Item>
              <Item label="Host">{detail.host.name}</Item>
              <Item label="Member">
                {detail.member.name}
                {detail.member.username ? <span className="text-ash"> @{detail.member.username}</span> : null}
                <br />
                <a href={`mailto:${detail.member.email}`} className="text-gold">
                  {detail.member.email}
                </a>
                {detail.member.phone ? (
                  <>
                    <br />
                    <a href={`tel:${detail.member.phone}`} className="text-gold">
                      {detail.member.phone}
                    </a>
                  </>
                ) : null}
              </Item>
              <Item label="Meeting link">
                {detail.meetingUrl ? (
                  <a href={detail.meetingUrl} target="_blank" rel="noreferrer" className="break-all text-gold">
                    {detail.meetingUrl}
                  </a>
                ) : (
                  <span className="text-ash">None yet: add it on the host’s mentor profile.</span>
                )}
              </Item>
              {detail.notes ? <Item label="What they want to cover">{detail.notes}</Item> : null}
              {detail.cancelReason ? <Item label="Why it was cancelled">{detail.cancelReason}</Item> : null}
              <Item label="Reminder">{detail.reminderSentAt ? `Sent ${longDate(detail.reminderSentAt)}, ${time(detail.reminderSentAt)}` : "Not sent yet"}</Item>
            </dl>

            {mode === "reschedule" ? (
              <div className="space-y-3 rounded-xl p-4 ring-1 ring-white/10">
                <p className="text-bone">Pick a new day and time. Only times {detail.host.name} is free show.</p>
                <TextField type="date" size="small" label="Day" value={day} onChange={(e) => loadSlots(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                {day ? (
                  slots === null ? (
                    <CircularProgress size={20} />
                  ) : slots.length ? (
                    <div className="flex flex-wrap gap-2">
                      {slots.map((s) => (
                        <Button key={s} size="small" variant={slot === s ? "contained" : "outlined"} color="inherit" onClick={() => setSlot(s)}>
                          {time(s)}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-ash">No free times that day.</p>
                  )
                ) : null}
                <div className="flex gap-2">
                  <Button variant="contained" disabled={!slot || busy} onClick={() => act({ action: "reschedule", start: slot }, "Moved. The member has been told.")}>
                    Move the call
                  </Button>
                  <Button color="inherit" onClick={() => setMode(null)}>
                    Back
                  </Button>
                </div>
              </div>
            ) : null}

            {mode === "cancel" ? (
              <div className="space-y-3 rounded-xl p-4 ring-1 ring-red-400/30">
                <p className="text-bone">Cancel this call? The member gets their credits back, an email and a push.</p>
                <TextField size="small" fullWidth label="Reason for the member (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
                <div className="flex gap-2">
                  <Button variant="contained" color="error" disabled={busy} onClick={() => act({ action: "cancel", reason }, "Cancelled. Credits returned.")}>
                    Cancel the call
                  </Button>
                  <Button color="inherit" onClick={() => setMode(null)}>
                    Back
                  </Button>
                </div>
              </div>
            ) : null}

            {mode === "host" ? (
              <div className="space-y-3 rounded-xl p-4 ring-1 ring-white/10">
                <p className="text-bone">Give this call to someone else, at the same time. They must be free then.</p>
                <TextField select size="small" fullWidth label="New host" value={hostId} onChange={(e) => setHostId(e.target.value)}>
                  {detail.hosts
                    .filter((h) => h.id !== detail.host.id)
                    .map((h) => (
                      <MenuItem key={h.id} value={h.id}>
                        {h.name}
                      </MenuItem>
                    ))}
                </TextField>
                <div className="flex gap-2">
                  <Button variant="contained" disabled={!hostId || busy} onClick={() => act({ action: "host", hostId }, "Host changed. Everyone has been told.")}>
                    Change host
                  </Button>
                  <Button color="inherit" onClick={() => setMode(null)}>
                    Back
                  </Button>
                </div>
              </div>
            ) : null}

            {detail.history.length ? (
              <div>
                <p className="mb-2 text-xs text-ash">History</p>
                <ul className="space-y-1">
                  {detail.history.map((h, i) => (
                    <li key={i} className="text-ash">
                      <span className="text-bone">{lagosDay(h.at)}</span> · {h.summary}
                      {h.by ? ` (${h.by})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </DialogContent>
      {detail && !mode ? (
        <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: "wrap", justifyContent: "flex-start" }}>
          {upcoming ? (
            <>
              <Button variant="outlined" color="inherit" onClick={() => { setMode("reschedule"); loadSlots(lagosDay(detail.startsAt)); }}>
                Reschedule
              </Button>
              {detail.canChangeHost ? (
                <Button variant="outlined" color="inherit" onClick={() => setMode("host")}>
                  Change host
                </Button>
              ) : null}
              <Button variant="outlined" color="inherit" disabled={busy} onClick={() => act({ action: "remind" }, "Reminder sent.")}>
                Send reminder now
              </Button>
              <Button color="error" onClick={() => setMode("cancel")}>
                Cancel
              </Button>
            </>
          ) : null}
          {started ? (
            <>
              <Button variant={detail.outcome === "done" ? "contained" : "outlined"} color="inherit" disabled={busy} onClick={() => act({ action: "outcome", outcome: "done" }, "Marked as done.")}>
                Mark done
              </Button>
              <Button variant={detail.outcome === "no_show" ? "contained" : "outlined"} color="inherit" disabled={busy} onClick={() => act({ action: "outcome", outcome: "no_show" }, "Marked as a no-show.")}>
                No-show
              </Button>
            </>
          ) : null}
          {detail.meetingUrl && upcoming ? (
            <Button href={detail.meetingUrl} target="_blank" rel="noreferrer" color="inherit" endIcon={<ExternalLink size={14} />}>
              Join
            </Button>
          ) : null}
        </DialogActions>
      ) : null}
    </Dialog>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ash">{label}</dt>
      <dd className="mt-0.5 text-bone">{children}</dd>
    </div>
  );
}
