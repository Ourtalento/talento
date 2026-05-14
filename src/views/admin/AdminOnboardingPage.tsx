"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { Download, Loader2 } from "lucide-react";
import { showError, showSuccess } from "../../lib/toast";

type ApplicationRecord = {
  id: string;
  status: "submitted" | "approved" | "rejected";
  student: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    country: string;
    state: string;
  } | null;
  personal: Record<string, string>;
  academic: Record<string, string>;
  direction: Record<string, string>;
  commitment: Record<string, string>;
  future: { confirmations?: string[] } & Record<string, string | string[] | undefined>;
  createdAt: string;
  reviewedAt: string | null;
};

const sectionLabels: Record<string, Record<string, string>> = {
  personal: {
    fullName: "Full name",
    age: "Age",
    gender: "Gender",
    email: "Active email",
    whatsapp: "WhatsApp",
    stateOfOrigin: "State of origin",
    city: "City",
    heardAbout: "Heard about us",
  },
  academic: {
    institution: "Institution",
    courseOfStudy: "Course of study",
    currentLevel: "Current level",
    graduationYear: "Graduation year",
    schoolStatus: "School status",
  },
  direction: {
    clarityScore: "Clarity score",
    currentLifeDescription: "Current life description",
    helpAdvice: "Help/advice area",
    developmentArea: "Development area",
    stoppedBuilding: "Stopped building",
  },
  commitment: {
    whyCore: "Why Core",
    hoursPerWeek: "Hours per week",
    accountabilityMeaning: "Accountability meaning",
    inconsistencyReason: "Inconsistency reason",
    internetAccess: "Internet access",
  },
  future: {
    threeYearLife: "Life in three years",
    underestimatedTrait: "Underestimated trait",
    extraContext: "Extra context",
    confirmations: "Confirmations",
  },
};

function formatDate(value: string | null) {
  if (!value) return "N/A";
  return new Date(value).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminOnboardingPage() {
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [selected, setSelected] = useState<ApplicationRecord | null>(null);

  const submittedCount = useMemo(
    () => applications.filter((item) => item.status === "submitted").length,
    [applications]
  );

  async function loadApplications() {
    try {
      const response = await fetch("/api/admin/onboarding");
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not load applications.");
      }
      setApplications(result.data.applications);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not load applications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApplications();
  }, []);

  async function updateStatus(application: ApplicationRecord, status: "approved" | "rejected") {
    setSavingId(application.id);
    try {
      const response = await fetch(`/api/admin/onboarding/${application.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not update application.");
      }
      showSuccess(status === "approved" ? "Application accepted." : "Application rejected.");
      setApplications((current) =>
        current.map((item) =>
          item.id === application.id ? { ...item, status, reviewedAt: new Date().toISOString() } : item
        )
      );
      setSelected((current) =>
        current?.id === application.id
          ? { ...current, status, reviewedAt: new Date().toISOString() }
          : current
      );
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not update application.");
    } finally {
      setSavingId(null);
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
    <div className="space-y-6">
      <section className="flex flex-col gap-4 border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Core Applications
          </p>
          <h1 className="mt-3 text-4xl text-primary">Review onboarding submissions</h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
            Onboarding is currently paused. Existing submissions remain available for review and export.
          </p>
        </div>

        <Button
          href="/api/admin/onboarding?export=csv"
          variant="contained"
          startIcon={<Download className="h-4 w-4" />}
          sx={{ backgroundColor: "#252525", textTransform: "none", fontWeight: 600, px: 3, py: 1.5 }}
        >
          Export CSV
        </Button>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">Total</p>
          <p className="mt-3 text-3xl text-primary">{applications.length}</p>
        </div>
        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">Pending Review</p>
          <p className="mt-3 text-3xl text-primary">{submittedCount}</p>
        </div>
        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">Accepted</p>
          <p className="mt-3 text-3xl text-primary">{applications.filter((item) => item.status === "approved").length}</p>
        </div>
      </section>

      <section className="overflow-hidden border-2 border-primary bg-white-soft shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]">
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>State</TableCell>
                <TableCell>Level</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Submitted</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {applications.map((application) => (
                <TableRow key={application.id} hover>
                  <TableCell>
                    <p className="font-semibold text-primary">
                      {application.student
                        ? `${application.student.firstName} ${application.student.lastName}`
                        : application.personal.fullName}
                    </p>
                    <p className="text-xs text-neutral">{application.student?.email ?? application.personal.email}</p>
                  </TableCell>
                  <TableCell>{application.personal.stateOfOrigin}</TableCell>
                  <TableCell>{application.academic.currentLevel}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={application.status}
                      color={
                        application.status === "approved"
                          ? "success"
                          : application.status === "rejected"
                            ? "error"
                            : "warning"
                      }
                    />
                  </TableCell>
                  <TableCell>{formatDate(application.createdAt)}</TableCell>
                  <TableCell align="right">
                    <div className="flex justify-end gap-2">
                      <Button size="small" onClick={() => setSelected(application)}>View</Button>
                      <Button size="small" disabled={savingId === application.id || application.status === "approved"} onClick={() => updateStatus(application, "approved")}>Accept</Button>
                      <Button size="small" color="error" disabled={savingId === application.id || application.status === "rejected"} onClick={() => updateStatus(application, "rejected")}>Reject</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </section>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="md">
        <DialogTitle>Application Details</DialogTitle>
        <DialogContent dividers>
          {selected ? (
            <div className="space-y-7">
              {(["personal", "academic", "direction", "commitment", "future"] as const).map((section) => (
                <section key={section}>
                  <h3 className="mb-3 text-xl font-bold capitalize text-primary">{section}</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {Object.entries(selected[section]).map(([key, value]) => (
                      <div key={key} className="rounded-2xl bg-[#F4F0ED] p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral">
                          {sectionLabels[section][key] ?? key}
                        </p>
                        <p className="mt-2 whitespace-pre-line text-sm font-semibold text-primary">
                          {Array.isArray(value) ? value.join("\n") : value || "N/A"}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setSelected(null)}>Close</Button>
          {selected ? (
            <>
              <Button disabled={savingId === selected.id || selected.status === "approved"} onClick={() => updateStatus(selected, "approved")}>
                {savingId === selected.id ? <CircularProgress size={18} /> : "Accept"}
              </Button>
              <Button color="error" disabled={savingId === selected.id || selected.status === "rejected"} onClick={() => updateStatus(selected, "rejected")}>
                Reject
              </Button>
            </>
          ) : null}
        </DialogActions>
      </Dialog>
    </div>
  );
}
