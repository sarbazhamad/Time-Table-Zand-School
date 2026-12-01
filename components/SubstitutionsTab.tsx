import React, { useMemo } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Phone,
  Printer,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  ClassSection,
  DayId,
  LessonAssignment,
  Subject,
  SubstitutionPlan,
  Teacher,
  TimeStructure,
  TimetableEntry,
} from '../types/timetable';
import {
  getDayName,
  getPeriodLabel,
  slotKey,
  toKurdishDigits,
} from '../utils/kurdish';

interface SubstitutionsTabProps {
  timeStructure: TimeStructure;
  classes: ClassSection[];
  teachers: Teacher[];
  subjects: Subject[];
  assignments: LessonAssignment[];
  entries: TimetableEntry[];
  plan: SubstitutionPlan;
  onUpdatePlan: (plan: SubstitutionPlan) => void;
  onPrintSubstitutions: () => void;
}

interface CandidateSubstitute {
  teacher: Teacher;
  teachesSameSubject: boolean;
  hasLessonsToday: boolean;
  todayLessonCount: number;
  isAvoidSlot: boolean;
  score: number;
}

export const SubstitutionsTab: React.FC<SubstitutionsTabProps> = ({
  timeStructure,
  classes,
  teachers,
  subjects,
  assignments,
  entries,
  plan,
  onUpdatePlan,
  onPrintSubstitutions,
}) => {
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  // Which subjects each teacher teaches across the school (for smart subject-specialist ranking)
  const teacherSubjectsMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const a of assignments) {
      const set = map.get(a.teacherId) ?? new Set<string>();
      set.add(a.subjectId);
      map.set(a.teacherId, set);
    }
    return map;
  }, [assignments]);

  const absentSet = useMemo(() => new Set(plan.absentTeacherIds), [plan.absentTeacherIds]);

  // All entries on the selected day belonging to absent teachers
  const affectedEntries = useMemo(() => {
    return entries
      .filter((e) => e.dayId === plan.dayId && absentSet.has(e.teacherId))
      .sort((a, b) => a.period - b.period || a.classId.localeCompare(b.classId));
  }, [entries, plan.dayId, absentSet]);

  const toggleAbsentTeacher = (teacherId: string) => {
    const exists = absentSet.has(teacherId);
    const nextAbsent = exists
      ? plan.absentTeacherIds.filter((id) => id !== teacherId)
      : [...plan.absentTeacherIds, teacherId];

    // Also remove this teacher if they were assigned as a substitute on another row
    const nextSubs = { ...plan.substitutes };
    if (!exists) {
      for (const [entryId, subTId] of Object.entries(nextSubs)) {
        if (subTId === teacherId) delete nextSubs[entryId];
      }
    }
    onUpdatePlan({ ...plan, absentTeacherIds: nextAbsent, substitutes: nextSubs });
  };

  const assignSubstitute = (entryId: string, substituteTeacherId: string) => {
    const nextSubs = { ...plan.substitutes };
    if (!substituteTeacherId) {
      delete nextSubs[entryId];
    } else {
      nextSubs[entryId] = substituteTeacherId;
    }
    onUpdatePlan({ ...plan, substitutes: nextSubs });
  };

  const getRankedFreeTeachers = (targetEntry: TimetableEntry): CandidateSubstitute[] => {
    const { dayId, period, subjectId, id: currentEntryId } = targetEntry;

    // Teachers already teaching a class in this period OR already assigned as a substitute in this same period
    const busyInPeriod = new Set<string>();
    for (const e of entries) {
      if (e.dayId === dayId && e.period === period && !absentSet.has(e.teacherId)) {
        busyInPeriod.add(e.teacherId);
      }
    }
    for (const otherAffected of affectedEntries) {
      if (otherAffected.id !== currentEntryId && otherAffected.period === period) {
        const assignedSub = plan.substitutes[otherAffected.id];
        if (assignedSub) busyInPeriod.add(assignedSub);
      }
    }

    const candidates: CandidateSubstitute[] = [];
    for (const t of teachers) {
      if (absentSet.has(t.id)) continue;
      if (busyInPeriod.has(t.id)) continue;
      const avail = t.availability[slotKey(dayId, period)] ?? 'available';
      if (avail === 'unavailable') continue;

      const todayLessons = entries.filter((e) => e.dayId === dayId && e.teacherId === t.id).length;
      const teachesSameSubject = teacherSubjectsMap.get(t.id)?.has(subjectId) ?? false;
      const isAvoidSlot = avail === 'avoid';

      let score = 0;
      if (teachesSameSubject) score += 100;
      if (todayLessons > 0) score += 30; // already physically at school today
      if (t.type === 'permanent') score += 20;
      score -= todayLessons * 8; // prefer lighter workload today
      if (isAvoidSlot) score -= 25;

      candidates.push({
        teacher: t,
        teachesSameSubject,
        hasLessonsToday: todayLessons > 0,
        todayLessonCount: todayLessons,
        isAvoidSlot,
        score,
      });
    }

    return candidates.sort((a, b) => b.score - a.score);
  };

  const coveredCount = affectedEntries.filter((e) => Boolean(plan.substitutes[e.id])).length;

  return (
    <div className="space-y-6">
      {/* Top Day & Summary Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1e3a8a] text-white">
              <UserCheck className="h-5 w-5 text-[#f59e0b]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">بەڕێوەبردنی مۆڵەت و جێگرەوەی ڕۆژانە</h2>
              <p className="text-xs text-slate-500">
                مامۆستا مۆڵەتدارەکان دیاری بکە تا سیستەمەکە بە خۆکاری پۆلەکانیان و باشترین مامۆستایانی بەتاڵ پێشنیار بکات
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              <CalendarDays className="h-4 w-4 text-[#1e3a8a]" />
              <select
                value={plan.dayId}
                onChange={(e) =>
                  onUpdatePlan({
                    ...plan,
                    dayId: e.target.value as DayId,
                    substitutes: {},
                  })
                }
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
              >
                {timeStructure.activeDays.map((d) => (
                  <option key={d} value={d}>
                    ڕۆژی {getDayName(d)}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="date"
              value={plan.dateLabel}
              onChange={(e) => onUpdatePlan({ ...plan, dateLabel: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 tabular-nums focus:border-[#1e3a8a] focus:outline-none"
            />

            <button
              type="button"
              onClick={onPrintSubstitutions}
              disabled={affectedEntries.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172e6e] disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              چاپکردنی لیستی جێگرەوە
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Right Panel: Mark Absent Teachers */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <UserMinus className="h-4 w-4 text-red-600" />
              <h3 className="text-sm font-bold text-slate-900">مامۆستایانی مۆڵەت / غایب ئەمڕۆ</h3>
            </div>
            <span className="text-xs font-semibold text-red-600 tabular-nums">
              {toKurdishDigits(plan.absentTeacherIds.length)} غایب
            </span>
          </div>

          <div className="mt-3 max-h-[540px] divide-y divide-slate-100 overflow-y-auto">
            {teachers.map((t) => {
              const isAbsent = absentSet.has(t.id);
              const lessonsOnDay = entries.filter(
                (e) => e.dayId === plan.dayId && e.teacherId === t.id
              ).length;

              return (
                <label
                  key={t.id}
                  className={`flex cursor-pointer items-center justify-between gap-3 py-3 px-2 rounded-lg transition-colors ${
                    isAbsent ? 'bg-red-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isAbsent}
                      onChange={() => toggleAbsentTeacher(t.id)}
                      className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                    />
                    <div className="min-w-0">
                      <div className={`truncate text-sm font-semibold ${isAbsent ? 'text-red-900' : 'text-slate-900'}`}>
                        {t.name}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {toKurdishDigits(lessonsOnDay)} وانە لە ڕۆژی {getDayName(plan.dayId)}
                        {t.phone ? ` · ${t.phone}` : ''}
                      </div>
                    </div>
                  </div>

                  {isAbsent && (
                    <span className="shrink-0 text-xs font-bold text-red-700">غایب</span>
                  )}
                </label>
              );
            })}
          </div>
        </section>

        {/* Left Panel: Affected Classes & Auto-Suggested Free Substitutes */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#1e3a8a]" />
              <h3 className="text-sm font-bold text-slate-900">
                پۆلە کاریگەربووەکان و پێشنیاری مامۆستای جێگرەوە
              </h3>
            </div>
            {affectedEntries.length > 0 && (
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                پڕکراوەتەوە: {toKurdishDigits(coveredCount)} / {toKurdishDigits(affectedEntries.length)} وانە
              </span>
            )}
          </div>

          {plan.absentTeacherIds.length === 0 ? (
            <div className="py-16 text-center">
              <UserCheck className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <div className="text-sm font-semibold text-slate-700">
                هیچ مامۆستایەک وەک مۆڵەتدار دیاری نەکراوە
              </div>
              <p className="mt-1 text-xs text-slate-500">
                لە لیستەکەی تەنیشتەوە مامۆستا غایبەکان هەڵبژێرە تا پۆلەکانیان و مامۆستایانی بەتاڵ پیشان بدرێن.
              </p>
            </div>
          ) : affectedEntries.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-600">
              مامۆستا هەڵبژێردراوەکان لە ڕۆژی {getDayName(plan.dayId)} هیچ وانەیەکیان لە خشتەکەدا نییە.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {affectedEntries.map((entry) => {
                const cls = classMap.get(entry.classId);
                const subj = subjectMap.get(entry.subjectId);
                const absentTeacher = teacherMap.get(entry.teacherId);
                const timing = timeStructure.periodTimings.find((t) => t.period === entry.period);
                const candidates = getRankedFreeTeachers(entry);
                const chosenSubId = plan.substitutes[entry.id] ?? '';
                const chosenTeacher = chosenSubId ? teacherMap.get(chosenSubId) : undefined;

                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      chosenTeacher
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                          <span className="text-[#1e3a8a]">{getPeriodLabel(entry.period)}</span>
                          {timing && (
                            <span className="text-xs font-normal text-slate-500 tabular-nums" dir="ltr">
                              ({timing.startTime} - {timing.endTime})
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{cls?.name ?? '—'}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className="rounded px-2 py-0.5 text-xs font-bold"
                            style={{
                              backgroundColor: subj?.color ?? '#f1f5f9',
                              color: subj?.textColor ?? '#0f172a',
                            }}
                          >
                            {subj?.name ?? '—'}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-600">
                          مامۆستای غایب: <strong className="text-red-700">{absentTeacher?.name ?? '—'}</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={chosenSubId}
                          onChange={(e) => assignSubstitute(entry.id, e.target.value)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold focus:outline-none ${
                            chosenSubId
                              ? 'border-emerald-300 bg-white text-emerald-800'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          <option value="">— دیاریکردنی جێگرەوە —</option>
                          {candidates.map((c) => (
                            <option key={c.teacher.id} value={c.teacher.id}>
                              {c.teacher.name}
                              {c.teachesSameSubject ? ' (هەمان پسپۆڕی)' : ''}
                              {` · ${toKurdishDigits(c.todayLessonCount)} وانە ئەمڕۆ`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Smart Quick-Pick Suggested Free Teachers */}
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <div className="mb-2 text-[11px] font-semibold text-slate-500">
                        مامۆستایانی بەتاڵ لەم وانەیەدا ({toKurdishDigits(candidates.length)} مامۆستا):
                      </div>

                      {candidates.length === 0 ? (
                        <div className="text-xs font-medium text-amber-700">
                          هیچ مامۆستایەکی بەتاڵ لەم کاتەدا بەردەست نییە.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {candidates.slice(0, 6).map((c) => {
                            const isPicked = chosenSubId === c.teacher.id;
                            return (
                              <button
                                key={c.teacher.id}
                                type="button"
                                onClick={() => assignSubstitute(entry.id, isPicked ? '' : c.teacher.id)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                                  isPicked
                                    ? 'border-emerald-600 bg-emerald-600 font-bold text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1e3a8a] hover:bg-blue-50'
                                }`}
                              >
                                {isPicked && <CheckCircle2 className="h-3.5 w-3.5" />}
                                <span className="font-semibold">{c.teacher.name}</span>
                                <span className={`text-[10px] ${isPicked ? 'text-emerald-100' : 'text-slate-500'}`}>
                                  {c.teachesSameSubject
                                    ? '· هەمان پسپۆڕی'
                                    : c.hasLessonsToday
                                      ? `· ${toKurdishDigits(c.todayLessonCount)} وانە`
                                      : '· لە خشتەی ئەمڕۆدا بەتاڵە'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {chosenTeacher && chosenTeacher.phone && (
                        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-800">
                          <Phone className="h-3.5 w-3.5" />
                          <span>پەیوەندی بە جێگرەوە ({chosenTeacher.name}):</span>
                          <span className="font-semibold tabular-nums" dir="ltr">
                            {chosenTeacher.phone}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
