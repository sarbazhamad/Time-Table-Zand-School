import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  AvailabilityStatus,
  DayId,
  LessonAssignment,
  Teacher,
  TeacherType,
  TimeStructure,
} from '../types/timetable';
import {
  getDayName,
  getPeriodShortLabel,
  slotKey,
  toKurdishDigits,
  uid,
} from '../utils/kurdish';

interface TeachersTabProps {
  teachers: Teacher[];
  assignments: LessonAssignment[];
  timeStructure: TimeStructure;
  onAddTeacher: (teacher: Teacher) => void;
  onUpdateTeacher: (teacher: Teacher) => void;
  onDeleteTeacher: (teacherId: string) => void;
}

const NEXT_STATUS: Record<AvailabilityStatus, AvailabilityStatus> = {
  available: 'unavailable',
  unavailable: 'avoid',
  avoid: 'available',
};

export const TeachersTab: React.FC<TeachersTabProps> = ({
  teachers,
  assignments,
  timeStructure,
  onAddTeacher,
  onUpdateTeacher,
  onDeleteTeacher,
}) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | TeacherType>('all');
  const [paintMode, setPaintMode] = useState<'cycle' | AvailabilityStatus>('cycle');

  // New teacher form state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newType, setNewType] = useState<TeacherType>('permanent');
  const [newMaxDay, setNewMaxDay] = useState(5);
  const [newMaxConsec, setNewMaxConsec] = useState(3);

  const filteredTeachers = useMemo(() => {
    return teachers.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (searchQuery.trim() && !t.name.includes(searchQuery.trim()) && !t.phone.includes(searchQuery.trim())) {
        return false;
      }
      return true;
    });
  }, [teachers, filterType, searchQuery]);

  const activeTeacher = useMemo(
    () => teachers.find((t) => t.id === selectedTeacherId) ?? teachers[0] ?? null,
    [teachers, selectedTeacherId]
  );

  const assignedByTeacher = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments) {
      map.set(a.teacherId, (map.get(a.teacherId) ?? 0) + a.weeklyPeriods);
    }
    return map;
  }, [assignments]);

  const countAvailability = (teacher: Teacher) => {
    let green = 0;
    let yellow = 0;
    let red = 0;
    for (const d of timeStructure.activeDays) {
      for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
        const st = teacher.availability[slotKey(d, p)] ?? 'available';
        if (st === 'available') green++;
        else if (st === 'avoid') yellow++;
        else red++;
      }
    }
    return { green, yellow, red, usable: green + yellow };
  };

  const handleCreateTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const t: Teacher = {
      id: uid('t'),
      name: newName.trim(),
      phone: newPhone.trim(),
      type: newType,
      maxLessonsPerDay: Math.max(1, Math.min(timeStructure.periodsPerDay, newMaxDay)),
      maxConsecutiveLessons: Math.max(1, Math.min(timeStructure.periodsPerDay, newMaxConsec)),
      availability: {},
    };
    onAddTeacher(t);
    setSelectedTeacherId(t.id);
    setNewName('');
    setNewPhone('');
  };

  const handleCellClick = (teacher: Teacher, dayId: DayId, period: number) => {
    const k = slotKey(dayId, period);
    const current: AvailabilityStatus = teacher.availability[k] ?? 'available';
    const nextStatus = paintMode === 'cycle' ? NEXT_STATUS[current] : paintMode;
    const nextAvail = { ...teacher.availability };
    if (nextStatus === 'available') {
      delete nextAvail[k];
    } else {
      nextAvail[k] = nextStatus;
    }
    onUpdateTeacher({ ...teacher, availability: nextAvail });
  };

  const toggleDayAvailability = (teacher: Teacher, dayId: DayId) => {
    let allUnavailable = true;
    for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
      if ((teacher.availability[slotKey(dayId, p)] ?? 'available') !== 'unavailable') {
        allUnavailable = false;
        break;
      }
    }
    const nextAvail = { ...teacher.availability };
    for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
      const k = slotKey(dayId, p);
      if (allUnavailable) {
        delete nextAvail[k];
      } else {
        nextAvail[k] = 'unavailable';
      }
    }
    onUpdateTeacher({ ...teacher, availability: nextAvail });
  };

  const togglePeriodColumnAvailability = (teacher: Teacher, period: number) => {
    let allUnavailable = true;
    for (const dayId of timeStructure.activeDays) {
      if ((teacher.availability[slotKey(dayId, period)] ?? 'available') !== 'unavailable') {
        allUnavailable = false;
        break;
      }
    }
    const nextAvail = { ...teacher.availability };
    for (const dayId of timeStructure.activeDays) {
      const k = slotKey(dayId, period);
      if (allUnavailable) {
        delete nextAvail[k];
      } else {
        nextAvail[k] = 'unavailable';
      }
    }
    onUpdateTeacher({ ...teacher, availability: nextAvail });
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Right Column: Add Teacher + Searchable Directory */}
      <div className="space-y-6 xl:col-span-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
            <UserPlus className="h-5 w-5 text-[#1e3a8a]" />
            <h2 className="text-base font-bold text-slate-900">زیادکردنی مامۆستای نوێ</h2>
          </div>

          <form onSubmit={handleCreateTeacher} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">ناوی تەواوی مامۆستا</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="بۆ نموونە: سەرباز حمد احمد"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ژمارەی مۆبایل (بە دڵخواز)
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0750 000 0000"
                  dir="ltr"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-sm tabular-nums focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">جۆری مامۆستا</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as TeacherType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none"
                >
                  <option value="permanent">مامۆستای میلاک</option>
                  <option value="visiting">مامۆستای میوان / وانەبێژ</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  زۆرترین وانە لە ڕۆژێکدا
                </label>
                <input
                  type="number"
                  min={1}
                  max={timeStructure.periodsPerDay}
                  value={newMaxDay}
                  onChange={(e) => setNewMaxDay(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  زۆرترین وانەی بەسەریەکەوە
                </label>
                <input
                  type="number"
                  min={1}
                  max={timeStructure.periodsPerDay}
                  value={newMaxConsec}
                  onChange={(e) => setNewMaxConsec(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172e6e]"
            >
              <Plus className="h-4 w-4" />
              زیادکردنی مامۆستا
            </button>
          </form>
        </section>

        {/* Teacher Directory */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="space-y-3 border-b border-slate-100 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">لیستی مامۆستایان</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {toKurdishDigits(filteredTeachers.length)} لە {toKurdishDigits(teachers.length)}
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="گەڕان بەدوای ناو یان ژمارە..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-xs text-slate-800 focus:border-[#1e3a8a] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'all', label: 'هەمووی' },
                  { id: 'permanent', label: 'میلاک' },
                  { id: 'visiting', label: 'میوان / وانەبێژ' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filterType === tab.id
                      ? 'bg-white text-[#1e3a8a] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTeachers.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              هیچ مامۆستایەک نەدۆزرایەوە.
            </div>
          ) : (
            <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto">
              {filteredTeachers.map((teacher) => {
                const isSelected = activeTeacher?.id === teacher.id;
                const assigned = assignedByTeacher.get(teacher.id) ?? 0;
                const { usable } = countAvailability(teacher);
                const overLimit = assigned > usable;

                return (
                  <div
                    key={teacher.id}
                    className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors ${
                      isSelected ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTeacherId(teacher.id)}
                      className="min-w-0 flex-1 text-right"
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">{teacher.name}</span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                        <span className={teacher.type === 'visiting' ? 'font-medium text-amber-700' : ''}>
                          {teacher.type === 'permanent' ? 'میلاک' : 'میوان / وانەبێژ'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={overLimit ? 'font-semibold text-red-600' : ''}>
                          {toKurdishDigits(assigned)} وانە (بەردەست: {toKurdishDigits(usable)})
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteTeacher(teacher.id)}
                      className="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="سڕینەوەی مامۆستا"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Left Column: Selected Teacher Details & Interactive Availability Matrix */}
      <div className="xl:col-span-7">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          {!activeTeacher ? (
            <div className="py-16 text-center text-sm text-slate-500">
              مامۆستایەک هەڵبژێرە بۆ ڕێکخستنی مەرجەکان و خشتەی کاتی بەردەستبوون.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Editable Profile & Workload Controls */}
              <div className="border-b border-slate-100 pb-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{activeTeacher.name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span>
                        {activeTeacher.type === 'permanent' ? 'مامۆستای میلاک' : 'مامۆستای میوان / وانەبێژ'}
                      </span>
                      {activeTeacher.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {activeTeacher.phone}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        بەشەوانەی هەفتانە: {toKurdishDigits(assignedByTeacher.get(activeTeacher.id) ?? 0)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">ناو</label>
                    <input
                      type="text"
                      value={activeTeacher.name}
                      onChange={(e) => onUpdateTeacher({ ...activeTeacher, name: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-[#1e3a8a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">مۆبایل</label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={activeTeacher.phone}
                      onChange={(e) => onUpdateTeacher({ ...activeTeacher, phone: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-left text-sm tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">جۆر</label>
                    <select
                      value={activeTeacher.type}
                      onChange={(e) =>
                        onUpdateTeacher({ ...activeTeacher, type: e.target.value as TeacherType })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-[#1e3a8a] focus:outline-none"
                    >
                      <option value="permanent">مامۆستای میلاک</option>
                      <option value="visiting">میوان / وانەبێژ</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block truncate text-xs font-semibold text-slate-600" title="زۆرترین وانە لە ڕۆژێکدا">
                        زۆرترین/ڕۆژ
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={timeStructure.periodsPerDay}
                        value={activeTeacher.maxLessonsPerDay}
                        onChange={(e) =>
                          onUpdateTeacher({
                            ...activeTeacher,
                            maxLessonsPerDay: Math.max(
                              1,
                              Math.min(timeStructure.periodsPerDay, Number(e.target.value) || 1)
                            ),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block truncate text-xs font-semibold text-slate-600" title="زۆرترین وانەی بەسەریەکەوە">
                        بەسەریەکەوە
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={timeStructure.periodsPerDay}
                        value={activeTeacher.maxConsecutiveLessons}
                        onChange={(e) =>
                          onUpdateTeacher({
                            ...activeTeacher,
                            maxConsecutiveLessons: Math.max(
                              1,
                              Math.min(timeStructure.periodsPerDay, Number(e.target.value) || 1)
                            ),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Availability Grid Controls */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">خشتەی کاتی بەردەستبوون</h3>
                    <p className="text-xs text-slate-500">
                      کلیک لە خانەکان بکە بۆ گۆڕینی دۆخی بەردەستبوون، یان کلیک لە ناوی ڕۆژ/وانە بکە بۆ پشوودان بە هەموو ڕیزەکە
                    </p>
                  </div>

                  {/* Quick Paint Brush Selector */}
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    {(
                      [
                        { id: 'cycle', label: 'گۆڕینی یەک لەدوای یەک' },
                        { id: 'available', label: 'بەردەستە' },
                        { id: 'unavailable', label: 'پشوو' },
                        { id: 'avoid', label: 'نەخوازراو' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setPaintMode(mode.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          paintMode === mode.id
                            ? 'bg-white text-[#1e3a8a] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Matrix */}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-center text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600">
                        <th className="border border-slate-200 px-3 py-2.5 text-right font-semibold">
                          ڕۆژ / وانە
                        </th>
                        {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => (
                          <th key={p} className="border border-slate-200 px-2 py-2.5 font-semibold whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => togglePeriodColumnAvailability(activeTeacher, p)}
                              className="hover:text-[#1e3a8a] hover:underline"
                              title="کلیک بکە بۆ گۆڕینی ئەم وانەیە لە هەموو ڕۆژەکاندا"
                            >
                              {getPeriodShortLabel(p)}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {timeStructure.activeDays.map((dayId) => (
                        <tr key={dayId}>
                          <td className="border border-slate-200 bg-slate-50/70 px-3 py-2 text-right font-semibold text-slate-800 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleDayAvailability(activeTeacher, dayId)}
                              className="hover:text-[#1e3a8a] hover:underline"
                              title="کلیک بکە بۆ پشوودان بە هەموو ئەم ڕۆژە"
                            >
                              {getDayName(dayId)}
                            </button>
                          </td>
                          {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                            const status: AvailabilityStatus =
                              activeTeacher.availability[slotKey(dayId, p)] ?? 'available';

                            return (
                              <td key={p} className="border border-slate-200 p-1">
                                <button
                                  type="button"
                                  onClick={() => handleCellClick(activeTeacher, dayId, p)}
                                  className={`flex h-12 w-full flex-col items-center justify-center rounded-md border text-[11px] font-semibold transition-colors ${
                                    status === 'available'
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : status === 'unavailable'
                                        ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                                        : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  }`}
                                >
                                  {status === 'available' && (
                                    <>
                                      <Check className="mb-0.5 h-3.5 w-3.5" />
                                      <span>بەردەستە</span>
                                    </>
                                  )}
                                  {status === 'unavailable' && (
                                    <>
                                      <XCircle className="mb-0.5 h-3.5 w-3.5" />
                                      <span>پشوو</span>
                                    </>
                                  )}
                                  {status === 'avoid' && (
                                    <>
                                      <AlertCircle className="mb-0.5 h-3.5 w-3.5" />
                                      <span>نەخوازراو</span>
                                    </>
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Legend & Reset */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex flex-wrap items-center gap-4 text-slate-600 tabular-nums">
                    {(() => {
                      const c = countAvailability(activeTeacher);
                      return (
                        <>
                          <span className="font-medium text-emerald-700">
                            سەوز (بەردەستە): {toKurdishDigits(c.green)}
                          </span>
                          <span className="font-medium text-red-700">
                            سوور (مەرجی توند - پشوو): {toKurdishDigits(c.red)}
                          </span>
                          <span className="font-medium text-amber-700">
                            زەرد (مەرجی نەرم - نەخوازراو): {toKurdishDigits(c.yellow)}
                          </span>
                        </>
                      );
                    })()}
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpdateTeacher({ ...activeTeacher, availability: {} })}
                    className="font-semibold text-[#1e3a8a] hover:underline"
                  >
                    کردنەوەی هەموو کاتەکان (سەوز)
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
