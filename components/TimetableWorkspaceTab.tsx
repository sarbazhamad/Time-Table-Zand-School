import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Grid3X3,
  Info,
  Lock,
  LockOpen,
  Radio,
  Search,
  Sparkles,
  Trash2,
  Unlock,
  User,
  Users,
} from 'lucide-react';
import {
  ClassSection,
  DayId,
  DiagnosticItem,
  ScheduleStats,
  Subject,
  Teacher,
  TimeStructure,
  TimetableEntry,
  TimetableViewMode,
} from '../types/timetable';
import {
  getCurrentPeriodFromTime,
  getDayName,
  getPeriodLabel,
  getPeriodShortLabel,
  getTodayDayId,
  slotKey,
  toKurdishDigits,
} from '../utils/kurdish';
import {
  evaluateClassSlotSwap,
  evaluateTeacherSlotMove,
  SlotSwapEvaluation,
} from '../utils/scheduler';

interface TimetableWorkspaceTabProps {
  timeStructure: TimeStructure;
  classes: ClassSection[];
  teachers: Teacher[];
  subjects: Subject[];
  entries: TimetableEntry[];
  diagnostics: DiagnosticItem[];
  stats: ScheduleStats;
  isGenerating: boolean;
  generationProgress: number;
  generationStage: string;
  onGenerate: () => void;
  onClearUnlocked: () => void;
  onToggleLock: (entryId: string) => void;
  onLockAll: (locked: boolean) => void;
  onClassSwapOrMove: (sourceEntryId: string, targetDayId: DayId, targetPeriod: number) => void;
  onTeacherMoveOrSwap: (sourceEntryId: string, targetDayId: DayId, targetPeriod: number) => void;
}

