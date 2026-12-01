import React, { useMemo, useState } from 'react';
import { Ban, Check, Edit3, Plus, School, Trash2, X } from 'lucide-react';
import {
  ClassSection,
  DayId,
  LessonAssignment,
  TimeStructure,
} from '../types/timetable';
import { CLASS_COLORS } from '../data/defaultData';
import {
  getDayName,
  getPeriodShortLabel,
  slotKey,
  toKurdishDigits,
  uid,
} from '../utils/kurdish';

interface ClassesTabProps {
  classes: ClassSection[];
  assignments: LessonAssignment[];
  timeStructure: TimeStructure;
  onAddClass: (cls: ClassSection) => void;
  onUpdateClass: (cls: ClassSection) => void;
  onDeleteClass: (classId: string) => void;
}

export const ClassesTab: React.FC<ClassesTabProps> = ({
  classes,
  assignments,
  timeStructure,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id ?? '');
  const [grade, setGrade] = useState('پۆلی ١٠');
  const [section, setSection] = useState('');
  const [color, setColor] = useState(CLASS_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(CLASS_COLORS[0]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null,
    [classes, selectedClassId]
  );

  const assignedByClass = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments) {
      map.set(a.classId, (map.get(a.classId) ?? 0) + a.weeklyPeriods);
    }
    return map;
  }, [assignments]);

  const totalWeeklySlots = timeStructure.activeDays.length * timeStructure.periodsPerDay;

  const getAvailableSlots = (cls: ClassSection) => {
    let blocked = 0;
    for (const dayId of timeStructure.activeDays) {
      for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
        if (cls.blockedSlots[slotKey(dayId, p)]) blocked++;
      }
    }
    return totalWeeklySlots - blocked;
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const g = grade.trim();
    const s = section.trim();
    if (!g) return;
    const fullName = s ? `${g} - ${s}` : g;
    const newCls: ClassSection = {
      id: uid('cls'),
      name: fullName,
      grade: g,
      section: s,
      color,
      blockedSlots: {},
    };
    onAddClass(newCls);
    setSelectedClassId(newCls.id);
    setSection('');
    setColor(CLASS_COLORS[(classes.length + 1) % CLASS_COLORS.length]);
  };

  const toggleBlockedSlot = (cls: ClassSection, dayId: DayId, period: number) => {
    const key = slotKey(dayId, period);
    const nextBlocked = { ...cls.blockedSlots };
    if (nextBlocked[key]) {
      delete nextBlocked[key];
    } else {
      nextBlocked[key] = true;
    }
    onUpdateClass({ ...cls, blockedSlots: nextBlocked });
  };

  const toggleWholeDayBlocked = (cls: ClassSection, dayId: DayId) => {
    let allBlocked = true;
    for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
      if (!cls.blockedSlots[slotKey(dayId, p)]) {
        allBlocked = false;
        break;
      }
    }
    const nextBlocked = { ...cls.blockedSlots };
    for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
      if (allBlocked) {
        delete nextBlocked[slotKey(dayId, p)];
      } else {
        nextBlocked[slotKey(dayId, p)] = true;
      }
    }
    onUpdateClass({ ...cls, blockedSlots: nextBlocked });
  };

  const startEdit = (cls: ClassSection) => {
    setEditingId(cls.id);
    setEditName(cls.name);
    setEditColor(cls.color);
  };

  const saveEdit = (cls: ClassSection) => {
    if (!editName.trim()) return;
    onUpdateClass({ ...cls, name: editName.trim(), color: editColor });
    setEditingId(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Right Column: Add Class + Class List */}
      <div className="space-y-6 xl:col-span-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
            <School className="h-5 w-5 text-[#1e3a8a]" />
            <h2 className="text-base font-bold text-slate-900">زیادکردنی پۆل و هۆبەی نوێ</h2>
          </div>

          <form onSubmit={handleAdd} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">قۆناغ / پۆل</label>
                <input
                  type="text"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  placeholder="نموونە: پۆلی ١٠"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">هۆبە / لق</label>
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="نموونە: أ، ب، زانستی"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">ڕەنگی ناسێنەر</span>
              <div className="flex flex-wrap items-center gap-2">
                {CLASS_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-lg transition-transform ${
                      color === c ? 'ring-2 ring-slate-900 ring-offset-2 scale-105' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`هەڵبژاردنی ڕەنگ ${c}`}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172e6e]"
            >
              <Plus className="h-4 w-4" />
              زیادکردنی پۆل
            </button>
          </form>
        </section>

        {/* Class Directory */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">لیستی پۆلەکان</h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {toKurdishDigits(classes.length)} پۆل
            </span>
          </div>

          {classes.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              هیچ پۆلێک زیاد نەکراوە. لە فۆرمەکەی سەرەوە یەکەم پۆل زیاد بکە.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {classes.map((cls) => {
                const isSelected = activeClass?.id === cls.id;
                const avail = getAvailableSlots(cls);
                const assigned = assignedByClass.get(cls.id) ?? 0;
                const blockedCount = totalWeeklySlots - avail;
                const isEditing = editingId === cls.id;

                return (
                  <div
                    key={cls.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex flex-1 flex-col gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-[#1e3a8a] focus:outline-none"
                        />
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            {CLASS_COLORS.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setEditColor(c)}
                                className={`h-5 w-5 rounded ${
                                  editColor === c ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                                }`}
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => saveEdit(cls)}
                              className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                              aria-label="پاشەکەوت"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                              aria-label="هەڵوەشاندنەوە"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedClassId(cls.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-right"
                        >
                          <span
                            className="h-8 w-2 shrink-0 rounded-sm"
                            style={{ backgroundColor: cls.color }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-slate-900">{cls.name}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                              <span className={assigned > avail ? 'font-semibold text-red-600' : ''}>
                                {toKurdishDigits(assigned)} / {toKurdishDigits(avail)} وانە
                              </span>
                              {blockedCount > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-amber-700">
                                    {toKurdishDigits(blockedCount)} کاتی داخراو
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(cls)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="دەستکاریکردن"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClass(cls.id)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="سڕینەوە"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Left Column: Class Blocked Slots Interactive Grid */}
      <div className="xl:col-span-7">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          {!activeClass ? (
            <div className="py-16 text-center text-sm text-slate-500">
              پۆلێک هەڵبژێرە بۆ بەڕێوەبردنی کاتە کراوە و داخراوەکانی.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span
                    className="h-9 w-2.5 rounded-sm"
                    style={{ backgroundColor: activeClass.color }}
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      کاتە داخراوەکانی {activeClass.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      کلیک لە هەر خانەیەک بکە بۆ داخستنی (بۆ نموونە زووتر گەڕانەوە لە وانەی شەشەمی پێنجشەممە)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-medium text-slate-600 tabular-nums">
                  <span>کاتی کراوە: {toKurdishDigits(getAvailableSlots(activeClass))}</span>
                  <span aria-hidden="true">·</span>
                  <span>دابەشکراو: {toKurdishDigits(assignedByClass.get(activeClass.id) ?? 0)}</span>
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-collapse text-center text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600">
                      <th className="border border-slate-200 px-3 py-2.5 text-right font-semibold">
                        ڕۆژ / وانە
                      </th>
                      {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => (
                        <th key={p} className="border border-slate-200 px-2 py-2.5 font-semibold whitespace-nowrap">
                          {getPeriodShortLabel(p)}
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
                            onClick={() => toggleWholeDayBlocked(activeClass, dayId)}
                            className="hover:text-[#1e3a8a] hover:underline"
                            title="کلیک بکە بۆ گۆڕینی تەواوی ئەم ڕۆژە"
                          >
                            {getDayName(dayId)}
                          </button>
                        </td>
                        {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                          const isBlocked = !!activeClass.blockedSlots[slotKey(dayId, p)];
                          return (
                            <td key={p} className="border border-slate-200 p-1">
                              <button
                                type="button"
                                onClick={() => toggleBlockedSlot(activeClass, dayId, p)}
                                className={`flex h-11 w-full flex-col items-center justify-center rounded-md border text-[11px] font-semibold transition-colors ${
                                  isBlocked
                                    ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                                    : 'border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-100/70'
                                }`}
                              >
                                {isBlocked ? (
                                  <>
                                    <Ban className="mb-0.5 h-3.5 w-3.5" />
                                    <span>داخراو</span>
                                  </>
                                ) : (
                                  <>
                                    <Check className="mb-0.5 h-3.5 w-3.5" />
                                    <span>کراوە</span>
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span>ئامۆژگاری: کلیک لە ناوی ڕۆژەکە بکە بۆ داخستن یان کردنەوەی هەموو وانەکانی ئەو ڕۆژە.</span>
                <button
                  type="button"
                  onClick={() => onUpdateClass({ ...activeClass, blockedSlots: {} })}
                  className="font-semibold text-[#1e3a8a] hover:underline"
                >
                  کردنەوەی هەموو کاتەکان
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
