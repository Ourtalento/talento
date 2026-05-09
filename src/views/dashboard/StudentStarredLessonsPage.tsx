"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { EmptyState, LessonVideoCard } from "../../components/dashboard/DashboardCards";
import type { DashboardMonth, DashboardVideo } from "../../components/dashboard/types";
import { showError } from "../../lib/toast";

export default function StudentStarredLessonsPage() {
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState<DashboardVideo[]>([]);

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

  if (loading) {
    return (
      <div className="grid min-h-105 place-items-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-3xl md:text-4xl font-bold">Starred Lessons</h1>
        <p className="mt-1 text-xs md:text-sm text-neutral">Your saved videos in one place.</p>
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
    </div>
  );
}
