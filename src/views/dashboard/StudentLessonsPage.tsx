"use client";

import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { Loader2, MessageSquarePlus } from "lucide-react";
import {
  EmptyState,
  WeekFolderCard,
} from "../../components/dashboard/DashboardCards";
import ShakaVideoPlayer from "../../components/dashboard/ShakaVideoPlayer";
import type { DashboardMonth } from "../../components/dashboard/types";
import { showError, showSuccess } from "../../lib/toast";

export default function StudentLessonsPage() {
  const [loading, setLoading] = useState(true);
  const [hasLessonAccess, setHasLessonAccess] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [accessStatus, setAccessStatus] = useState("");
  const [months, setMonths] = useState<DashboardMonth[]>([]);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDetails, setRequestDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadLessons() {
      try {
        const response = await fetch("/api/student/lessons");
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load lessons.");
        }

        setHasLessonAccess(Boolean(result.data.hasLessonAccess || result.data.paymentStatus));
        setPaymentAmount(result.data.payment?.amount ?? "");
        setAccessStatus(result.data.accessStatus ?? "");
        setMonths(result.data.months);
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not load lessons.");
      } finally {
        setLoading(false);
      }
    }

    loadLessons();
  }, []);

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await fetch("/api/student/lessons/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: requestTitle, details: requestDetails }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not submit request.");
      }
      showSuccess("Lesson request submitted.");
      setRequestOpen(false);
      setRequestTitle("");
      setRequestDetails("");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not submit request.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-105 place-items-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!hasLessonAccess) {
    return (
      <EmptyState
        title={accessStatus === "expired" ? "Your access has expired" : "Complete payment to unlock lessons"}
        description={
          accessStatus === "expired"
            ? `Your account is still active and your progress is saved. Pay ${paymentAmount || "for your selected plan"} to continue.`
            : `Pay ${paymentAmount || "for your selected plan"} to unlock program content.`
        }
      />
    );
  }

  const currentWeek =
    months.flatMap((month) => month.weeks).find((week) => week.videoCount > 0) ??
    months.flatMap((month) => month.weeks)[0];

  return (
    <div className="space-y-12 overflow-hidden">
      <div className="flex items-center justify-between gap-5">
        <div>
          <h1 className="text-2xl md:text-4xl font-bold">My Lessons</h1>
          <p className="mt-2 text-xs md:text-sm text-neutral">
            {currentWeek
              ? `Get ready for Week ${currentWeek.weekNumber}`
              : "Your week folders will appear here"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRequestOpen(true)}
          className="inline-flex items-center text-xs md:text-sm gap-3 rounded-[18px] bg-primary px-4 py-3 font-semibold text-white"
        >
          <MessageSquarePlus className="h-5 w-5" />
          Have a request?
        </button>
      </div>

      {/* Do not think we need this section for now, let's just show all months and weeks in one page. but dont remove it yet, we might need it later when we have more content and want to highlight the current week */}
      {/* {currentWeek ? (
        <section>
          <h2 className="mb-5 text-lg md:text-xl font-bold">Week {currentWeek.weekNumber} Folder</h2>
          <div className="max-w-60 sm:max-w-[320px]">
            <WeekFolderCard week={currentWeek} index={2} />
          </div>
        </section>
      ) : null} */}

      <section className="grid gap-5 rounded-[28px] border border-primary/15 bg-white-soft p-5 md:grid-cols-[minmax(0,1fr)_300px] md:p-6">
        <ShakaVideoPlayer src="https://www.youtube.com/watch?v=dQw4w9WgXcQ" />
        <div className="flex flex-col justify-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Start Here
          </p>
          <h2 className="mt-2 text-2xl font-bold text-primary">
            Welcome to Talento
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral">
            Watch this orientation before opening the module folders.
          </p>
        </div>
      </section>

      {months.map((month) => (
        <section key={month.id}>
          <h2 className="mb-6 text-lg md:text-xl font-bold">{month.title}</h2>
          {month.weeks.length ? (
            <div className="flex gap-5 overflow-x-auto pb-4 sm:gap-7">
              {month.weeks.map((week, index) => (
                <div key={week.id} className="w-57.5 shrink-0 sm:w-77.5">
                  <WeekFolderCard week={week} index={index + month.monthNumber} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No videos yet"
              description="Videos for this module will appear here once available."
            />
          )}
        </section>
      ))}

      <Dialog
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Request a lesson</DialogTitle>
        <form onSubmit={submitRequest}>
          <DialogContent className="space-y-4">
            <TextField
              label="Lesson topic"
              value={requestTitle}
              onChange={(event) => setRequestTitle(event.target.value)}
              fullWidth
              required
            />
            <TextField
              label="What should this lesson cover?"
              value={requestDetails}
              onChange={(event) => setRequestDetails(event.target.value)}
              fullWidth
              required
              multiline
              minRows={4}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button onClick={() => setRequestOpen(false)}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={submitting}
              sx={{ backgroundColor: "#252525", textTransform: "none" }}
            >
              {submitting ? "Submitting..." : "Submit request"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
