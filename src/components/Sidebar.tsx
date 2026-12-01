import React from 'react';
import {
  BookOpen,
  CalendarRange,
  LayoutDashboard,
  Printer,
  School,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ActiveTab, SchoolBranding } from '../types/timetable';
import { toKurdishDigits } from '../utils/kurdish';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  branding: SchoolBranding;
  counts: {
    classes: number;
    teachers: number;
    assignments: number;
    conflicts: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'dashboard',
    label: 'داشبۆرد و ڕێکخستنەکان',
    subtitle: 'زانیاری خوێندنگا و کاتەکان',
    icon: LayoutDashboard,
  },
  {
    id: 'classes',
    label: 'پۆل و هۆبەکان',
    subtitle: 'پۆلەکان و کاتی داخراو',
    icon: School,
  },
  {
    id: 'teachers',
    label: 'مامۆستایان و مەرجەکان',
    subtitle: 'بەردەستبوون و سنوورەکان',
    icon: Users,
  },
  {
    id: 'subjects',
    label: 'بابەت و بەشەوانەکان',
    subtitle: 'دابەشکردن و وانەی دووانە',
    icon: BookOpen,
  },
  {
    id: 'timetable',
    label: 'بزوێنەر و خشتەی وانەکان',
    subtitle: 'دروستکردن، دەستکاری، پیشاندان',
    icon: CalendarRange,
  },
  {
    id: 'substitutions',
    label: 'مۆڵەت و جێگرەوەی ڕۆژانە',
    subtitle: 'غایببوون و مامۆستای بەتاڵ',
    icon: UserCheck,
  },
  {
    id: 'print',
    label: 'چاپکردن و هەناردەکردن',
    subtitle: 'چاپی پۆل، مامۆستا، دیوار، Excel',
    icon: Printer,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  branding,
  counts,
  mobileOpen,
  onCloseMobile,
}) => {
  const getCountText = (id: ActiveTab): string | null => {
    if (id === 'classes') return toKurdishDigits(counts.classes);
    if (id === 'teachers') return toKurdishDigits(counts.teachers);
    if (id === 'subjects') return toKurdishDigits(counts.assignments);
    return null;
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#1e3a8a] text-white">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#d97706] text-white shadow-sm">
              <CalendarRange className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-white">خشتەساز</h1>
              <p className="truncate text-xs text-blue-200">خشتەی زیرەکی خوێندنگا</p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="داخستنی لیست"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Active School Context */}
      <div className="border-b border-white/10 bg-[#172e6e] px-5 py-3.5">
        <div className="truncate text-sm font-semibold text-white">
          {branding.schoolName || 'ناوی خوێندنگا دیارینەکراوە'}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-blue-200/90">
          <span className="truncate">{branding.directorate || 'پەروەردە'}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 tabular-nums">{branding.academicYear || '٢٠٢٥-٢٠٢٦'}</span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="بەشەکانی سیستەم">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const countLabel = getCountText(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-right transition-colors ${
                isActive
                  ? 'bg-white text-[#1e3a8a] font-semibold shadow-sm'
                  : 'text-blue-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-[#d97706]' : 'text-blue-300 group-hover:text-white'
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm leading-snug">{item.label}</div>
                <div
                  className={`truncate text-[11px] ${
                    isActive ? 'text-slate-500 font-normal' : 'text-blue-200/75'
                  }`}
                >
                  {item.subtitle}
                </div>
              </div>
              {countLabel && (
                <span
                  className={`shrink-0 text-xs tabular-nums ${
                    isActive ? 'text-[#1e3a8a] font-bold' : 'text-blue-200/90'
                  }`}
                >
                  {countLabel}
                </span>
              )}
              {item.id === 'timetable' && counts.conflicts > 0 && (
                <span className="shrink-0 text-xs font-bold text-amber-300 tabular-nums">
                  !{toKurdishDigits(counts.conflicts)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer note */}
      <div className="border-t border-white/10 px-5 py-3.5 text-xs text-blue-200/80">
        <div>پاشەکەوتی خۆکار چالاکە</div>
        <div className="mt-0.5 text-[11px] text-blue-300/70">هەرێمی کوردستان · RTL Sorani</div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-[268px] shrink-0 border-l border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] shadow-xl">{navContent}</div>
        </div>
      )}
    </>
  );
};
