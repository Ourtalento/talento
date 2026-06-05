"use client";

import { useState } from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import { Send } from "lucide-react";
import { showError, showSuccess } from "../../lib/toast";

type RecipientScope = "paid" | "all";

const inputStyles = {
  mt: 1,
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#FFF7F0",
    borderRadius: "10px",
    "& fieldset": { border: "none" },
    "&:hover fieldset": { border: "none" },
    "&.Mui-focused fieldset": { border: "none" },
  },
};

export default function AdminGrowthEmailsPage() {
  const [sendingScope, setSendingScope] = useState<RecipientScope | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  async function sendGrowthEmail(recipientScope: RecipientScope) {
    if (!subject.trim() || !message.trim()) {
      showError("Subject and message are required.");
      return;
    }

    setSendingScope(recipientScope);

    try {
      const response = await fetch("/api/admin/growth-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message, recipientScope }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not send growth email.");
      }

      const audience =
        recipientScope === "all" ? "all student users" : "active paid students";
      showSuccess(
        `Newsletter sent to ${result.data.sent} of ${result.data.attempted} ${audience}.`
      );
      setSubject("");
      setMessage("");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not send newsletter.");
    } finally {
      setSendingScope(null);
    }
  }

  function submitPaidGrowthEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendGrowthEmail("paid");
  }

  const sending = sendingScope !== null;

  return (
    <div className="space-y-6">
      <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Growth Emails
        </p>
        <h1 className="mt-3 text-4xl text-primary">Send bulk growth email</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
          Send growth newsletters through the Ourtalento email template and the SMTP_GROWTH mail channel.
        </p>
      </section>

      <form
        onSubmit={submitPaidGrowthEmail}
        className="space-y-5 border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.08)] sm:p-8"
      >
        <TextField
          label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          fullWidth
          required
          sx={inputStyles}
        />

        <TextField
          label="Message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          fullWidth
          required
          multiline
          minRows={10}
          sx={inputStyles}
        />

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            variant="contained"
            startIcon={
              sendingScope === "paid" ? undefined : <Send className="h-4 w-4" />
            }
            disabled={sending}
            sx={{
              backgroundColor: "#252525",
              textTransform: "none",
              fontWeight: 700,
              px: 3,
              py: 1.5,
              "&:hover": { backgroundColor: "#111" },
            }}
          >
            {sendingScope === "paid" ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              "Send to Paid Students"
            )}
          </Button>

          <Button
            type="button"
            variant="outlined"
            startIcon={
              sendingScope === "all" ? undefined : <Send className="h-4 w-4" />
            }
            disabled={sending}
            onClick={() => void sendGrowthEmail("all")}
            sx={{
              borderColor: "#252525",
              color: "#252525",
              textTransform: "none",
              fontWeight: 700,
              px: 3,
              py: 1.5,
              "&:hover": {
                borderColor: "#111",
                backgroundColor: "rgba(37,37,37,0.06)",
              },
            }}
          >
            {sendingScope === "all" ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              "Send to All Students"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
