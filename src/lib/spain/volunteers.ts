/**
 * The Ourtalento Spain volunteer call (December 2026): two roles, open to
 * people living in Spain, applications and CVs go to support@ourtalento.com.
 */

export const VOLUNTEER_ROLES = [
  {
    id: "content",
    title: "Social media & content creator",
    points: ["Social media management", "Content creation", "English-speaking · no or minimal Spanish needed"],
  },
  {
    id: "volunteer",
    title: "Volunteer",
    points: ["Good with customer service", "English-speaking", "No or minimal Spanish needed"],
  },
] as const;

export type VolunteerRoleId = (typeof VOLUNTEER_ROLES)[number]["id"] | "either";

export const ROLE_LABELS: Record<VolunteerRoleId, string> = {
  content: "Social media & content creator",
  volunteer: "Volunteer",
  either: "Either role",
};

/** Applications close at the end of 29 December 2026, Madrid time (UTC+1 in winter). */
export const VOLUNTEER_DEADLINE = new Date("2026-12-29T23:00:00Z");
export const DEADLINE_LABEL = "29 December 2026";

export const isVolunteerCallOpen = (now = new Date()) => now < VOLUNTEER_DEADLINE;

export const CV_MAX_BYTES = 4 * 1024 * 1024;
export const CV_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
export const CV_ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
