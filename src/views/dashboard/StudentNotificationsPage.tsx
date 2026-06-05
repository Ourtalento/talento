"use client";

import { useEffect, useState } from "react";
import { Bell, Loader2 } from "lucide-react";
import { EmptyState } from "../../components/dashboard/DashboardCards";
import { showError } from "../../lib/toast";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  createdAt: string;
};

export default function StudentNotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    async function loadNotifications() {
      try {
        const response = await fetch("/api/student/notifications");
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load notifications.");
        }
        setNotifications(result.data.notifications);
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not load notifications.");
      } finally {
        setLoading(false);
      }
    }

    loadNotifications();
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
        <h1 className="text-3xl md:text-4xl font-bold">Notifications</h1>
        <p className="mt-1 text-xs md:text-sm text-neutral">
          Payment updates, new lessons, reminders, live classes, and announcements.
        </p>
      </div>

      {notifications.length ? (
        <div className="space-y-4">
          {notifications.map((notification) => (
            <article
              key={notification.id}
              className="flex gap-4 rounded-3xl border border-primary/15 bg-white-soft p-5"
            >
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-primary text-white">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-bold">{notification.title}</h2>
                  <span className="rounded-full bg-[#ededed] px-3 py-1 text-xs font-semibold uppercase">
                    {notification.type.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-neutral">{notification.message}</p>
                <p className="mt-3 text-sm text-neutral">
                  {new Date(notification.createdAt).toLocaleString("en-NG")}
                </p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No notifications yet"
          description="Updates from Ourtalento will appear here."
        />
      )}
    </div>
  );
}
