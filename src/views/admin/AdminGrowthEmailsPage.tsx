"use client";

import { useState } from "react";
import {
  Button,
  CircularProgress,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material";
import { Send } from "lucide-react";
import { showError, showSuccess } from "../../lib/toast";

type RecipientScope = "all" | "paid" | "unpaid" | "single";

const AUDIENCES: {
  value: RecipientScope;
  label: string;
  description: string;
  successLabel: string;
}[] = [
  {
    value: "all",
    label: "All students",
    description: "Every student account, paid or unpaid.",
    successLabel: "all student users",
  },
  {
    value: "paid",
    label: "Paid students",
    description: "Students whose paid access is currently active.",
    successLabel: "active paid students",
  },
  {
    value: "unpaid",
    label: "Unpaid students",
    description: "Students who have not paid or whose access has expired.",
    successLabel: "unpaid students",
  },
  {
    value: "single",
    label: "Single email",
    description: "Send to one email address. Useful for testing before a bulk send.",
    successLabel: "recipient",
  },
];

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
  const [sending, setSending] = useState(false);
  const [recipientScope, setRecipientScope] = useState<RecipientScope>("paid");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const audience = AUDIENCES.find((item) => item.value === recipientScope) ?? AUDIENCES[1];
  const isSingle = recipientScope === "single";

  async function sendGrowthEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!subject.trim() || !message.trim()) {
      showError("Subject and message are required.");
      return;
    }

    if (isSingle && !recipientEmail.trim()) {
      showError("Enter the recipient's email address.");
      return;
    }

    if (!isSingle) {
      const confirmed = window.confirm(
        `Send "${subject.trim()}" to ${audience.label.toLowerCase()}?`
      );
      if (!confirmed) return;
    }

    setSending(true);

    try {
      const response = await fetch("/api/admin/growth-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          message,
          recipientScope,
          recipientEmail: isSingle ? recipientEmail : undefined,
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not send growth email.");
      }

      if (isSingle) {
        if (result.data.failed) {
          throw new Error(`Could not send newsletter to ${recipientEmail.trim()}.`);
        }
        // Keep the draft so the admin can review the test email, then bulk send it.
        showSuccess(`Newsletter sent to ${recipientEmail.trim()}.`);
        return;
      }

      showSuccess(
        `Newsletter sent to ${result.data.sent} of ${result.data.attempted} ${audience.successLabel}.`
      );
      setSubject("");
      setMessage("");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not send newsletter.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Growth Emails
        </p>
        <h1 className="mt-3 text-4xl text-primary">Send growth newsletter</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
          Send growth newsletters through the Ourtalento email template and the SMTP_GROWTH mail channel.
        </p>
      </section>

      <form
        onSubmit={sendGrowthEmail}
        className="space-y-5 border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.08)] sm:p-8"
      >
        <fieldset>
          <legend className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Recipients
          </legend>
          <RadioGroup
            value={recipientScope}
            onChange={(event) => setRecipientScope(event.target.value as RecipientScope)}
            className="mt-3 grid gap-3 sm:grid-cols-2"
          >
            {AUDIENCES.map((item) => (
              <FormControlLabel
                key={item.value}
                value={item.value}
                control={<Radio sx={{ "&.Mui-checked": { color: "#252525" } }} />}
                disabled={sending}
                sx={{
                  m: 0,
                  alignItems: "flex-start",
                  border: "2px solid",
                  borderColor: recipientScope === item.value ? "#252525" : "rgba(37,37,37,0.12)",
                  borderRadius: "10px",
                  backgroundColor: "#FFF7F0",
                  p: 1.5,
                }}
                label={
                  <span className="block pt-2">
                    <span className="block font-semibold text-primary">{item.label}</span>
                    <span className="mt-1 block text-sm text-[rgba(37,37,37,0.68)]">
                      {item.description}
                    </span>
                  </span>
                }
              />
            ))}
          </RadioGroup>
        </fieldset>

        {isSingle ? (
          <TextField
            label="Recipient email"
            type="email"
            value={recipientEmail}
            onChange={(event) => setRecipientEmail(event.target.value)}
            fullWidth
            required
            sx={inputStyles}
          />
        ) : null}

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

        <Button
          type="submit"
          variant="contained"
          startIcon={sending ? undefined : <Send className="h-4 w-4" />}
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
          {sending ? (
            <CircularProgress size={20} color="inherit" />
          ) : isSingle ? (
            "Send to Email"
          ) : (
            `Send to ${audience.label}`
          )}
        </Button>
      </form>
    </div>
  );
}
