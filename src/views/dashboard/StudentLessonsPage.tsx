"use client";

import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import {
  PortalHeroSkeleton,
  PortalMediaListSkeleton,
  PortalPanelGridSkeleton,
} from "../../components/portal/PortalSkeletons";
import { showError } from "../../lib/toast";

type Lesson = {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  createdAt: string;
};

type LockedPayment = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  amount: string;
  programName: string;
  whatsappLink: string;
};

export default function StudentLessonsPage() {
  const [loading, setLoading] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState(false);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [payment, setPayment] = useState<LockedPayment | null>(null);
  const [openModal, setOpenModal] = useState(false);

  useEffect(() => {
    async function loadLessons() {
      try {
        const response = await fetch("/api/student/lessons");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load lessons.");
        }

        setPaymentStatus(result.data.paymentStatus);
        setLessons(result.data.lessons);
        setPayment(result.data.payment);
      } catch (error) {
        console.error(error);
        showError(error instanceof Error ? error.message : "Could not load lessons.");
      } finally {
        setLoading(false);
      }
    }

    loadLessons();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PortalHeroSkeleton />
        <PortalPanelGridSkeleton count={1} columnsClassName="grid-cols-1" />
        <PortalMediaListSkeleton count={2} />
      </div>
    );
  }

  if (!paymentStatus) {
    return (
      <>
        <div className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Payment Required
          </p>
          <h1 className="mt-4 text-4xl text-primary">
            Your lessons will unlock after payment is confirmed.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
            Your chosen program has been recorded. Make payment first, then send
            proof on WhatsApp so the admin can confirm and unlock your lessons.
          </p>

          <Button
            onClick={() => setOpenModal(true)}
            variant="contained"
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
            Make Payment
          </Button>
        </div>

        <Dialog open={openModal} onClose={() => setOpenModal(false)} fullWidth>
          <DialogTitle>Payment Instructions</DialogTitle>
          <DialogContent>
            <div className="space-y-4 pt-2 text-[rgba(37,37,37,0.75)]">
              <p>
                <strong>Program:</strong> {payment?.programName}
              </p>
              <p>
                <strong>Amount:</strong> {payment?.amount}
              </p>
              <p>
                <strong>Bank:</strong> {payment?.bankName}
              </p>
              <p>
                <strong>Account Name:</strong> {payment?.accountName}
              </p>
              <p>
                <strong>Account Number:</strong> {payment?.accountNumber}
              </p>
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button onClick={() => setOpenModal(false)}>Close</Button>
            <Button
              component="a"
              href={payment?.whatsappLink}
              target="_blank"
              rel="noreferrer"
              variant="contained"
              sx={{
                backgroundColor: "#252525",
                textTransform: "none",
                fontWeight: 600,
                "&:hover": { backgroundColor: "#111" },
              }}
            >
              Send Proof On WhatsApp
            </Button>
          </DialogActions>
        </Dialog>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Lessons
        </p>
        <h1 className="mt-4 text-4xl text-primary">Your learning library</h1>
      </div>

      <div className="grid gap-6">
        {lessons.map((lesson) => (
          <article
            key={lesson.id}
            className="overflow-hidden border-2 border-primary bg-white-soft shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]"
          >
            <video controls className="h-90 w-full bg-black" src={lesson.videoUrl} />
            <div className="p-6">
              <h2 className="text-3xl text-primary">{lesson.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
                {lesson.description}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
