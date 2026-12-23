/** Plain labels for the answers people give in the app's setup questions. */
const FOCUS: Record<string, string> = {
  career: "Career",
  business: "Business",
  "personal-brand": "Personal branding",
  skill: "A new skill",
  faith: "Faith & purpose",
  health: "Health",
};
const DAILY: Record<string, string> = { "15": "15 min", "30": "30 min", "60": "1 hour", "120": "2 hours or more" };
const CHALLENGE: Record<string, string> = {
  consistency: "Staying consistent",
  starting: "Knowing where to start",
  time: "Finding time",
  accountability: "No one to push me",
  money: "Money",
};
const LEVEL: Record<string, string> = { beginner: "Beginner", some: "Some experience", advanced: "Advanced" };
const BLOCKER: Record<string, string> = {
  exams: "Exams",
  power: "Unstable power",
  data: "Data costs",
  work: "Work hours",
  "self-doubt": "Self-doubt",
};

type Person = { city?: string; setupAnswers?: { ageRange?: string; dailyMinutes?: string } };
type FirstGoal = { title?: string; focus?: string; challenge?: string; level?: string; weeklyHours?: string; blockers?: string[] } | null;

/** The setup answers as label/value rows, leaving out anything not answered. */
export function setupAnswerRows(person: Person, goal: FirstGoal) {
  const label = (map: Record<string, string>, value?: string) => (value ? (map[value] ?? value) : "");
  const rows: [string, string][] = [
    ["City", person.city ?? ""],
    ["Age", person.setupAnswers?.ageRange ?? ""],
    ["Focus", label(FOCUS, goal?.focus)],
    ["Time each day", label(DAILY, person.setupAnswers?.dailyMinutes)],
    ["Biggest challenge", label(CHALLENGE, goal?.challenge)],
    ["First goal", goal?.title ?? ""],
    ["Starting from", label(LEVEL, goal?.level)],
    ["Hours a week", goal?.weeklyHours ?? ""],
    ["What could get in the way", (goal?.blockers ?? []).map((b) => BLOCKER[b] ?? b).join(", ")],
  ];
  return rows.filter(([, value]) => value);
}
