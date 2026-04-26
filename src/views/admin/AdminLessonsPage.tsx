"use client";

import { useEffect, useState } from "react";
import {
  Button,
  CircularProgress,
  MenuItem,
  TextField,
} from "@mui/material";
import type { DashboardMonth } from "../../components/dashboard/types";
import { showError, showSuccess } from "../../lib/toast";

const inputStyles = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#FFF7F0",
    borderRadius: "14px",
  },
};

export default function AdminLessonsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [months, setMonths] = useState<DashboardMonth[]>([]);
  const [monthForm, setMonthForm] = useState({ title: "", monthNumber: "" });
  const [weekForm, setWeekForm] = useState({
    monthId: "",
    title: "",
    weekNumber: "",
  });
  const [videoForm, setVideoForm] = useState({
    monthId: "",
    weekId: "",
    title: "",
    description: "",
    durationLabel: "",
    videoFile: null as File | null,
    thumbnailFile: null as File | null,
  });
  const [taskForm, setTaskForm] = useState({
    monthId: "",
    weekId: "",
    title: "",
    description: "",
    resourceUrl: "",
  });

  async function loadCourse() {
    try {
      const response = await fetch("/api/admin/course");
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not load course.");
      }
      setMonths(result.data.months);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not load course.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourse();
  }, []);

  async function postCourse(payload: Record<string, unknown>, success: string) {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/course", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not save course item.");
      }
      showSuccess(success);
      await loadCourse();
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not save course item.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteCourse(payload: Record<string, unknown>, success: string) {
    if (!window.confirm("Delete this item?")) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/course", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not delete item.");
      }
      showSuccess(success);
      await loadCourse();
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not delete item.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadVideo() {
    if (!videoForm.videoFile) {
      showError("Select a lesson video file.");
      return;
    }

    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("action", "create_video");
      payload.append("monthId", videoForm.monthId);
      payload.append("weekId", videoForm.weekId);
      payload.append("title", videoForm.title);
      payload.append("description", videoForm.description);
      payload.append("durationLabel", videoForm.durationLabel);
      payload.append("videoFile", videoForm.videoFile);
      if (videoForm.thumbnailFile) {
        payload.append("thumbnailFile", videoForm.thumbnailFile);
      }

      const response = await fetch("/api/admin/course", {
        method: "POST",
        body: payload,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not upload video.");
      }
      showSuccess("Video uploaded to Bunny.");
      setVideoForm({
        monthId: "",
        weekId: "",
        title: "",
        description: "",
        durationLabel: "",
        videoFile: null,
        thumbnailFile: null,
      });
      await loadCourse();
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not upload video.");
    } finally {
      setSaving(false);
    }
  }

  const selectedVideoMonth = months.find((month) => month.id === videoForm.monthId);
  const selectedTaskMonth = months.find((month) => month.id === taskForm.monthId);

  if (loading) {
    return (
      <div className="grid min-h-[420px] place-items-center">
        <CircularProgress />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Lessons
        </p>
        <h1 className="mt-3 text-4xl text-primary">Manage months, weeks, videos, and tasks</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
          Upload lesson videos and thumbnails directly to Bunny Storage. The
          generated Pull Zone CDN URLs are saved on each video record.
        </p>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            postCourse(
              {
                action: "create_month",
                title: monthForm.title,
                monthNumber: Number(monthForm.monthNumber),
              },
              "Month created."
            );
            setMonthForm({ title: "", monthNumber: "" });
          }}
          className="rounded-[28px] border-2 border-primary bg-white-soft p-6"
        >
          <h2 className="text-2xl font-bold">Create Month</h2>
          <div className="mt-5 grid gap-4">
            <TextField
              label="Month title"
              value={monthForm.title}
              onChange={(event) => setMonthForm({ ...monthForm, title: event.target.value })}
              required
              sx={inputStyles}
            />
            <TextField
              label="Month number"
              type="number"
              value={monthForm.monthNumber}
              onChange={(event) => setMonthForm({ ...monthForm, monthNumber: event.target.value })}
              required
              sx={inputStyles}
            />
            <Button type="submit" variant="contained" disabled={saving}>
              Add Month
            </Button>
          </div>
        </form>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            postCourse({ action: "create_week", ...weekForm }, "Week created.");
            setWeekForm({ monthId: "", title: "", weekNumber: "" });
          }}
          className="rounded-[28px] border-2 border-primary bg-white-soft p-6"
        >
          <h2 className="text-2xl font-bold">Create Week</h2>
          <div className="mt-5 grid gap-4">
            <TextField
              select
              label="Month"
              value={weekForm.monthId}
              onChange={(event) => setWeekForm({ ...weekForm, monthId: event.target.value })}
              required
              sx={inputStyles}
            >
              {months.map((month) => (
                <MenuItem key={month.id} value={month.id}>{month.title}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Week title"
              value={weekForm.title}
              onChange={(event) => setWeekForm({ ...weekForm, title: event.target.value })}
              required
              sx={inputStyles}
            />
            <TextField
              label="Week number"
              type="number"
              value={weekForm.weekNumber}
              onChange={(event) => setWeekForm({ ...weekForm, weekNumber: event.target.value })}
              required
              sx={inputStyles}
            />
            <Button type="submit" variant="contained" disabled={saving}>
              Add Week
            </Button>
          </div>
        </form>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            uploadVideo();
          }}
          className="rounded-[28px] border-2 border-primary bg-white-soft p-6"
        >
          <h2 className="text-2xl font-bold">Upload Video to Bunny</h2>
          <div className="mt-5 grid gap-4">
            <TextField
              select
              label="Month"
              value={videoForm.monthId}
              onChange={(event) => setVideoForm({ ...videoForm, monthId: event.target.value, weekId: "" })}
              required
              sx={inputStyles}
            >
              {months.map((month) => (
                <MenuItem key={month.id} value={month.id}>{month.title}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Week"
              value={videoForm.weekId}
              onChange={(event) => setVideoForm({ ...videoForm, weekId: event.target.value })}
              required
              sx={inputStyles}
            >
              {(selectedVideoMonth?.weeks ?? []).map((week) => (
                <MenuItem key={week.id} value={week.id}>{week.title}</MenuItem>
              ))}
            </TextField>
            <TextField label="Video title" value={videoForm.title} onChange={(event) => setVideoForm({ ...videoForm, title: event.target.value })} required sx={inputStyles} />
            <div className="rounded-[18px] border border-[#252525]/15 bg-[#FFF7F0] p-4">
              <p className="text-sm font-semibold text-primary">Lesson video file</p>
              <input
                type="file"
                accept="video/*"
                required
                className="mt-3 block w-full text-sm"
                onChange={(event) =>
                  setVideoForm({
                    ...videoForm,
                    videoFile: event.target.files?.[0] ?? null,
                  })
                }
              />
            </div>
            <div className="rounded-[18px] border border-[#252525]/15 bg-[#FFF7F0] p-4">
              <p className="text-sm font-semibold text-primary">Thumbnail image file</p>
              <input
                type="file"
                accept="image/*"
                className="mt-3 block w-full text-sm"
                onChange={(event) =>
                  setVideoForm({
                    ...videoForm,
                    thumbnailFile: event.target.files?.[0] ?? null,
                  })
                }
              />
            </div>
            <TextField label="Duration label" value={videoForm.durationLabel} onChange={(event) => setVideoForm({ ...videoForm, durationLabel: event.target.value })} sx={inputStyles} />
            <TextField label="Description" value={videoForm.description} onChange={(event) => setVideoForm({ ...videoForm, description: event.target.value })} multiline minRows={3} sx={inputStyles} />
            <Button type="submit" variant="contained" disabled={saving}>
              Add Video
            </Button>
          </div>
        </form>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            postCourse({ action: "create_task", ...taskForm }, "Task added.");
            setTaskForm({ monthId: "", weekId: "", title: "", description: "", resourceUrl: "" });
          }}
          className="rounded-[28px] border-2 border-primary bg-white-soft p-6"
        >
          <h2 className="text-2xl font-bold">Add Task</h2>
          <div className="mt-5 grid gap-4">
            <TextField
              select
              label="Month"
              value={taskForm.monthId}
              onChange={(event) => setTaskForm({ ...taskForm, monthId: event.target.value, weekId: "" })}
              required
              sx={inputStyles}
            >
              {months.map((month) => (
                <MenuItem key={month.id} value={month.id}>{month.title}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Week"
              value={taskForm.weekId}
              onChange={(event) => setTaskForm({ ...taskForm, weekId: event.target.value })}
              required
              sx={inputStyles}
            >
              {(selectedTaskMonth?.weeks ?? []).map((week) => (
                <MenuItem key={week.id} value={week.id}>{week.title}</MenuItem>
              ))}
            </TextField>
            <TextField label="Task title" value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} required sx={inputStyles} />
            <TextField label="Resource URL" value={taskForm.resourceUrl} onChange={(event) => setTaskForm({ ...taskForm, resourceUrl: event.target.value })} sx={inputStyles} />
            <TextField label="Description" value={taskForm.description} onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })} multiline minRows={4} sx={inputStyles} />
            <Button type="submit" variant="contained" disabled={saving}>
              Add Task
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-5">
        {months.map((month) => (
          <article key={month.id} className="rounded-[28px] border-2 border-primary bg-white-soft p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-neutral">Month {month.monthNumber}</p>
                <h2 className="text-3xl font-bold">{month.title}</h2>
              </div>
              <Button
                color="error"
                onClick={() => deleteCourse({ action: "delete_month", monthId: month.id }, "Month deleted.")}
              >
                Delete Month
              </Button>
            </div>
            <div className="mt-5 grid gap-4">
              {month.weeks.map((week) => (
                <div key={week.id} className="rounded-[20px] border border-[#252525]/15 p-5">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold">{week.title}</h3>
                      <p className="text-neutral">
                        {week.videoCount} videos, {week.taskCount} tasks
                      </p>
                    </div>
                    <Button
                      color="error"
                      onClick={() =>
                        deleteCourse(
                          { action: "delete_week", monthId: month.id, weekId: week.id },
                          "Week deleted."
                        )
                      }
                    >
                      Delete Week
                    </Button>
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div>
                      <p className="mb-2 text-sm font-semibold uppercase tracking-[0.14em] text-neutral">
                        Videos
                      </p>
                      {week.videos.length ? (
                        <div className="space-y-2">
                          {week.videos.map((video) => (
                            <div
                              key={video.id}
                              className="flex items-center justify-between gap-3 rounded-[14px] bg-[#FFF7F0] px-4 py-3"
                            >
                              <span className="font-semibold">{video.title}</span>
                              <Button
                                size="small"
                                color="error"
                                onClick={() =>
                                  deleteCourse(
                                    {
                                      action: "delete_video",
                                      monthId: month.id,
                                      weekId: week.id,
                                      videoId: video.id,
                                    },
                                    "Video deleted."
                                  )
                                }
                              >
                                Delete
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-neutral">No videos yet.</p>
                      )}
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-semibold uppercase tracking-[0.14em] text-neutral">
                        Tasks
                      </p>
                      {week.tasks.length ? (
                        <div className="space-y-2">
                          {week.tasks.map((task) => (
                            <div
                              key={task.id}
                              className="flex items-center justify-between gap-3 rounded-[14px] bg-[#FFF7F0] px-4 py-3"
                            >
                              <span className="font-semibold">{task.title}</span>
                              <Button
                                size="small"
                                color="error"
                                onClick={() =>
                                  deleteCourse(
                                    {
                                      action: "delete_task",
                                      monthId: month.id,
                                      weekId: week.id,
                                      taskId: task.id,
                                    },
                                    "Task deleted."
                                  )
                                }
                              >
                                Delete
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-neutral">No tasks yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
