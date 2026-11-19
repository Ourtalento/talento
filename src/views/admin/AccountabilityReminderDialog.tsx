"use client";

import { useEffect, useState } from "react";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { showError, showSuccess } from "../../lib/toast";

const WHATSAPP_GROUP_URL = "https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e";

type ReminderForm = {
  subject: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
};

type SavedReminder = ReminderForm & {
  id: string;
  createdAt: string;
  total: number;
  sent: number;
};

const EMPTY_FORM: ReminderForm = {
  subject: "",
  message: "",
  ctaLabel: "Join the WhatsApp group",
  ctaUrl: WHATSAPP_GROUP_URL,
};

const inputStyles = {
  "& .MuiOutlinedInput-root": { backgroundColor: "#FFF7F0", borderRadius: "10px" },
};

const NAME_PLACEHOLDER = /\[recipient(?:['’]s)? name\]|\{\s*name\s*\}/gi;
const BUTTON_PLACEHOLDER = /^\s*\{\s*button\s*\}\s*$/i;

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });
}

// Close to what the email will look like, using "Ada" as the recipient.
function Preview({ form }: { form: ReminderForm }) {
  const blocks = form.message.replace(/\r\n/g, "\n").trim().split(/\n\s*\n/).filter(Boolean);
  const hasButton = Boolean(form.ctaLabel && form.ctaUrl);
  const button = hasButton ? (
    <p className="my-5">
      <span className="inline-block rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white">
        {form.ctaLabel}
      </span>
    </p>
  ) : null;
  const placedInline = blocks.some((block) => BUTTON_PLACEHOLDER.test(block));

  return (
    <div className="rounded-2xl border border-primary/15 bg-white p-5 text-sm leading-relaxed text-primary">
      <p className="mb-4 border-b border-primary/10 pb-3 text-xs text-neutral">
        Subject: <strong>{form.subject.replace(NAME_PLACEHOLDER, "Ada") || "(no subject)"}</strong>
      </p>
      {blocks.length ? (
        blocks.map((block, index) =>
          BUTTON_PLACEHOLDER.test(block) ? (
            <div key={index}>{button}</div>
          ) : (
            <p key={index} className="mb-4 whitespace-pre-wrap">
              {block.trim().replace(NAME_PLACEHOLDER, "Ada")}
            </p>
          )
        )
      ) : (
        <p className="text-neutral">Your message will appear here.</p>
      )}
      {!placedInline ? button : null}
    </div>
  );
}

