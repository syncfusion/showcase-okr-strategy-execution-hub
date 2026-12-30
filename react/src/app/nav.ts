import { BriefcaseBusiness, ChartGantt, LayoutDashboard, NotebookPen, Target, type LucideIcon } from 'lucide-react';

export interface Page { id: string; path: string; label: string; icon: LucideIcon }
export const PAGES: Page[] = [
  { id: 'overview', path: '/', label: 'Executive Overview', icon: LayoutDashboard },
  { id: 'objectives', path: '/objectives', label: 'Objectives & Key Results', icon: Target },
  { id: 'initiatives', path: '/initiatives', label: 'Initiatives', icon: BriefcaseBusiness },
  { id: 'roadmap', path: '/roadmap', label: 'Execution Roadmap', icon: ChartGantt },
  { id: 'reviews', path: '/reviews', label: 'Strategy Reviews', icon: NotebookPen },
];
