import { LessonMonth, LessonProgress, TaskProgress } from "../models/Lesson";

type SerializedVideoSource = {
  _id: { toString: () => string };
  title: string;
  description?: string;
  bunnyCdnUrl: string;
  thumbnailUrl?: string;
  durationLabel?: string;
  order?: number;
  isPublished?: boolean;
};

type SerializedTaskSource = {
  _id: { toString: () => string };
  title: string;
  description?: string;
  resourceUrl?: string;
  order?: number;
};

type SerializedWeekSource = {
  _id: { toString: () => string };
  title: string;
  description?: string;
  weekNumber: number;
  videos?: SerializedVideoSource[];
  tasks?: SerializedTaskSource[];
  isPublished?: boolean;
};

type SerializedMonthSource = {
  _id: { toString: () => string };
  title: string;
  description?: string;
  monthNumber: number;
  weeks?: SerializedWeekSource[];
};

const DEFAULT_MONTHS = [
  "Identity & Self Awareness",
  "Skills & Income Systems",
  "Execution & Accountability",
  "Influence & Leadership",
];

export async function ensureDefaultLessonMonths() {
  const count = await LessonMonth.countDocuments();
  if (count > 0) return;

  await LessonMonth.insertMany(
    DEFAULT_MONTHS.map((title, index) => ({
      title: `Module ${index + 1}: ${title}`,
      description: "",
      monthNumber: index + 1,
      weeks: [],
      isPublished: true,
    }))
  );
}

export function serializeWeek(week: SerializedWeekSource) {
  const videos = (week.videos ?? []).filter((video) => video.isPublished);
  const tasks = week.tasks ?? [];

  return {
    id: week._id.toString(),
    title: week.title,
    description: week.description ?? "",
    weekNumber: week.weekNumber,
    videoCount: videos.length,
    taskCount: tasks.length,
    videos: videos.map((video) => ({
      id: video._id.toString(),
      title: video.title,
      description: video.description ?? "",
      bunnyCdnUrl: video.bunnyCdnUrl,
      thumbnailUrl: video.thumbnailUrl ?? "",
      durationLabel: video.durationLabel ?? "",
      order: video.order ?? 0,
    })),
    tasks: tasks.map((task) => ({
      id: task._id.toString(),
      title: task.title,
      description: task.description ?? "",
      resourceUrl: task.resourceUrl ?? "",
      order: task.order ?? 0,
    })),
  };
}

export function serializeMonth(month: SerializedMonthSource) {
  return {
    id: month._id.toString(),
    title: month.title.replace(/^Month\s+(\d+)/i, "Module $1"),
    description: month.description ?? "",
    monthNumber: month.monthNumber,
    weeks: (month.weeks ?? [])
      .filter((week) => week.isPublished)
      .sort((a, b) => a.weekNumber - b.weekNumber)
      .map(serializeWeek),
  };
}

export async function getStudentVideoProgress(userId: string) {
  const progress = await LessonProgress.find({ userId });
  return new Map(
    progress.map((item) => [
      item.videoId,
      {
        isStarred: item.isStarred,
        lastWatchedAt: item.lastWatchedAt,
        progressSeconds: item.progressSeconds,
      },
    ])
  );
}

export async function getStudentTaskProgress(userId: string) {
  const progress = await TaskProgress.find({ userId });
  return new Map(progress.map((item) => [item.taskId, item.completed]));
}

export function findVideoById(
  months: SerializedMonthSource[],
  videoId: string
) {
  for (const month of months) {
    for (const week of month.weeks ?? []) {
      const video = (week.videos ?? []).find(
        (item) => item._id.toString() === videoId
      );
      if (video) return { month, week, video };
    }
  }

  return null;
}

export function findTaskById(months: SerializedMonthSource[], taskId: string) {
  for (const month of months) {
    for (const week of month.weeks ?? []) {
      const task = (week.tasks ?? []).find(
        (item) => item._id.toString() === taskId
      );
      if (task) return { month, week, task };
    }
  }

  return null;
}
