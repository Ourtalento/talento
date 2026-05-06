"use client";

import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import type { DashboardVideo, DashboardWeek } from "./types";

const folderImages = ["/folder1.png", "/folder2.png", "/folder3.png", "/folder4.png", "/folder5.png"];
const folderColors = ["#F6BE7F", "#B4F7B4", "#FFC9CF", "#F1F574", "#F8D77B"];

export function WeekFolderCard({
  week,
  index,
}: {
  week: DashboardWeek;
  index: number;
}) {
  const image = folderImages[index % folderImages.length];
  const color = folderColors[index % folderColors.length];

  return (
    <Link
      href={`/dashboard/lessons/week/${week.id}`}
      className="group relative block min-h-[220px] overflow-hidden rounded-[18px] border border-[#252525]/20 p-6 transition hover:-translate-y-1 hover:shadow-[0_18px_36px_rgba(37,37,37,0.12)]"
      style={{ backgroundColor: color }}
    >
      <Image
        src={image}
        alt=""
        width={280}
        height={170}
        className="pointer-events-none absolute inset-x-0 top-0 h-full w-full object-cover opacity-20"
      />
      <div className="relative z-10 flex h-full min-h-[170px] flex-col justify-end">
        <p className="mb-3 text-sm text-primary/80">Week {week.weekNumber}</p>
        <h3 className="max-w-[14rem] text-2xl font-bold leading-tight">
          {week.title}
        </h3>
        <p className="mt-4 text-sm font-medium">
          {week.videoCount} Videos & {week.taskCount} Task
          {week.taskCount === 1 ? "" : "s"}
        </p>
      </div>
    </Link>
  );
}

export function LessonVideoCard({
  video,
  onToggleStar,
}: {
  video: DashboardVideo;
  onToggleStar?: (video: DashboardVideo) => void;
}) {
  return (
    <article className="overflow-hidden rounded-[28px] border border-[#252525]/12 bg-white-soft p-3">
      <div className="relative overflow-hidden rounded-[22px] bg-[#d9d9d9]">
        {video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt=""
            className="aspect-video w-full object-cover"
          />
        ) : (
          <div className="aspect-video w-full bg-[linear-gradient(135deg,#d9d9d9,#bdb7ad)]" />
        )}
        <button
          type="button"
          onClick={() => onToggleStar?.(video)}
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-primary/55 text-white backdrop-blur"
          aria-label={video.isStarred ? "Unstar lesson" : "Star lesson"}
        >
          <Star
            className="h-4 w-4"
            fill={video.isStarred ? "currentColor" : "none"}
          />
        </button>
      </div>
      <div className="px-1 pb-2 pt-3">
        <h3 className="text-lg font-bold leading-tight">{video.title}</h3>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#d5d1cc]">
          <div className="h-full w-2/3 rounded-full bg-primary" />
        </div>
        <p className="mt-3 text-xs text-neutral">
          {video.weekTitle ?? "Talento Lesson"}
        </p>
      </div>
    </article>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-[24px] border border-[#252525]/15 bg-white-soft p-8 text-center">
      <h3 className="text-2xl font-bold">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-neutral">
        {description}
      </p>
    </div>
  );
}