export const TimetableWorkspaceTab: React.FC<TimetableWorkspaceTabProps> = ({
  timeStructure,
  classes,
  teachers,
  subjects,
  entries,
  diagnostics,
  stats,
  isGenerating,
  generationProgress,
  generationStage,
  onGenerate,
  onClearUnlocked,
  onToggleLock,
  onLockAll,
  onClassSwapOrMove,
  onTeacherMoveOrSwap,
}) => {
  const [viewMode, setViewMode] = useState<TimetableViewMode>('class');
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id ?? '');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id ?? '');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [dragEntryId, setDragEntryId] = useState<string | null>(null);
  const [masterFilterTeacherId, setMasterFilterTeacherId] = useState<string>('all');
  const [masterFilterSubjectId, setMasterFilterSubjectId] = useState<string>('all');
  const [masterSearch, setMasterSearch] = useState('');

  // Live Now simulator state
  const [liveUseSystemClock, setLiveUseSystemClock] = useState(true);
  const [simDayId, setSimDayId] = useState<DayId>(() => {
    const today = getTodayDayId();
    return timeStructure.activeDays.includes(today) ? today : timeStructure.activeDays[0] ?? 'sat';
  });
  const [simTime, setSimTime] = useState<string>(() => {
    const first = timeStructure.periodTimings[0]?.startTime ?? '08:15';
    return first;
  });
  const [currentClockStr, setCurrentClockStr] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const d = new Date();
      setCurrentClockStr(
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      );
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null,
    [classes, selectedClassId]
  );

  const activeTeacher = useMemo(
    () => teachers.find((t) => t.id === selectedTeacherId) ?? teachers[0] ?? null,
    [teachers, selectedTeacherId]
  );

  const activeSourceId = dragEntryId ?? selectedEntryId;
  const activeSourceEntry = useMemo(
    () => (activeSourceId ? entries.find((e) => e.id === activeSourceId) ?? null : null),
    [entries, activeSourceId]
  );

  // Lookup indices for fast rendering
  const classEntryMap = useMemo(() => {
    const map = new Map<string, TimetableEntry>();
    for (const e of entries) {
      map.set(`${e.classId}|${e.dayId}|${e.period}`, e);
    }
    return map;
  }, [entries]);

  const teacherEntryMap = useMemo(() => {
    const map = new Map<string, TimetableEntry>();
    for (const e of entries) {
      map.set(`${e.teacherId}|${e.dayId}|${e.period}`, e);
    }
    return map;
  }, [entries]);

  const lockedCount = useMemo(() => entries.filter((e) => e.locked).length, [entries]);

  // Compute swap evaluations for Class View when an entry is selected or dragged
  const classSwapMap = useMemo(() => {
    const map = new Map<string, SlotSwapEvaluation>();
    if (viewMode !== 'class' || !activeSourceEntry || !activeClass) return map;
    if (activeSourceEntry.classId !== activeClass.id) return map;

    for (const dayId of timeStructure.activeDays) {
      for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
        const evaluation = evaluateClassSlotSwap(
          activeSourceEntry,
          dayId,
          p,
          entries,
          timeStructure,
          classes,
          teachers
        );
        map.set(slotKey(dayId, p), evaluation);
      }
    }
    return map;
  }, [viewMode, activeSourceEntry, activeClass, timeStructure, entries, classes, teachers]);

  // Compute move/swap evaluations for Teacher View
  const teacherSwapMap = useMemo(() => {
    const map = new Map<string, SlotSwapEvaluation>();
    if (viewMode !== 'teacher' || !activeSourceEntry || !activeTeacher) return map;
    if (activeSourceEntry.teacherId !== activeTeacher.id) return map;

    for (const dayId of timeStructure.activeDays) {
      for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
        const evaluation = evaluateTeacherSlotMove(
          activeSourceEntry,
          dayId,
          p,
          entries,
          classes,
          teachers
        );
        map.set(slotKey(dayId, p), evaluation);
      }
    }
    return map;
  }, [viewMode, activeSourceEntry, activeTeacher, timeStructure, entries, classes, teachers]);

  // Teacher gaps helper for Teacher View
  const teacherDayGaps = useMemo(() => {
    if (!activeTeacher) return new Set<string>();
    const gapSet = new Set<string>();
    for (const dayId of timeStructure.activeDays) {
      const periods: number[] = [];
      for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
        if (teacherEntryMap.has(`${activeTeacher.id}|${dayId}|${p}`)) {
          periods.push(p);
        }
      }
      if (periods.length >= 2) {
        const minP = Math.min(...periods);
        const maxP = Math.max(...periods);
        for (let p = minP + 1; p < maxP; p++) {
          if (!periods.includes(p)) {
            gapSet.add(slotKey(dayId, p));
          }
        }
      }
    }
    return gapSet;
  }, [activeTeacher, timeStructure, teacherEntryMap]);

  const handleClassCellClick = (dayId: DayId, period: number, cellEntry?: TimetableEntry) => {
    if (!activeClass) return;

    if (!selectedEntryId) {
      if (cellEntry && !cellEntry.locked) {
        setSelectedEntryId(cellEntry.id);
      }
      return;
    }

    if (cellEntry && cellEntry.id === selectedEntryId) {
      setSelectedEntryId(null);
      return;
    }

    const evalRes = classSwapMap.get(slotKey(dayId, period));
    if (evalRes?.canMoveOrSwap) {
      onClassSwapOrMove(selectedEntryId, dayId, period);
      setSelectedEntryId(null);
    } else if (cellEntry && !cellEntry.locked) {
      // Switch selection to this unlocked cell instead
      setSelectedEntryId(cellEntry.id);
    } else {
      setSelectedEntryId(null);
    }
  };

  const handleTeacherCellClick = (dayId: DayId, period: number, cellEntry?: TimetableEntry) => {
    if (!activeTeacher) return;

    if (!selectedEntryId) {
      if (cellEntry && !cellEntry.locked) {
        setSelectedEntryId(cellEntry.id);
      }
      return;
    }

    if (cellEntry && cellEntry.id === selectedEntryId) {
      setSelectedEntryId(null);
      return;
    }

    const evalRes = teacherSwapMap.get(slotKey(dayId, period));
    if (evalRes?.canMoveOrSwap) {
      onTeacherMoveOrSwap(selectedEntryId, dayId, period);
      setSelectedEntryId(null);
    } else if (cellEntry && !cellEntry.locked) {
      setSelectedEntryId(cellEntry.id);
    } else {
      setSelectedEntryId(null);
    }
  };

  // Live Now computations
  const effectiveDayId: DayId = liveUseSystemClock ? getTodayDayId() : simDayId;
  const effectiveTimeStr = liveUseSystemClock ? currentClockStr : simTime;
  const isEffectiveDayWorking = timeStructure.activeDays.includes(effectiveDayId);
  const livePeriodState = getCurrentPeriodFromTime(
    effectiveTimeStr,
    timeStructure.periodTimings,
    timeStructure.periodsPerDay
  );
  const activeLivePeriod = livePeriodState.period ?? livePeriodState.nextPeriod ?? 1;

  const liveFreeTeachers = useMemo(() => {
    if (!isEffectiveDayWorking) return [];
    return teachers.filter((t) => {
      const busy = teacherEntryMap.has(`${t.id}|${effectiveDayId}|${activeLivePeriod}`);
      const unavail = (t.availability[slotKey(effectiveDayId, activeLivePeriod)] ?? 'available') === 'unavailable';
      return !busy && !unavail;
    });
  }, [teachers, teacherEntryMap, effectiveDayId, activeLivePeriod, isEffectiveDayWorking]);

  return (
    <div className="space-y-6">
      {/* Top Smart Generator Control Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">بزوێنەری زیرەکی دروستکردنی خشتە</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span>
                دانراوە: {toKurdishDigits(stats.totalPlaced)} / {toKurdishDigits(stats.totalRequired)} وانە (
                {toKurdishDigits(stats.completionPercent)}٪)
              </span>
              <span aria-hidden="true">·</span>
              <span className={stats.hardConflicts > 0 ? 'font-semibold text-red-600' : 'text-emerald-700 font-medium'}>
                پێکدادانی توند: {toKurdishDigits(stats.hardConflicts)}
              </span>
              <span aria-hidden="true">·</span>
              <span>بۆشایی مامۆستایان: {toKurdishDigits(stats.totalTeacherGaps)}</span>
              <span aria-hidden="true">·</span>
              <span>وانە قوفڵکراوەکان: {toKurdishDigits(lockedCount)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#172e6e] disabled:opacity-60 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-[#f59e0b]" />
              {isGenerating ? 'خەریکی دروستکردنە...' : 'دروستکردنی خشتە بە زیرەکی'}
            </button>

            <button
              type="button"
              onClick={() => onLockAll(lockedCount < entries.length)}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              {lockedCount < entries.length ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-[#1e3a8a]" />
                  قوفڵکردنی هەمووی
                </>
              ) : (
                <>
                  <Unlock className="h-3.5 w-3.5 text-slate-600" />
                  کردنەوەی هەمووی
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClearUnlocked}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              پاککردنەوەی قوفڵنەکراوەکان
            </button>
          </div>
        </div>

        {/* Live Generation Progress Bar */}
        {isGenerating && (
          <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/70 p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#1e3a8a]">
              <span>{generationStage}</span>
              <span className="tabular-nums">{toKurdishDigits(generationProgress)}٪</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-[#1e3a8a] transition-all duration-150"
                style={{ width: `${generationProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Diagnostics Report (ڕاپۆرتی کێشەکان) */}
        {diagnostics.length > 0 && !isGenerating && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            <div className="text-xs font-bold text-slate-700">ڕاپۆرتی شیکردنەوە و کێشەکان</div>
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {diagnostics.map((d) => (
                <div
                  key={d.id}
                  className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                    d.severity === 'error'
                      ? 'border-red-200 bg-red-50/80 text-red-900'
                      : d.severity === 'warning'
                        ? 'border-amber-200 bg-amber-50/80 text-amber-900'
                        : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                  }`}
                >
                  {d.severity === 'error' ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  ) : d.severity === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold">{d.title}</div>
                    <div className="mt-0.5 opacity-90 leading-relaxed">{d.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 4 View Modes Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {(
            [
              { id: 'class', label: 'خشتەی پۆلەکان', icon: Users },
              { id: 'teacher', label: 'خشتەی مامۆستایان', icon: User },
              { id: 'master', label: 'خشتەی گشتی (دیوار)', icon: Grid3X3 },
              { id: 'live', label: 'خشتەی کاتی ئێستا', icon: Radio },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setViewMode(tab.id);
                  setSelectedEntryId(null);
                  setDragEntryId(null);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#1e3a8a] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#d97706]' : 'text-slate-500'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {(viewMode === 'class' || viewMode === 'teacher') && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#1e3a8a]" />
            <span>
              {selectedEntryId
                ? 'خانە سەوزەکان گونجاون بۆ گواستنەوە یان ئاڵوگۆڕ · سوورەکان پێکدادانیان هەیە'
                : 'کلیک لە هەر وانەیەک بکە یان ڕایبکێشە بۆ ئاڵوگۆڕی سەلامەت · ئایکۆنی قوفڵ بۆ جێگیرکردن'}
            </span>
          </div>
        )}
      </div>

      {/* VIEW 1: CLASS TIMETABLE + INTERACTIVE MANUAL EDITOR */}
      {viewMode === 'class' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          {/* Class Switcher Bar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {classes.map((cls) => {
                const isSel = activeClass?.id === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setSelectedEntryId(null);
                    }}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      isSel
                        ? 'border-[#1e3a8a] bg-[#1e3a8a] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: isSel ? '#f59e0b' : cls.color }}
                    />
                    {cls.name}
                  </button>
                );
              })}
            </div>

            {selectedEntryId && (
              <button
                type="button"
                onClick={() => setSelectedEntryId(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                هەڵوەشاندنەوەی هەڵبژاردن
              </button>
            )}
          </div>

          {!activeClass ? (
            <div className="py-12 text-center text-sm text-slate-500">هیچ پۆلێک بوونی نییە.</div>
          ) : (
            <div className="timetable-scroll overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-center">
                <thead>
                  <tr className="bg-[#1e3a8a] text-white">
                    <th className="w-28 border border-blue-900 px-3 py-3 text-right text-xs font-bold">
                      ڕۆژ / وانە
                    </th>
                    {timeStructure.periodTimings.slice(0, timeStructure.periodsPerDay).map((pt) => (
                      <th key={pt.period} className="border border-blue-900 px-2 py-2.5">
                        <div className="text-xs font-bold">{getPeriodLabel(pt.period)}</div>
                        <div className="mt-0.5 text-[10px] text-blue-200 tabular-nums" dir="ltr">
                          {pt.startTime} - {pt.endTime}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeStructure.activeDays.map((dayId) => (
                    <tr key={dayId}>
                      <td className="border border-slate-200 bg-slate-50 px-3 py-3 text-right text-sm font-bold text-slate-800 whitespace-nowrap">
                        {getDayName(dayId)}
                      </td>
                      {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                        const isBlocked = !!activeClass.blockedSlots[slotKey(dayId, p)];
                        const entry = classEntryMap.get(`${activeClass.id}|${dayId}|${p}`);
                        const subj = entry ? subjectMap.get(entry.subjectId) : undefined;
                        const teacher = entry ? teacherMap.get(entry.teacherId) : undefined;
                        const isSelected = entry?.id === activeSourceId;
                        const swapEval = activeSourceId ? classSwapMap.get(slotKey(dayId, p)) : undefined;

                        let highlightClass = '';
                        if (activeSourceId && !isSelected && swapEval) {
                          if (swapEval.canMoveOrSwap) {
                            highlightClass = 'ring-2 ring-emerald-500 bg-emerald-50/70';
                          } else if (swapEval.mode === 'invalid') {
                            highlightClass = 'ring-1 ring-red-300 bg-red-50/60 opacity-80';
                          }
                        }

                        return (
                          <td
                            key={p}
                            className={`h-24 w-[14%] border border-slate-200 p-1.5 align-top transition-colors ${highlightClass}`}
                            title={swapEval?.reason ?? undefined}
                            onDragOver={(ev) => {
                              if (swapEval?.canMoveOrSwap) {
                                ev.preventDefault();
                              }
                            }}
                            onDrop={(ev) => {
                              ev.preventDefault();
                              if (dragEntryId && swapEval?.canMoveOrSwap) {
                                onClassSwapOrMove(dragEntryId, dayId, p);
                              }
                              setDragEntryId(null);
                              setSelectedEntryId(null);
                            }}
                            onClick={() => handleClassCellClick(dayId, p, entry)}
                          >
                            {isBlocked ? (
                              <div className="flex h-full flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-100/80 text-[11px] font-semibold text-slate-500">
                                داخراو / پشوو
                              </div>
                            ) : entry ? (
                              <div
                                draggable={!entry.locked}
                                onDragStart={() => {
                                  if (!entry.locked) {
                                    setDragEntryId(entry.id);
                                    setSelectedEntryId(entry.id);
                                  }
                                }}
                                onDragEnd={() => setDragEntryId(null)}
                                className={`relative flex h-full flex-col justify-between rounded-lg border p-2 text-right transition-transform ${
                                  isSelected
                                    ? 'ring-2 ring-[#1e3a8a] ring-offset-1 scale-[1.02] shadow-sm'
                                    : entry.locked
                                      ? 'cursor-default'
                                      : 'cursor-grab active:cursor-grabbing hover:shadow-xs'
                                }`}
                                style={{
                                  backgroundColor: subj?.color ?? '#f8fafc',
                                  borderColor: isSelected ? '#1e3a8a' : subj?.borderColor ?? '#cbd5e1',
                                  color: subj?.textColor ?? '#0f172a',
                                }}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-bold leading-snug">
                                      {subj?.name ?? '—'}
                                    </div>
                                    {entry.doubleGroupId && (
                                      <div className="text-[10px] font-semibold opacity-75">
                                        وانەی دووانە
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      onToggleLock(entry.id);
                                    }}
                                    title={entry.locked ? 'کردنەوەی قوفڵ' : 'قوفڵکردنی وانە (جێگیرکردن)'}
                                    className={`shrink-0 rounded p-1 transition-colors ${
                                      entry.locked
                                        ? 'bg-[#1e3a8a] text-white'
                                        : 'text-slate-500/70 hover:bg-black/10 hover:text-slate-900'
                                    }`}
                                  >
                                    {entry.locked ? (
                                      <Lock className="h-3 w-3" />
                                    ) : (
                                      <LockOpen className="h-3 w-3" />
                                    )}
                                  </button>
                                </div>

                                <div className="mt-1 truncate text-[11px] font-medium opacity-90">
                                  {teacher?.name ?? '—'}
                                </div>

                                {activeSourceId && !isSelected && swapEval?.mode === 'invalid' && swapEval.reason && (
                                  <div className="mt-1 truncate text-[10px] font-bold text-red-700">
                                    {swapEval.reason}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div
                                className={`flex h-full flex-col items-center justify-center rounded-lg border border-dashed text-[11px] ${
                                  swapEval?.canMoveOrSwap
                                    ? 'border-emerald-400 bg-emerald-50 font-bold text-emerald-700 cursor-pointer'
                                    : swapEval?.mode === 'invalid'
                                      ? 'border-red-300 bg-red-50/70 text-red-700'
                                      : 'border-slate-200 text-slate-400'
                                }`}
                              >
                                {swapEval?.canMoveOrSwap ? (
                                  <span>گواستنەوە بۆ ئێرە</span>
                                ) : swapEval?.mode === 'invalid' ? (
                                  <span className="px-1 text-center text-[10px] leading-tight">
                                    {swapEval.reason ?? 'گونجاو نییە'}
                                  </span>
                                ) : (
                                  <span>بەتاڵ</span>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* VIEW 2: TEACHER TIMETABLE */}
      {viewMode === 'teacher' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="teacherViewSelect" className="text-xs font-bold text-slate-700">
                هەڵبژاردنی مامۆستا:
              </label>
              <select
                id="teacherViewSelect"
                value={activeTeacher?.id ?? ''}
                onChange={(e) => {
                  setSelectedTeacherId(e.target.value);
                  setSelectedEntryId(null);
                }}
                className="min-w-[240px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-[#1e3a8a] focus:outline-none"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.type === 'permanent' ? 'میلاک' : 'میوان'})
                  </option>
                ))}
              </select>
            </div>

            {activeTeacher && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                <span>
                  وانەکانی هەفتە:{' '}
                  <strong className="text-[#1e3a8a]">
                    {toKurdishDigits(entries.filter((e) => e.teacherId === activeTeacher.id).length)}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  بۆشایی نێوان وانەکان:{' '}
                  <strong className={teacherDayGaps.size > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                    {toKurdishDigits(teacherDayGaps.size)}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {!activeTeacher ? (
            <div className="py-12 text-center text-sm text-slate-500">هیچ مامۆستایەک بوونی نییە.</div>
          ) : (
            <div className="timetable-scroll overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-center">
                <thead>
                  <tr className="bg-[#1e3a8a] text-white">
                    <th className="w-28 border border-blue-900 px-3 py-3 text-right text-xs font-bold">
                      ڕۆژ / وانە
                    </th>
                    {timeStructure.periodTimings.slice(0, timeStructure.periodsPerDay).map((pt) => (
                      <th key={pt.period} className="border border-blue-900 px-2 py-2.5">
                        <div className="text-xs font-bold">{getPeriodLabel(pt.period)}</div>
                        <div className="mt-0.5 text-[10px] text-blue-200 tabular-nums" dir="ltr">
                          {pt.startTime} - {pt.endTime}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeStructure.activeDays.map((dayId) => (
                    <tr key={dayId}>
                      <td className="border border-slate-200 bg-slate-50 px-3 py-3 text-right text-sm font-bold text-slate-800 whitespace-nowrap">
                        {getDayName(dayId)}
                      </td>
                      {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                        const entry = teacherEntryMap.get(`${activeTeacher.id}|${dayId}|${p}`);
                        const subj = entry ? subjectMap.get(entry.subjectId) : undefined;
                        const cls = entry ? classMap.get(entry.classId) : undefined;
                        const avail = activeTeacher.availability[slotKey(dayId, p)] ?? 'available';
                        const isGap = !entry && teacherDayGaps.has(slotKey(dayId, p));
                        const isSelected = entry?.id === activeSourceId;
                        const swapEval = activeSourceId ? teacherSwapMap.get(slotKey(dayId, p)) : undefined;

                        let highlightClass = '';
                        if (activeSourceId && !isSelected && swapEval) {
                          if (swapEval.canMoveOrSwap) {
                            highlightClass = 'ring-2 ring-emerald-500 bg-emerald-50/70';
                          } else if (swapEval.mode === 'invalid') {
                            highlightClass = 'ring-1 ring-red-300 bg-red-50/60';
                          }
                        }

                        return (
                          <td
                            key={p}
                            className={`h-24 w-[14%] border border-slate-200 p-1.5 align-top ${highlightClass}`}
                            title={swapEval?.reason ?? undefined}
                            onClick={() => handleTeacherCellClick(dayId, p, entry)}
                          >
                            {entry ? (
                              <div
                                className={`flex h-full flex-col justify-between rounded-lg border p-2 text-right transition-transform ${
                                  isSelected ? 'ring-2 ring-[#1e3a8a] ring-offset-1 scale-[1.02]' : 'cursor-pointer'
                                }`}
                                style={{
                                  backgroundColor: subj?.color ?? '#f8fafc',
                                  borderColor: subj?.borderColor ?? '#cbd5e1',
                                  color: subj?.textColor ?? '#0f172a',
                                }}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <span className="truncate text-xs font-bold">{cls?.name ?? '—'}</span>
                                  <button
                                    type="button"
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      onToggleLock(entry.id);
                                    }}
                                    className={`rounded p-1 ${
                                      entry.locked
                                        ? 'bg-[#1e3a8a] text-white'
                                        : 'text-slate-500/70 hover:bg-black/10'
                                    }`}
                                  >
                                    {entry.locked ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
                                  </button>
                                </div>
                                <div className="truncate text-[11px] font-semibold opacity-90">
                                  {subj?.name ?? '—'}
                                </div>
                                {avail === 'avoid' && (
                                  <div className="text-[10px] font-semibold text-amber-800">کاتی نەخوازراو</div>
                                )}
                              </div>
                            ) : (
                              <div
                                className={`flex h-full flex-col items-center justify-center rounded-lg border border-dashed text-[11px] ${
                                  swapEval?.canMoveOrSwap
                                    ? 'border-emerald-400 bg-emerald-50 font-bold text-emerald-700 cursor-pointer'
                                    : avail === 'unavailable'
                                      ? 'border-red-200 bg-red-50/70 text-red-600'
                                      : isGap
                                        ? 'border-amber-300 bg-amber-50/70 text-amber-800 font-medium'
                                        : 'border-slate-200 text-slate-400'
                                }`}
                              >
                                {swapEval?.canMoveOrSwap
                                  ? 'گواستنەوە بۆ ئێرە'
                                  : avail === 'unavailable'
                                    ? 'پشوو'
                                    : isGap
                                      ? 'بۆشایی (پەنجەرە)'
                                      : 'بەتاڵ'}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* VIEW 3: MASTER WALL GRID */}
      {viewMode === 'master' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">خشتەی گشتی دیوار (هەموو پۆلەکان پێکەوە)</h3>
              <p className="text-xs text-slate-500">
                دەتوانیت مامۆستایەک یان بابەتێک دیاری بکەیت بۆ نیشانەکردنی لە هەموو خشتەکەدا
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={masterSearch}
                  onChange={(e) => setMasterSearch(e.target.value)}
                  placeholder="گەڕانی خێرا..."
                  className="w-40 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-2.5 text-xs focus:border-[#1e3a8a] focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={masterFilterTeacherId}
                onChange={(e) => setMasterFilterTeacherId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1e3a8a] focus:outline-none"
              >
                <option value="all">هەموو مامۆستایان</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>

              <select
                value={masterFilterSubjectId}
                onChange={(e) => setMasterFilterSubjectId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1e3a8a] focus:outline-none"
              >
                <option value="all">هەموو بابەتەکان</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="timetable-scroll overflow-x-auto">
            <table className="w-max min-w-full border-collapse text-center text-[11px]">
              <thead>
                <tr className="bg-[#1e3a8a] text-white">
                  <th
                    rowSpan={2}
                    className="sticky right-0 z-10 min-w-[125px] border border-blue-900 bg-[#1e3a8a] px-3 py-2 text-right font-bold"
                  >
                    پۆل / هۆبە
                  </th>
                  {timeStructure.activeDays.map((dayId) => (
                    <th
                      key={dayId}
                      colSpan={timeStructure.periodsPerDay}
                      className="border border-blue-900 px-2 py-2 text-xs font-bold"
                    >
                      {getDayName(dayId)}
                    </th>
                  ))}
                </tr>
                <tr className="bg-blue-950 text-blue-100">
                  {timeStructure.activeDays.map((dayId) =>
                    Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => (
                      <th
                        key={`${dayId}-${p}`}
                        className="min-w-[82px] border border-blue-900 px-1 py-1 font-semibold tabular-nums"
                      >
                        {toKurdishDigits(p)}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {classes.map((cls) => (
                  <tr key={cls.id} className="hover:bg-slate-50/70">
                    <td className="sticky right-0 z-10 border border-slate-200 bg-white px-3 py-2 text-right font-bold text-slate-900 whitespace-nowrap shadow-[inset_1px_0_0_#e2e8f0]">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-4 w-1.5 rounded-xs"
                          style={{ backgroundColor: cls.color }}
                        />
                        <span>{cls.name}</span>
                      </div>
                    </td>
                    {timeStructure.activeDays.map((dayId) =>
                      Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                        const isBlocked = !!cls.blockedSlots[slotKey(dayId, p)];
                        const entry = classEntryMap.get(`${cls.id}|${dayId}|${p}`);
                        const subj = entry ? subjectMap.get(entry.subjectId) : undefined;
                        const teacher = entry ? teacherMap.get(entry.teacherId) : undefined;

                        const hasFilter =
                          masterFilterTeacherId !== 'all' ||
                          masterFilterSubjectId !== 'all' ||
                          masterSearch.trim().length > 0;

                        const matchesFilter =
                          entry &&
                          (masterFilterTeacherId === 'all' || entry.teacherId === masterFilterTeacherId) &&
                          (masterFilterSubjectId === 'all' || entry.subjectId === masterFilterSubjectId) &&
                          (!masterSearch.trim() ||
                            (subj?.name ?? '').includes(masterSearch.trim()) ||
                            (teacher?.name ?? '').includes(masterSearch.trim()));

                        return (
                          <td
                            key={`${cls.id}-${dayId}-${p}`}
                            className={`border border-slate-200 p-1 align-middle ${
                              p === 1 ? 'border-r-2 border-r-slate-300' : ''
                            }`}
                          >
                            {isBlocked ? (
                              <div className="rounded bg-slate-100 py-2 text-[10px] text-slate-400">داخراو</div>
                            ) : entry ? (
                              <div
                                className={`rounded border px-1.5 py-1.5 text-right transition-opacity ${
                                  hasFilter && !matchesFilter
                                    ? 'opacity-20'
                                    : hasFilter && matchesFilter
                                      ? 'ring-2 ring-[#1e3a8a]'
                                      : ''
                                }`}
                                style={{
                                  backgroundColor: subj?.color ?? '#f8fafc',
                                  borderColor: subj?.borderColor ?? '#cbd5e1',
                                  color: subj?.textColor ?? '#0f172a',
                                }}
                              >
                                <div className="truncate font-bold leading-tight">
                                  {subj?.shortName ?? subj?.name ?? '—'}
                                </div>
                                <div className="mt-0.5 truncate text-[10px] opacity-85">
                                  {teacher?.name.replace(/^م\.\s*/, '') ?? '—'}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* VIEW 4: LIVE NOW VIEW */}
      {viewMode === 'live' && (
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1e3a8a] text-white">
                <Clock className="h-5 w-5 text-[#f59e0b]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">خشتەی کاتی ئێستا (چاودێری ڕاستەوخۆ)</h3>
                <p className="text-xs text-slate-500">
                  پیشاندانی ئەوەی لەم ساتەدا کام مامۆستا لە کام پۆلدایە و کام مامۆستایان بەتاڵن
                </p>
              </div>
            </div>

            {/* Real Clock vs Simulator Toggle */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setLiveUseSystemClock(true)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    liveUseSystemClock ? 'bg-white text-[#1e3a8a] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  کاتی ڕاستەقینە ({currentClockStr})
                </button>
                <button
                  type="button"
                  onClick={() => setLiveUseSystemClock(false)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    !liveUseSystemClock ? 'bg-white text-[#1e3a8a] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  هەڵبژاردنی کاتی تاقیکردنەوە
                </button>
              </div>

              {!liveUseSystemClock && (
                <div className="flex items-center gap-2">
                  <select
                    value={simDayId}
                    onChange={(e) => setSimDayId(e.target.value as DayId)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {timeStructure.activeDays.map((d) => (
                      <option key={d} value={d}>
                        {getDayName(d)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={simTime}
                    onChange={(e) => setSimTime(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Current Period Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm">
            <div className="flex items-center gap-2 font-bold text-[#1e3a8a]">
              <Info className="h-4 w-4 shrink-0" />
              <span>
                ڕۆژی {getDayName(effectiveDayId)} · کاتژمێر{' '}
                <span className="tabular-nums" dir="ltr">
                  {effectiveTimeStr}
                </span>
              </span>
            </div>
            <div className="text-xs font-bold text-slate-800">
              {!isEffectiveDayWorking ? (
                <span className="text-amber-700">ئەمڕۆ ڕۆژی پشووە (لە ڕۆژانی دەوامدا نییە)</span>
              ) : livePeriodState.status === 'in-period' && livePeriodState.period ? (
                <span className="text-emerald-700">
                  ئێستا لە ناو {getPeriodLabel(livePeriodState.period)} دایە
                </span>
              ) : livePeriodState.status === 'break' && livePeriodState.nextPeriod ? (
                <span className="text-amber-700">
                  کاتی پشووی نێوان وانەکانە — وانەی داهاتوو: {getPeriodLabel(livePeriodState.nextPeriod)}
                </span>
              ) : livePeriodState.status === 'before' ? (
                <span className="text-slate-600">
                  پێش دەستپێکردنی دەوام — پێشبینینی {getPeriodLabel(1)}
                </span>
              ) : (
                <span className="text-slate-600">
                  دەوامی ئەمڕۆ کۆتایی هاتووە — دەتوانیت «هەڵبژاردنی کاتی تاقیکردنەوە» بەکاربهێنیت
                </span>
              )}
            </div>
          </div>

          {isEffectiveDayWorking && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Active Classrooms Grid */}
              <div className="xl:col-span-8">
                <h4 className="mb-3 text-sm font-bold text-slate-800">
                  دۆخی پۆلەکان لە {getPeriodLabel(activeLivePeriod)}
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {classes.map((cls) => {
                    const entry = classEntryMap.get(`${cls.id}|${effectiveDayId}|${activeLivePeriod}`);
                    const nextEntry =
                      activeLivePeriod < timeStructure.periodsPerDay
                        ? classEntryMap.get(`${cls.id}|${effectiveDayId}|${activeLivePeriod + 1}`)
                        : undefined;
                    const subj = entry ? subjectMap.get(entry.subjectId) : undefined;
                    const teacher = entry ? teacherMap.get(entry.teacherId) : undefined;
                    const nextSubj = nextEntry ? subjectMap.get(nextEntry.subjectId) : undefined;

                    return (
                      <div
                        key={cls.id}
                        className="rounded-lg border border-slate-200 bg-white p-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3.5 w-3.5 rounded-xs"
                              style={{ backgroundColor: cls.color }}
                            />
                            <span className="text-sm font-bold text-slate-900">{cls.name}</span>
                          </div>
                          <span className="text-[11px] font-medium text-slate-500">
                            {getPeriodShortLabel(activeLivePeriod)}
                          </span>
                        </div>

                        {entry ? (
                          <div
                            className="mt-3 rounded-md border px-3 py-2.5"
                            style={{
                              backgroundColor: subj?.color ?? '#f8fafc',
                              borderColor: subj?.borderColor ?? '#cbd5e1',
                              color: subj?.textColor ?? '#0f172a',
                            }}
                          >
                            <div className="text-sm font-bold">{subj?.name ?? '—'}</div>
                            <div className="mt-0.5 text-xs font-medium opacity-90">
                              مامۆستا: {teacher?.name ?? '—'}
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-center text-xs text-slate-500">
                            {cls.blockedSlots[slotKey(effectiveDayId, activeLivePeriod)]
                              ? 'پۆل داخراوە / کۆتایی دەوام'
                              : 'وانەی نییە لەم کاتەدا'}
                          </div>
                        )}

                        {nextSubj && (
                          <div className="mt-2.5 text-[11px] text-slate-500">
                            وانەی داهاتوو: <strong className="text-slate-700">{nextSubj.name}</strong>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Currently Free Teachers */}
              <div className="xl:col-span-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                  <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
                    <h4 className="text-sm font-bold text-slate-900">مامۆستایانی بەتاڵ لەم وانەیەدا</h4>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      {toKurdishDigits(liveFreeTeachers.length)} مامۆستا
                    </span>
                  </div>

                  {liveFreeTeachers.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      لەم وانەیەدا هەموو مامۆستایان لە پۆلدان یان پشوویان هەیە.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200/70">
                      {liveFreeTeachers.map((t) => (
                        <div key={t.id} className="flex items-center justify-between py-2.5 text-xs">
                          <div>
                            <div className="font-bold text-slate-800">{t.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {t.type === 'permanent' ? 'میلاک' : 'میوان / وانەبێژ'}
                              {t.phone ? ` · ${t.phone}` : ''}
                            </div>
                          </div>
                          <span className="font-semibold text-emerald-700">بەتاڵە</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