export default function AccountabilityReminderDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState<ReminderForm>(EMPTY_FORM);
  const [recipients, setRecipients] = useState(0);
  const [history, setHistory] = useState<SavedReminder[]>([]);
  const [testing, setTesting] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);

  async function loadHistory() {
    try {
      const response = await fetch("/api/admin/accountability-registrations/reminders", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message);
      setHistory(result.data.reminders);
      setRecipients(result.data.recipients);
    } catch {
      // History is a convenience; the form still works without it.
    }
  }

  useEffect(() => {
    if (open) void loadHistory();
  }, [open]);

  function update(field: keyof ReminderForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function postReminder(body: Record<string, unknown>) {
    const response = await fetch("/api/admin/accountability-registrations/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message ?? "Could not save the reminder.");
    return result.data;
  }

  async function sendTest() {
    setTesting(true);
    try {
      const data = await postReminder({ ...form, test: true });
      showSuccess(`Test email sent to ${data.sentTo}.`);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not send the test email.");
    } finally {
      setTesting(false);
    }
  }

  // Sends batches until everyone has it, or a batch makes no progress.
  async function runSend(reminderId: string) {
    setSendingId(reminderId);
    let sent = 0;
    let failed = 0;
    try {
      for (;;) {
        const response = await fetch(
          `/api/admin/accountability-registrations/reminders/${reminderId}/send`,
          { method: "POST" }
        );
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message ?? "Could not send the reminder.");
        sent += result.data.sent;
        failed += result.data.failed;
        setProgress({ sent: result.data.sentTotal, total: result.data.total });
        if (!result.data.remaining || result.data.sent === 0) break;
      }
      if (failed) {
        showError(`Sent ${sent}. ${failed} could not be sent; use Resume below to retry them.`);
      } else {
        showSuccess(`Reminder sent to ${sent} registrant${sent === 1 ? "" : "s"}.`);
        setForm(EMPTY_FORM);
      }
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not send the reminder.");
    } finally {
      setSendingId(null);
      setProgress(null);
      void loadHistory();
    }
  }

  async function sendToAll() {
    if (!window.confirm(`Send "${form.subject}" to all ${recipients} registrants?`)) return;
    try {
      const data = await postReminder(form);
      await runSend(data.reminderId);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not send the reminder.");
    }
  }

  const busy = testing || sendingId !== null;
  const canSend = Boolean(form.subject.trim() && form.message.trim());

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="lg">
      <DialogTitle sx={{ fontWeight: 700 }}>Send a reminder to workshop registrants</DialogTitle>
      <DialogContent dividers>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <TextField
              label="Subject"
              value={form.subject}
              onChange={(event) => update("subject", event.target.value)}
              fullWidth
              required
              sx={inputStyles}
            />
            <TextField
              label="Message"
              value={form.message}
              onChange={(event) => update("message", event.target.value)}
              fullWidth
              required
              multiline
              minRows={12}
              sx={inputStyles}
              helperText="Write [recipient's name] or {name} where the person's first name should go. Links become clickable. Put {button} on its own line to place the button there; otherwise it goes at the end."
            />
            <div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr]">
              <TextField
                label="Button text"
                value={form.ctaLabel}
                onChange={(event) => update("ctaLabel", event.target.value)}
                fullWidth
                sx={inputStyles}
                helperText="Leave both empty for no button."
              />
              <TextField
                label="Button link"
                value={form.ctaUrl}
                onChange={(event) => update("ctaUrl", event.target.value)}
                fullWidth
                sx={inputStyles}
                placeholder="https://"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral">Preview</p>
            <Preview form={form} />
          </div>
        </div>

        {progress ? (
          <p className="mt-5 text-sm font-semibold text-primary" role="status">
            Sending… {progress.sent} of {progress.total} delivered
          </p>
        ) : null}

        {history.length ? (
          <div className="mt-8">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-neutral">Recent reminders</p>
            <ul className="divide-y divide-primary/10 rounded-2xl border border-primary/15">
              {history.map((reminder) => (
                <li key={reminder.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-primary">{reminder.subject}</p>
                    <p className="text-xs text-neutral">
                      {formatDate(reminder.createdAt)} · sent to {reminder.sent} of {reminder.total}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="small"
                      disabled={busy}
                      onClick={() =>
                        setForm({
                          subject: reminder.subject,
                          message: reminder.message,
                          ctaLabel: reminder.ctaLabel,
                          ctaUrl: reminder.ctaUrl,
                        })
                      }
                    >
                      Use as template
                    </Button>
                    {reminder.sent < reminder.total ? (
                      <Button size="small" color="warning" disabled={busy} onClick={() => void runSend(reminder.id)}>
                        {sendingId === reminder.id ? "Sending…" : `Resume (${reminder.total - reminder.sent} left)`}
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: "wrap" }}>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", color: "#252525" }}>
          Close
        </Button>
        <Button
          variant="outlined"
          onClick={() => void sendTest()}
          disabled={busy || !canSend}
          sx={{ textTransform: "none", fontWeight: 700, borderColor: "#252525", color: "#252525" }}
        >
          {testing ? <CircularProgress size={18} color="inherit" /> : "Send test to me"}
        </Button>
        <Button
          variant="contained"
          onClick={() => void sendToAll()}
          disabled={busy || !canSend || !recipients}
          sx={{ textTransform: "none", fontWeight: 700, backgroundColor: "#252525", "&:hover": { backgroundColor: "#111" } }}
        >
          {sendingId ? <CircularProgress size={18} color="inherit" /> : `Send to all ${recipients} registrants`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
