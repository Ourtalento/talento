"use client";

import { useEffect, useState } from "react";
import {
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  TextField,
} from "@mui/material";
import {
  PortalFormSkeleton,
  PortalHeroSkeleton,
  PortalMediaListSkeleton,
} from "../../components/portal/PortalSkeletons";
import { PROGRAMS } from "../../lib/programs";
import { showError, showSuccess } from "../../lib/toast";

type LessonRecord = {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  programs: string[];
  isPublished: boolean;
  createdAt: string;
};

type UploadFormState = {
  title: string;
  description: string;
  programs: string[];
  file: File | null;
};

type EditFormState = {
  title: string;
  description: string;
  programs: string[];
  isPublished: string;
};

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

const emptyUploadForm: UploadFormState = {
  title: "",
  description: "",
  programs: ["core"],
  file: null,
};

export default function AdminLessonsPage() {
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [uploadForm, setUploadForm] = useState<UploadFormState>(emptyUploadForm);
  const [editingLesson, setEditingLesson] = useState<LessonRecord | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({
    title: "",
    description: "",
    programs: [],
    isPublished: "true",
  });

  async function loadLessons() {
    try {
      const response = await fetch("/api/admin/lessons");
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not load lessons.");
      }

      setLessons(result.data.lessons);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not load lessons.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLessons();
  }, []);

  function toggleProgram(selectedPrograms: string[], code: string) {
    if (selectedPrograms.includes(code)) {
      return selectedPrograms.filter((item) => item !== code);
    }

    return [...selectedPrograms, code];
  }

  async function uploadLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!uploadForm.file) {
      showError("Select a video file to upload.");
      return;
    }

    if (!uploadForm.programs.length) {
      showError("Select at least one program.");
      return;
    }

    setUploading(true);

    try {
      const payload = new FormData();
      payload.append("title", uploadForm.title);
      payload.append("description", uploadForm.description);
      payload.append("file", uploadForm.file);
      uploadForm.programs.forEach((program) => {
        payload.append("programs", program);
      });

      const response = await fetch("/api/admin/lessons", {
        method: "POST",
        body: payload,
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not upload lesson.");
      }

      showSuccess("Lesson uploaded.");
      setUploadForm(emptyUploadForm);
      setLoading(true);
      await loadLessons();
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not upload lesson.");
    } finally {
      setUploading(false);
    }
  }

  function openEditDialog(lesson: LessonRecord) {
    setEditingLesson(lesson);
    setEditForm({
      title: lesson.title,
      description: lesson.description,
      programs: lesson.programs,
      isPublished: String(lesson.isPublished),
    });
  }

  function closeEditDialog() {
    setEditingLesson(null);
    setEditForm({
      title: "",
      description: "",
      programs: [],
      isPublished: "true",
    });
  }

  async function saveLessonEdits(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingLesson) return;

    setSavingEdit(true);

    try {
      const response = await fetch(`/api/admin/lessons/${editingLesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editForm.title,
          description: editForm.description,
          programs: editForm.programs,
          isPublished: editForm.isPublished === "true",
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not update lesson.");
      }

      showSuccess("Lesson updated.");
      closeEditDialog();
      setLoading(true);
      await loadLessons();
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not update lesson.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteLesson(lesson: LessonRecord) {
    const confirmed = window.confirm(`Delete lesson "${lesson.title}"?`);
    if (!confirmed) return;

    setDeletingId(lesson.id);

    try {
      const response = await fetch(`/api/admin/lessons/${lesson.id}`, {
        method: "DELETE",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not delete lesson.");
      }

      showSuccess("Lesson deleted.");
      setLessons((current) => current.filter((item) => item.id !== lesson.id));
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not delete lesson.");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PortalHeroSkeleton />
        <PortalFormSkeleton fieldCount={2} includeTextarea />
        <PortalMediaListSkeleton count={2} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Lessons
        </p>
        <h1 className="mt-3 text-4xl text-primary">Upload and manage videos</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
          Upload lesson videos to Cloudinary, assign them to one or more
          programs, and control whether each lesson is visible to paid students.
        </p>
      </section>

      <form
        onSubmit={uploadLesson}
        className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <TextField
              label="Lesson Title"
              value={uploadForm.title}
              onChange={(event) =>
                setUploadForm((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
              fullWidth
              sx={inputStyles}
            />

            <TextField
              label="Description"
              value={uploadForm.description}
              onChange={(event) =>
                setUploadForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              fullWidth
              multiline
              minRows={5}
              sx={inputStyles}
            />
          </div>

          <div className="border-2 border-[rgba(37,37,37,0.15)] bg-[#FFF7F0] p-5">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
              Assign Programs
            </p>
            <div className="mt-4 grid gap-2">
              {PROGRAMS.map((program) => (
                <FormControlLabel
                  key={program.code}
                  control={
                    <Checkbox
                      checked={uploadForm.programs.includes(program.code)}
                      onChange={() =>
                        setUploadForm((current) => ({
                          ...current,
                          programs: toggleProgram(current.programs, program.code),
                        }))
                      }
                    />
                  }
                  label={program.label}
                />
              ))}
            </div>

            <div className="mt-5">
              <p className="text-sm font-semibold text-primary">Video File</p>
              <input
                type="file"
                accept="video/*"
                className="mt-3 block w-full text-sm"
                onChange={(event) =>
                  setUploadForm((current) => ({
                    ...current,
                    file: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </div>
          </div>
        </div>

        <Button
          type="submit"
          variant="contained"
          disabled={uploading}
          sx={{
            mt: 4,
            backgroundColor: "#252525",
            textTransform: "none",
            fontWeight: 600,
            px: 4,
            py: 1.75,
            "&:hover": { backgroundColor: "#111" },
          }}
        >
          {uploading ? (
            <CircularProgress size={22} color="inherit" />
          ) : (
            "Upload Lesson"
          )}
        </Button>
      </form>

      <section className="grid gap-6 xl:grid-cols-2">
        {lessons.map((lesson) => (
          <article
            key={lesson.id}
            className="overflow-hidden border-2 border-primary bg-white-soft shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]"
          >
            <video controls className="h-72 w-full bg-black" src={lesson.videoUrl} />
            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-3xl text-primary">{lesson.title}</h2>
                  <p className="mt-2 text-sm text-[rgba(37,37,37,0.6)]">
                    {new Date(lesson.createdAt).toLocaleDateString("en-NG")}
                  </p>
                </div>
                <span
                  className={[
                    "border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em]",
                    lesson.isPublished
                      ? "border-primary bg-primary text-white"
                      : "border-primary text-primary",
                  ].join(" ")}
                >
                  {lesson.isPublished ? "Published" : "Draft"}
                </span>
              </div>

              <p className="text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
                {lesson.description || "No description provided yet."}
              </p>

              <div className="flex flex-wrap gap-2">
                {lesson.programs.map((programCode) => {
                  const program = PROGRAMS.find((item) => item.code === programCode);

                  return (
                    <span
                      key={`${lesson.id}-${programCode}`}
                      className="border border-primary px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary"
                    >
                      {program?.name ?? programCode}
                    </span>
                  );
                })}
              </div>

              <div className="flex gap-3">
                <Button onClick={() => openEditDialog(lesson)}>Edit</Button>
                <Button
                  color="error"
                  disabled={deletingId === lesson.id}
                  onClick={() => deleteLesson(lesson)}
                >
                  Delete
                </Button>
              </div>
            </div>
          </article>
        ))}
      </section>

      <Dialog
        open={Boolean(editingLesson)}
        onClose={closeEditDialog}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Edit Lesson</DialogTitle>
        <form onSubmit={saveLessonEdits}>
          <DialogContent dividers>
            <TextField
              label="Lesson Title"
              value={editForm.title}
              onChange={(event) =>
                setEditForm((current) => ({ ...current, title: event.target.value }))
              }
              fullWidth
              sx={inputStyles}
            />
            <TextField
              label="Description"
              value={editForm.description}
              onChange={(event) =>
                setEditForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              fullWidth
              multiline
              minRows={5}
              sx={inputStyles}
            />
            <div className="mt-4 grid gap-2">
              {PROGRAMS.map((program) => (
                <FormControlLabel
                  key={`edit-${program.code}`}
                  control={
                    <Checkbox
                      checked={editForm.programs.includes(program.code)}
                      onChange={() =>
                        setEditForm((current) => ({
                          ...current,
                          programs: toggleProgram(current.programs, program.code),
                        }))
                      }
                    />
                  }
                  label={program.name}
                />
              ))}
            </div>
            <TextField
              select
              label="Published"
              value={editForm.isPublished}
              onChange={(event) =>
                setEditForm((current) => ({
                  ...current,
                  isPublished: event.target.value,
                }))
              }
              fullWidth
              sx={inputStyles}
            >
              <MenuItem value="true">Yes</MenuItem>
              <MenuItem value="false">No</MenuItem>
            </TextField>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={closeEditDialog}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={savingEdit}
              sx={{
                backgroundColor: "#252525",
                textTransform: "none",
                fontWeight: 600,
                "&:hover": { backgroundColor: "#111" },
              }}
            >
              {savingEdit ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
