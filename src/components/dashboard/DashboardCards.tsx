"use client";

import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import type { DashboardVideo, DashboardWeek } from "./types";

const folderImages = [
  "/images/folders/9.svg",
  "/images/folders/8.svg",
  "/images/folders/10.svg",
  "/images/folders/7.svg",
  "/images/folders/6.svg",
  "/images/folders/5.svg",
  "/images/folders/4.svg",
  "/images/folders/13.svg",
  "/images/folders/2.svg",
  "/images/folders/15.svg",
  "/images/folders/1.svg",
  "/images/folders/14.svg",
  "/images/folders/3.svg",
  "/images/folders/12.svg",
  "/images/folders/11.svg",
];

export function WeekFolderCard({
  week,
  index,
}: {
  week: DashboardWeek;
  index: number;
}) {
  const folderIndex = Math.max(week.weekNumber - 1, index);
  const image = folderImages[folderIndex % folderImages.length];
  const taskLabel = `${week.taskCount} Task${week.taskCount === 1 ? "" : "s"}`;

  return (
    <Link
      href={`/dashboard/lessons/week/${week.id}`}
      className="group relative block aspect-280/211 w-full overflow-hidden rounded-[10px] transition hover:-translate-y-1 hover:drop-shadow-[0_18px_28px_rgba(37,37,37,0.16)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-4"
      aria-label={`Open Week ${week.weekNumber}: ${week.title}`}
    >
      <Image
        src={image}
        alt=""
        width={280}
        height={211}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        priority={index < 4}
      />
      <div className="relative z-10 flex h-full flex-col justify-end px-[8%] pb-[11%] pt-[24%] text-primary">
        <p className="mb-3 text-xs font-medium leading-none">
          Week {week.weekNumber}
        </p>
        <h3 className="max-w-56 text-base md:text-[clamp(1.05rem,7.5vw,1.3rem)] font-bold leading-[1.05]">
          {week.title}
        </h3>
        <p className="mt-2 text-xs md:text-sm font-medium leading-none">
          {week.videoCount} Videos & {taskLabel}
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
    <article className="overflow-hidden rounded-[28px] border border-primary/12 bg-white-soft p-3">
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
          {video.weekTitle ?? "Ourtalento Lesson"}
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
    <div className="rounded-3xl border border-primary/15 bg-white-soft p-8 text-center">
      <h3 className="text-base md:text-lg font-semibold">{title}</h3>
      <p className="mx-auto mt-2 text-xs md:text-sm max-w-xl leading-relaxed text-neutral">
        {description}
      </p>
    </div>
  );
}
