import React from 'react';
import {
  BookOpen,
  CalendarRange,
  LayoutDashboard,
  Printer,
  School,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { ActiveTab, SchoolBranding } from '../types/timetable';
import { toKurdishDigits } from '../utils/kurdish';
import { PWAInstallButton } from './PWAControls';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  branding: SchoolBranding;
  counts: {
    classes: number;
    teachers: number;
    assignments: number;
    conflicts: number;
  };
  isGenerating: boolean;
  onGenerate: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'داشبۆرد و ڕێکخستن', icon: LayoutDashboard },
  { id: 'classes', label: 'پۆل و هۆبەکان', icon: School },
  { id: 'teachers', label: 'مامۆستایان', icon: Users },
  { id: 'subjects', label: 'بابەت و بەشەوانە', icon: BookOpen },
  { id: 'timetable', label: 'خشتەی وانەکان', icon: CalendarRange },
  { id: 'substitutions', label: 'مۆڵەت و جێگرەوە', icon: UserCheck },
  { id: 'print', label: 'چاپکردن و هەناردەکردن', icon: Printer },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  branding,
  counts,
  isGenerating,
  onGenerate,
}) => {
  const getCountText = (id: ActiveTab): string | null => {
    if (id === 'classes') return toKurdishDigits(counts.classes);
    if (id === 'teachers') return toKurdishDigits(counts.teachers);
    if (id === 'subjects') return toKurdishDigits(counts.assignments);
    return null;
  };

  return (
    <header className="no-print sticky top-0 z-30 shadow-xs">
      {/* Upper Executive Navy Brand & Action Strip */}
      <div className="bg-[#1e3a8a] text-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Right Side (RTL): Brand + Active School */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="flex shrink-0 items-center gap-2.5 text-right"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d97706] text-white">
                <CalendarRange className="h-4 w-4" />
              </div>
              <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap">
                خشتەساز
              </span>
            </button>

            <span className="hidden h-4 w-px bg-white/20 sm:block" aria-hidden="true" />

            <div className="hidden min-w-0 items-center gap-2 text-xs text-blue-100 sm:flex">
              <span className="truncate font-semibold text-white">
                {branding.schoolName || 'ناوی خوێندنگا'}
              </span>
              {branding.directorate && (
                <>
                  <span className="text-blue-300/60" aria-hidden="true">·</span>
                  <span className="hidden truncate text-blue-200 md:inline">
                    {branding.directorate}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Left Side (RTL): Install PWA + Primary Smart Generate CTA */}
          <div className="flex shrink-0 items-center gap-2">
            <PWAInstallButton variant="navy" />
            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#d97706] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#b45309] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isGenerating ? 'خەریکی دروستکردنە...' : 'دروستکردنی خشتە بە زیرەکی'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Lower Crisp White Horizontal Navigation Tabs Bar — All Sections Visible */}
      <div className="border-b border-slate-200 bg-white">
        <nav
          aria-label="بەشەکانی سیستەم"
          className="timetable-scroll mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-3 sm:px-6 lg:px-8"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const countLabel = getCountText(item.id);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-xs font-bold transition-colors whitespace-nowrap sm:text-[13px] ${
                  isActive
                    ? 'border-[#1e3a8a] text-[#1e3a8a]'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#d97706]' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
                {countLabel && (
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive ? 'text-[#1e3a8a]' : 'text-slate-400 font-medium'
                    }`}
                  >
                    ({countLabel})
                  </span>
                )}
                {item.id === 'timetable' && counts.conflicts > 0 && (
                  <span className="text-[11px] font-bold text-amber-600 tabular-nums">
                    !{toKurdishDigits(counts.conflicts)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
