"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Circle, Loader2, Star } from "lucide-react";
import ShakaVideoPlayer from "../../components/dashboard/ShakaVideoPlayer";
import type { DashboardTask, DashboardVideo, DashboardWeek } from "../../components/dashboard/types";
import { EmptyState } from "../../components/dashboard/DashboardCards";
import { showError } from "../../lib/toast";

type WeekPayload = {
  month: { id: string; title: string; monthNumber: number };
  week: DashboardWeek;
};

export default function StudentWeekDetailPage({ weekId }: { weekId: string }) {
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<WeekPayload | null>(null);
  const [activeVideo, setActiveVideo] = useState<DashboardVideo | null>(null);

  useEffect(() => {
    async function loadWeek() {
      try {
        const response = await fetch(`/api/student/lessons/week/${weekId}`);
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load week.");
        }
        setPayload(result.data);
        setActiveVideo(result.data.week.videos[0] ?? null);
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not load week.");
      } finally {
        setLoading(false);
      }
    }

    loadWeek();
  }, [weekId]);

  async function toggleStar(video: DashboardVideo) {
    const next = !video.isStarred;
    setPayload((current) =>
      current
        ? {
            ...current,
            week: {
              ...current.week,
              videos: current.week.videos.map((item) =>
                item.id === video.id ? { ...item, isStarred: next } : item
              ),
            },
          }
        : current
    );
    setActiveVideo((current) =>
      current?.id === video.id ? { ...current, isStarred: next } : current
    );

    try {
      await fetch(`/api/student/videos/${video.id}/star`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isStarred: next }),
      });
    } catch {
      showError("Could not update starred lesson.");
    }
  }

  async function toggleTask(task: DashboardTask) {
    const next = !task.completed;
    setPayload((current) =>
      current
        ? {
            ...current,
            week: {
              ...current.week,
              tasks: current.week.tasks.map((item) =>
                item.id === task.id ? { ...item, completed: next } : item
              ),
            },
          }
        : current
    );
    try {
      await fetch(`/api/student/tasks/${task.id}/complete`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: next }),
      });
    } catch {
      showError("Could not update task.");
    }
  }

  function saveProgress(seconds: number) {
    if (!activeVideo || Math.round(seconds) % 15 !== 0) return;
    fetch(`/api/student/videos/${activeVideo.id}/progress`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progressSeconds: seconds }),
    }).catch(() => {});
  }

  if (loading) {
    return (
      <div className="grid min-h-[420px] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!payload) {
    return (
      <EmptyState
        title="Week not found"
        description="This week may have been moved or unpublished by the admin."
      />
    );
  }

  return (
    <div className="space-y-8">
      <Link href="/dashboard/lessons" className="inline-flex items-center gap-2 font-semibold">
        <ArrowLeft className="h-4 w-4" />
        Back to lessons
      </Link>

      <div>
        <p className="text-neutral">{payload.month.title}</p>
        <h1 className="mt-2 text-4xl font-bold">{payload.week.title}</h1>
        <p className="mt-2 max-w-2xl text-neutral">{payload.week.description}</p>
      </div>

      {activeVideo ? (
        <section className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <ShakaVideoPlayer
              src={activeVideo.bunnyCdnUrl}
              poster={activeVideo.thumbnailUrl}
              onProgress={saveProgress}
            />
            <div className="mt-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">{activeVideo.title}</h2>
                <p className="mt-2 text-neutral">{activeVideo.description}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleStar(activeVideo)}
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-white"
                aria-label="Star video"
              >
                <Star
                  className="h-5 w-5"
                  fill={activeVideo.isStarred ? "currentColor" : "none"}
                />
              </button>
            </div>
          </div>

          <aside className="space-y-4">
            <h2 className="text-xl font-bold">Videos</h2>
            {payload.week.videos.map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => setActiveVideo(video)}
                className={[
                  "w-full rounded-[18px] border p-4 text-left",
                  activeVideo.id === video.id
                    ? "border-primary bg-primary text-white"
                    : "border-[#252525]/15 bg-white-soft",
                ].join(" ")}
              >
                <p className="font-bold">{video.title}</p>
                <p className="mt-1 text-sm opacity-75">{video.durationLabel || "Video lesson"}</p>
              </button>
            ))}
          </aside>
        </section>
      ) : (
        <EmptyState
          title="No videos in this week yet"
          description="The admin can add Bunny CDN video URLs to this week."
        />
      )}

      <section>
        <h2 className="mb-4 text-2xl font-bold">Tasks</h2>
        {payload.week.tasks.length ? (
          <div className="grid gap-4">
            {payload.week.tasks.map((task) => (
              <article
                key={task.id}
                className="flex items-start gap-4 rounded-[22px] border border-[#252525]/15 bg-white-soft p-5"
              >
                <button
                  type="button"
                  onClick={() => toggleTask(task)}
                  className="mt-1 text-primary"
                  aria-label="Toggle task completion"
                >
                  {task.completed ? (
                    <CheckCircle2 className="h-6 w-6" />
                  ) : (
                    <Circle className="h-6 w-6" />
                  )}
                </button>
                <div>
                  <h3 className="text-xl font-bold">{task.title}</h3>
                  <p className="mt-1 text-neutral">{task.description}</p>
                  {task.resourceUrl ? (
                    <a
                      href={task.resourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-block font-semibold underline"
                    >
                      Open task resource
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No tasks yet"
            description="Tasks uploaded by the admin will appear here."
          />
        )}
      </section>
    </div>
  );
}
