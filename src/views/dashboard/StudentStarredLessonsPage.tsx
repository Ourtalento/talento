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
import { EmptyState, LessonVideoCard } from "../../components/dashboard/DashboardCards";
import type { DashboardMonth, DashboardVideo } from "../../components/dashboard/types";
import { showError, showSuccess } from "../../lib/toast";

export default function StudentStarredLessonsPage() {
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState<DashboardVideo[]>([]);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDetails, setRequestDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadStarred() {
      try {
        const response = await fetch("/api/student/lessons");
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load starred lessons.");
        }
        const starred = (result.data.months as DashboardMonth[]).flatMap((month) =>
          month.weeks.flatMap((week) =>
            week.videos
              .filter((video) => video.isStarred)
              .map((video) => ({
                ...video,
                monthId: month.id,
                monthTitle: month.title,
                weekId: week.id,
                weekTitle: week.title,
              }))
          )
        );
        setVideos(starred);
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not load starred lessons.");
      } finally {
        setLoading(false);
      }
    }

    loadStarred();
  }, []);

  async function toggleStar(video: DashboardVideo) {
    setVideos((current) => current.filter((item) => item.id !== video.id));
    await fetch(`/api/student/videos/${video.id}/star`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isStarred: false }),
    }).catch(() => showError("Could not update starred lesson."));
  }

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

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between gap-5">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold">Starred Lessons</h1>
          <p className="mt-1 text-xs md:text-sm text-neutral">Your saved videos in one place.</p>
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
      {videos.length ? (
        <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map((video) => (
            <LessonVideoCard key={video.id} video={video} onToggleStar={toggleStar} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No starred lessons yet"
          description="Tap the star on a video to keep it here."
        />
      )}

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
