"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Clock, Loader2, Lock, Video } from "lucide-react";
import { EmptyState } from "../../components/dashboard/DashboardCards";
import { PROGRAM_MAP } from "../../lib/programs";
import { showError } from "../../lib/toast";

type LiveClass = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  meetingUrl: string;
  bookingUrl: string;
  accessPrograms: string[];
  hasAccess: boolean;
};

export default function StudentLiveClassesPage() {
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [userProgram, setUserProgram] = useState("");

  useEffect(() => {
    async function loadClasses() {
      try {
        const response = await fetch("/api/student/live-classes");
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load live classes.");
        }
        setClasses(result.data.classes);
        setUserProgram(result.data.userProgram);
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not load live classes.");
      } finally {
        setLoading(false);
      }
    }

    loadClasses();
  }, []);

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
        <h1 className="text-3xl md:text-4xl font-bold">Live Classes</h1>
        <p className="mt-1 text-xs md:text-sm text-neutral">
          Your tier: {PROGRAM_MAP[userProgram as keyof typeof PROGRAM_MAP]?.name ?? userProgram}
        </p>
      </div>

      {classes.length ? (
        <div className="grid gap-5 xl:grid-cols-2">
          {classes.map((liveClass) => {
            const startsAt = new Date(liveClass.startsAt);
            return (
              <article
                key={liveClass.id}
                className="rounded-[28px] border border-primary/15 bg-white-soft p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-white">
                    {liveClass.hasAccess ? <Video className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  </div>
                  <span className="rounded-full bg-[#ededed] px-3 py-1 text-sm font-semibold">
                    {liveClass.hasAccess ? "Access unlocked" : "Paid plan required"}
                  </span>
                </div>
                <h2 className="mt-6 text-2xl font-bold">{liveClass.title}</h2>
                <p className="mt-2 text-neutral">{liveClass.description}</p>
                <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold text-neutral">
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" />
                    {startsAt.toLocaleDateString("en-NG")}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    {startsAt.toLocaleTimeString("en-NG", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <a
                  href={liveClass.hasAccess ? liveClass.meetingUrl : liveClass.bookingUrl || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex rounded-[14px] bg-primary px-5 py-3 font-semibold text-white"
                >
                  {liveClass.hasAccess ? "Join Class" : "Book Access"}
                </a>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No live classes scheduled"
          description="Live classes assigned to your program tier will appear here."
        />
      )}
    </div>
  );
}
