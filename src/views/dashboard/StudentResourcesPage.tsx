"use client";

import { useEffect, useState } from "react";
import { Download, ExternalLink, FileText, Link as LinkIcon, Loader2 } from "lucide-react";
import { EmptyState } from "../../components/dashboard/DashboardCards";
import EventsSliderSection from "../../components/Home/EventsSliderSection";
import { showError } from "../../lib/toast";

type Resource = {
  id: string;
  title: string;
  description: string;
  type: "pdf" | "download" | "link" | "material";
  url: string;
};

const iconMap = {
  pdf: FileText,
  download: Download,
  link: LinkIcon,
  material: FileText,
};

export default function StudentResourcesPage() {
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<Resource[]>([]);

  useEffect(() => {
    async function loadResources() {
      try {
        const response = await fetch("/api/student/resources");
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load resources.");
        }
        setResources(result.data.resources);
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not load resources.");
      } finally {
        setLoading(false);
      }
    }

    loadResources();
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
        <h1 className="text-3xl md:text-4xl font-bold">Resources</h1>
        <p className="mt-1 text-neutral text-xs md:text-sm">PDFs, links, downloads, and learning materials.</p>
      </div>

      {resources.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {resources.map((resource) => {
            const Icon = iconMap[resource.type] ?? FileText;
            return (
              <a
                key={resource.id}
                href={resource.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-3xl border border-primary/15 bg-white-soft p-6 transition hover:-translate-y-1"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <ExternalLink className="h-5 w-5 text-neutral" />
                </div>
                <h2 className="mt-6 text-2xl font-bold">{resource.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral">
                  {resource.description || "Open this learning resource."}
                </p>
              </a>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No resources yet"
          description="Resources added by the admin will appear here."
        />
      )}

      <div className="-mx-5 sm:-mx-8 lg:-mx-12">
        <EventsSliderSection />
      </div>
    </div>
  );
}
