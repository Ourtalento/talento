export type DashboardVideo = {
  id: string;
  title: string;
  description: string;
  bunnyCdnUrl: string;
  thumbnailUrl: string;
  durationLabel: string;
  weekId?: string;
  weekTitle?: string;
  monthId?: string;
  monthTitle?: string;
  isStarred?: boolean;
};

export type DashboardTask = {
  id: string;
  title: string;
  description: string;
  resourceUrl: string;
  completed?: boolean;
};

export type DashboardWeek = {
  id: string;
  title: string;
  description: string;
  weekNumber: number;
  videoCount: number;
  taskCount: number;
  videos: DashboardVideo[];
  tasks: DashboardTask[];
};

export type DashboardMonth = {
  id: string;
  title: string;
  description: string;
  monthNumber: number;
  weeks: DashboardWeek[];
};
