import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ClassSection,
  LessonAssignment,
  Subject,
  Teacher,
  TimeStructure,
} from '../types/timetable';
import { SUBJECT_PALETTES } from '../data/defaultData';
import { slotKey, toKurdishDigits, uid } from '../utils/kurdish';

interface SubjectsAssignmentsTabProps {
  subjects: Subject[];
  teachers: Teacher[];
  classes: ClassSection[];
  assignments: LessonAssignment[];
  timeStructure: TimeStructure;
  onAddSubject: (subject: Subject) => void;
  onUpdateSubject: (subject: Subject) => void;
  onDeleteSubject: (subjectId: string) => void;
  onAddAssignment: (assignment: LessonAssignment) => void;
  onUpdateAssignment: (assignment: LessonAssignment) => void;
  onDeleteAssignment: (assignmentId: string) => void;
}

export const SubjectsAssignmentsTab: React.FC<SubjectsAssignmentsTabProps> = ({
  subjects,
  teachers,
  classes,
  assignments,
  timeStructure,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddAssignment,
  onUpdateAssignment,
  onDeleteAssignment,
}) => {
  // New subject state
  const [subName, setSubName] = useState('');
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [isHeavy, setIsHeavy] = useState(false);

  // Assignment Builder state
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers[0]?.id ?? '');
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id ?? '');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? '');
  const [weeklyPeriods, setWeeklyPeriods] = useState(3);
  const [isDouble, setIsDouble] = useState(false);
  const [filterClassId, setFilterClassId] = useState<string>('all');

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);

  const totalWeeklySlots = timeStructure.activeDays.length * timeStructure.periodsPerDay;

  const classQuotas = useMemo(() => {
    return classes.map((cls) => {
      let blocked = 0;
      for (const d of timeStructure.activeDays) {
        for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
          if (cls.blockedSlots[slotKey(d, p)]) blocked++;
        }
      }
      const capacity = totalWeeklySlots - blocked;
      const assigned = assignments
        .filter((a) => a.classId === cls.id)
        .reduce((sum, a) => sum + a.weeklyPeriods, 0);
      return { cls, capacity, assigned };
    });
  }, [classes, assignments, timeStructure, totalWeeklySlots]);

  const teacherQuotas = useMemo(() => {
    return teachers.map((t) => {
      let usableSlots = 0;
      let usableDays = 0;
      for (const d of timeStructure.activeDays) {
        let dayOk = false;
        for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
          if ((t.availability[slotKey(d, p)] ?? 'available') !== 'unavailable') {
            usableSlots++;
            dayOk = true;
          }
        }
        if (dayOk) usableDays++;
      }
      const maxCap = Math.min(usableSlots, usableDays * t.maxLessonsPerDay);
      const assigned = assignments
        .filter((a) => a.teacherId === t.id)
        .reduce((sum, a) => sum + a.weeklyPeriods, 0);
      return { teacher: t, maxCap, assigned };
    });
  }, [teachers, assignments, timeStructure]);

  const filteredAssignments = useMemo(() => {
    if (filterClassId === 'all') return assignments;
    return assignments.filter((a) => a.classId === filterClassId);
  }, [assignments, filterClassId]);

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    const pal = SUBJECT_PALETTES[paletteIdx] ?? SUBJECT_PALETTES[0];
    const newSub: Subject = {
      id: uid('sub'),
      name: subName.trim(),
      shortName: subName.trim().slice(0, 12),
      color: pal.color,
      textColor: pal.textColor,
      borderColor: pal.borderColor,
      isHeavy,
    };
    onAddSubject(newSub);
    setSelectedSubjectId(newSub.id);
    setSubName('');
    setIsHeavy(false);
    setPaletteIdx((paletteIdx + 1) % SUBJECT_PALETTES.length);
  };

  const handleAddAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    const tId = selectedTeacherId || teachers[0]?.id;
    const sId = selectedSubjectId || subjects[0]?.id;
    const cId = selectedClassId || classes[0]?.id;
    if (!tId || !sId || !cId) return;

    const periods = isDouble ? Math.max(2, weeklyPeriods % 2 === 0 ? weeklyPeriods : weeklyPeriods + 1) : Math.max(1, weeklyPeriods);

    onAddAssignment({
      id: uid('as'),
      teacherId: tId,
      subjectId: sId,
      classId: cId,
      weeklyPeriods: periods,
      isDouble,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Split: Subject Catalog + Assignment Builder */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Subject Manager */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#1e3a8a]" />
              <h2 className="text-base font-bold text-slate-900">بابەتەکان و ڕەنگی پاستێل</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">{toKurdishDigits(subjects.length)} بابەت</span>
          </div>

          <form onSubmit={handleAddSubject} className="mt-4 space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="ناوی بابەت (نموونە: بیرکاری، فیزیا...)"
                required
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172e6e] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                زیادکردن
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {SUBJECT_PALETTES.map((p, idx) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setPaletteIdx(idx)}
                    title={p.name}
                    className={`h-6 w-6 rounded-md border transition-transform ${
                      paletteIdx === idx ? 'ring-2 ring-[#1e3a8a] ring-offset-1 scale-105' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: p.color, borderColor: p.borderColor }}
                  />
                ))}
              </div>

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={isHeavy}
                  onChange={(e) => setIsHeavy(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1e3a8a] focus:ring-[#1e3a8a]"
                />
                <span>بابەتی قورس (باشترە بەیانیان)</span>
              </label>
            </div>
          </form>

          {/* Subject List */}
          <div className="mt-4 max-h-[260px] divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
            {subjects.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-6 w-6 shrink-0 rounded-md border"
                    style={{ backgroundColor: s.color, borderColor: s.borderColor }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">{s.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {s.isHeavy ? 'بابەتی قورس · لە وانەی کۆتایی دوور دەخرێتەوە' : 'بابەتی ئاسایی'}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSubject({ ...s, isHeavy: !s.isHeavy })}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      s.isHeavy
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {s.isHeavy ? 'قورس' : 'ئاسایی'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSubject(s.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="سڕینەوەی بابەت"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Assignment Builder */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
            <Layers className="h-5 w-5 text-[#1e3a8a]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">دروستکەری دابەشکردنی بەشەوانەکان</h2>
              <p className="text-xs text-slate-500">
                دیاریکردنی [مامۆستا] + [بابەت] + [پۆل] + [ژمارەی وانەی هەفتانە] لەگەڵ پشتگیری وانەی دووانە (دەبڵ)
              </p>
            </div>
          </div>

          {teachers.length === 0 || subjects.length === 0 || classes.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              بۆ دابەشکردنی بەشەوانەکان، سەرەتا پێویستە لانیکەم پۆلێک، مامۆستایەک و بابەتێک هەبێت.
            </div>
          ) : (
            <form onSubmit={handleAddAssignment} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">مامۆستا</label>
                  <select
                    value={selectedTeacherId || teachers[0]?.id}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">بابەت</label>
                  <select
                    value={selectedSubjectId || subjects[0]?.id}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">پۆل / هۆبە</label>
                  <select
                    value={selectedClassId || classes[0]?.id}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">وانەی هەفتانە</label>
                  <input
                    type="number"
                    min={isDouble ? 2 : 1}
                    max={12}
                    step={isDouble ? 2 : 1}
                    value={weeklyPeriods}
                    onChange={(e) => setWeeklyPeriods(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={isDouble}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsDouble(checked);
                      if (checked && weeklyPeriods < 2) setWeeklyPeriods(2);
                      else if (checked && weeklyPeriods % 2 !== 0) setWeeklyPeriods(weeklyPeriods + 1);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-[#1e3a8a] focus:ring-[#1e3a8a]"
                  />
                  <span>وانەی دووانە (٢ وانەی بەسەریەکەوە — بۆ تاقیگە، کۆمپیوتەر، هونەر و وەرزش)</span>
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-2 text-xs font-semibold text-white hover:bg-[#172e6e] whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  زیادکردنی بەشەوانە
                </button>
              </div>
            </form>
          )}

          {/* Assignments List Table */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                بەشەوانە دابەشکراوەکان ({toKurdishDigits(filteredAssignments.length)})
              </h3>
              <select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#1e3a8a] focus:outline-none"
              >
                <option value="all">هەموو پۆلەکان</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-[290px] overflow-auto">
              <table className="w-full border-collapse text-right text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr className="border-b border-slate-200">
                    <th className="py-2.5 px-3 font-semibold">پۆل</th>
                    <th className="py-2.5 px-3 font-semibold">بابەت</th>
                    <th className="py-2.5 px-3 font-semibold">مامۆستا</th>
                    <th className="py-2.5 px-3 font-semibold text-center">وانەی هەفتانە</th>
                    <th className="py-2.5 px-3 font-semibold text-center">وانەی دووانە</th>
                    <th className="py-2.5 px-2 font-semibold text-center">لابردن</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssignments.map((a) => {
                    const cls = classMap.get(a.classId);
                    const sub = subjectMap.get(a.subjectId);
                    const t = teacherMap.get(a.teacherId);
                    return (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {cls?.name ?? '—'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className="inline-block rounded px-2 py-0.5 font-semibold"
                            style={{
                              backgroundColor: sub?.color ?? '#f1f5f9',
                              color: sub?.textColor ?? '#1e293b',
                            }}
                          >
                            {sub?.name ?? '—'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-700 whitespace-nowrap">{t?.name ?? '—'}</td>
                        <td className="py-2 px-3 text-center">
                          <input
                            type="number"
                            min={a.isDouble ? 2 : 1}
                            max={12}
                            step={a.isDouble ? 2 : 1}
                            value={a.weeklyPeriods}
                            onChange={(e) =>
                              onUpdateAssignment({
                                ...a,
                                weeklyPeriods: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-16 rounded border border-slate-200 px-2 py-1 text-center font-semibold tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={a.isDouble}
                            onChange={(e) =>
                              onUpdateAssignment({
                                ...a,
                                isDouble: e.target.checked,
                                weeklyPeriods:
                                  e.target.checked && a.weeklyPeriods < 2 ? 2 : a.weeklyPeriods,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#1e3a8a]"
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteAssignment(a.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="سڕینەوە"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {/* Live Quota Progress Bars — Classes & Teachers */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Class Quotas */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">بەشەوانەی هەفتانەی پۆلەکان</h2>
              <p className="text-xs text-slate-500">چاودێری ڕاستەوخۆ بۆ ڕێگریکردن لە زێدەڕۆیی لە ژمارەی وانەکان</p>
            </div>
          </div>

          <div className="space-y-3.5">
            {classQuotas.map(({ cls, capacity, assigned }) => {
              const pct = capacity === 0 ? 0 : Math.min(100, Math.round((assigned / capacity) * 100));
              const isOver = assigned > capacity;
              const isFull = assigned === capacity && capacity > 0;
              return (
                <div key={cls.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <span
                        className="h-3 w-3 rounded-xs"
                        style={{ backgroundColor: cls.color }}
                      />
                      <span>{cls.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-semibold tabular-nums">
                      {isOver ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                      ) : isFull ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : null}
                      <span className={isOver ? 'text-red-600' : isFull ? 'text-emerald-700' : 'text-slate-700'}>
                        {toKurdishDigits(assigned)} / {toKurdishDigits(capacity)} وانە دابەشکراوە
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-red-600' : isFull ? 'bg-emerald-600' : 'bg-[#1e3a8a]'
                      }`}
                      style={{ width: `${isOver ? 100 : pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Teacher Weekly Loads */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">کۆی بەشەوانەی هەفتانەی مامۆستایان</h2>
              <p className="text-xs text-slate-500">بەراوردی وانەی دابەشکراو لەگەڵ توانای بەردەستی هەر مامۆستایەک</p>
            </div>
          </div>

          <div className="max-h-[320px] space-y-3 overflow-y-auto pl-1">
            {teacherQuotas.map(({ teacher, maxCap, assigned }) => {
              const pct = maxCap === 0 ? 0 : Math.min(100, Math.round((assigned / maxCap) * 100));
              const isOver = assigned > maxCap;
              return (
                <div key={teacher.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">{teacher.name}</span>
                      <span className="text-[11px] text-slate-500">
                        ({teacher.type === 'permanent' ? 'میلاک' : 'میوان'})
                      </span>
                    </div>
                    <span
                      className={`font-semibold tabular-nums ${
                        isOver ? 'text-red-600' : 'text-slate-700'
                      }`}
                    >
                      {toKurdishDigits(assigned)} / {toKurdishDigits(maxCap)} وانە
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-red-600' : teacher.type === 'visiting' ? 'bg-[#d97706]' : 'bg-[#1e3a8a]'
                      }`}
                      style={{ width: `${isOver ? 100 : pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
