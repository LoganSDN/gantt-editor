export interface GanttTask {
  id: string;
  name: string;
  color: string;
  planned: { start: string; end: string };
  actual?: { start: string; end: string };
  progress: number;
  dependencies: string[];
  parentId?: string;
  level: number;
  notes?: string;
  collapsed?: boolean;
  barStyle?: BarStyle;    // per-task style override (null = use project default)
  isMilestone?: boolean;  // force diamond/milestone rendering
}

export interface GanttProject {
  id: string;
  name: string;
  description?: string;
  tasks: GanttTask[];
  createdAt: string;
  updatedAt: string;
  barStyle: BarStyle;       // project-wide bar style
  autoMilestone: boolean;   // auto-render 1-day tasks as milestones
}

export type ViewMode = 'planned' | 'actual' | 'comparison';
export type ZoomLevel = 'day' | 'week' | 'month' | 'quarter';
export type BarStyle = 'rounded' | 'flat' | 'pill' | 'gradient' | 'outline' | 'striped' | 'glossy' | 'neon' | 'sketchy' | 'shadow3d';

export interface FileInfo {
  filename: string;
  size: number;
  modified: string;
}

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export type Theme = 'dark' | 'light' | 'solarized' | 'owl' | 'nord' | 'dracula' | 'monokai' | 'rosepine' | 'catppuccin';
