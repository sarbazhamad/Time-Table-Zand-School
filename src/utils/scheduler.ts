import {
  ClassSection,
  DayId,
  DiagnosticItem,
  LessonAssignment,
  ScheduleStats,
  SchedulerResult,
  Subject,
  Teacher,
  TimeStructure,
  TimetableEntry,
} from '../types/timetable';
import { getDayName, slotKey, toKurdishDigits, uid } from './kurdish';

interface ScheduleUnit {
  unitId: string;
  assignmentId: string;
  classId: string;
  teacherId: string;
  subjectId: string;
  duration: 1 | 2;
  isHeavy: boolean;
  teacherType: 'permanent' | 'visiting';
  difficultyScore: number;
}

export interface SlotSwapEvaluation {
  canMoveOrSwap: boolean;
  reason?: string;
  mode: 'move' | 'swap' | 'same' | 'invalid';
}

function getTeacherAvailability(teacher: Teacher, dayId: DayId, period: number) {
  return teacher.availability[slotKey(dayId, period)] ?? 'available';
}

function countClassAvailableSlots(cls: ClassSection, timeStructure: TimeStructure): number {
  let count = 0;
  for (const dayId of timeStructure.activeDays) {
    for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
      if (!cls.blockedSlots[slotKey(dayId, p)]) count++;
    }
  }
  return count;
}

function countTeacherAvailableSlots(teacher: Teacher, timeStructure: TimeStructure): {
  totalUsable: number;
  greenSlots: number;
  usableDays: number;
} {
  let totalUsable = 0;
  let greenSlots = 0;
  let usableDays = 0;
  for (const dayId of timeStructure.activeDays) {
    let dayHasSlot = false;
    for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
      const status = getTeacherAvailability(teacher, dayId, p);
      if (status !== 'unavailable') {
        totalUsable++;
        dayHasSlot = true;
        if (status === 'available') greenSlots++;
      }
    }
    if (dayHasSlot) usableDays++;
  }
  return { totalUsable, greenSlots, usableDays };
}

/**
 * Counts consecutive run length and total internal gaps for a sorted list of periods on one day.
 */
function analyzeDayPeriods(periods: number[]): { maxConsecutive: number; gaps: number } {
  if (periods.length === 0) return { maxConsecutive: 0, gaps: 0 };
  const sorted = [...periods].sort((a, b) => a - b);
  let maxConsec = 1;
  let curConsec = 1;
  let gaps = 0;
  for (let i = 1; i < sorted.length; i++) {
    const diff = sorted[i] - sorted[i - 1];
    if (diff === 1) {
      curConsec++;
      if (curConsec > maxConsec) maxConsec = curConsec;
    } else if (diff > 1) {
      gaps += diff - 1;
      curConsec = 1;
    }
  }
  return { maxConsecutive: maxConsec, gaps };
}

/**
 * Pre-flight mathematical diagnostics before or alongside scheduling.
 */
export function analyzeConstraints(
  timeStructure: TimeStructure,
  classes: ClassSection[],
  teachers: Teacher[],
  subjects: Subject[],
  assignments: LessonAssignment[],
  lockedEntries: TimetableEntry[]
): DiagnosticItem[] {
  const diagnostics: DiagnosticItem[] = [];
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  // 1. Check class total quotas vs available slots
  const classAssigned = new Map<string, number>();
  const teacherAssigned = new Map<string, number>();

  for (const a of assignments) {
    classAssigned.set(a.classId, (classAssigned.get(a.classId) ?? 0) + a.weeklyPeriods);
    teacherAssigned.set(a.teacherId, (teacherAssigned.get(a.teacherId) ?? 0) + a.weeklyPeriods);
  }

  for (const cls of classes) {
    const needed = classAssigned.get(cls.id) ?? 0;
    const avail = countClassAvailableSlots(cls, timeStructure);
    if (needed > avail) {
      diagnostics.push({
        id: `cls_over_${cls.id}`,
        severity: 'error',
        title: `زێدەڕۆیی لە ژمارەی وانەکانی ${cls.name}`,
        detail: `${cls.name} پێویستی بە ${toKurdishDigits(needed)} وانەی هەفتانەیە، بەڵام تەنها ${toKurdishDigits(avail)} کاتی کراوەی هەیە.`,
      });
    }
  }

  // 2. Check teacher total quotas vs available slots and daily limits
  for (const t of teachers) {
    const needed = teacherAssigned.get(t.id) ?? 0;
    if (needed === 0) continue;
    const { totalUsable, usableDays } = countTeacherAvailableSlots(t, timeStructure);
    if (needed > totalUsable) {
      diagnostics.push({
        id: `t_avail_${t.id}`,
        severity: 'error',
        title: `کەمی کاتی بەردەستی ${t.name}`,
        detail: `مامۆستا ${t.name} پێویستی بە ${toKurdishDigits(needed)} وانەیە بەڵام تەنها ${toKurdishDigits(totalUsable)} کاتی بەردەستی هەیە.`,
      });
    } else if (needed > usableDays * t.maxLessonsPerDay) {
      diagnostics.push({
        id: `t_daily_${t.id}`,
        severity: 'error',
        title: `سنووری وانەی ڕۆژانەی ${t.name}`,
        detail: `مامۆستا ${t.name} پێویستی بە ${toKurdishDigits(needed)} وانەیە، بەڵام لە ${toKurdishDigits(usableDays)} ڕۆژی بەردەستدا بە زۆرترین ${toKurdishDigits(t.maxLessonsPerDay)} وانە لە ڕۆژێکدا تەنها جێگای ${toKurdishDigits(usableDays * t.maxLessonsPerDay)} وانە دەبێتەوە.`,
      });
    }
  }

  // 3. Check double-lesson feasibility
  for (const a of assignments) {
    if (!a.isDouble || a.weeklyPeriods < 2) continue;
    const t = teacherMap.get(a.teacherId);
    const c = classMap.get(a.classId);
    const s = subjectMap.get(a.subjectId);
    if (!t || !c || !s) continue;
    if (t.maxConsecutiveLessons < 2 || t.maxLessonsPerDay < 2) {
      diagnostics.push({
        id: `dbl_limit_${a.id}`,
        severity: 'error',
        title: `دژایەتی وانەی دووانە بۆ ${t.name}`,
        detail: `بابەتی ${s.name} لە ${c.name} وەک وانەی دووانە (٢ وانەی بەسەریەکەوە) دیاریکراوە، بەڵام سنووری مامۆستا ${t.name} کەمترە لە ٢ وانە.`,
      });
      continue;
    }
    let validPairs = 0;
    for (const dayId of timeStructure.activeDays) {
      for (let p = 1; p < timeStructure.periodsPerDay; p++) {
        const cOk = !c.blockedSlots[slotKey(dayId, p)] && !c.blockedSlots[slotKey(dayId, p + 1)];
        const tOk =
          getTeacherAvailability(t, dayId, p) !== 'unavailable' &&
          getTeacherAvailability(t, dayId, p + 1) !== 'unavailable';
        if (cOk && tOk) validPairs++;
      }
    }
    const neededPairs = Math.floor(a.weeklyPeriods / 2);
    if (validPairs < neededPairs) {
      diagnostics.push({
        id: `dbl_slots_${a.id}`,
        severity: 'error',
        title: `نەبوونی جووتە کاتی بەردەست (${s.name} - ${c.name})`,
        detail: `پێویستە ${toKurdishDigits(neededPairs)} جووتە وانەی بەسەریەکەوە دابنرێت، بەڵام هاوبەشی کاتی بەردەستی مامۆستا ${t.name} و ${c.name} کەمترە.`,
      });
    }
  }

  // 4. Validate existing locked entries against active structure & hard rules
  const lockedTeacherSlots = new Set<string>();
  const lockedClassSlots = new Set<string>();
  for (const e of lockedEntries) {
    if (!timeStructure.activeDays.includes(e.dayId) || e.period > timeStructure.periodsPerDay) continue;
    const t = teacherMap.get(e.teacherId);
    const c = classMap.get(e.classId);
    const tKey = `${e.teacherId}|${e.dayId}|${e.period}`;
    const cKey = `${e.classId}|${e.dayId}|${e.period}`;
    if (lockedTeacherSlots.has(tKey)) {
      diagnostics.push({
        id: `lock_t_dup_${e.id}`,
        severity: 'error',
        title: `پێکدادان لە وانە قوفڵکراوەکاندا`,
        detail: `مامۆستا ${t?.name ?? ''} دوو وانەی قوفڵکراوی هەیە لە ڕۆژی ${getDayName(e.dayId)}، وانەی ${toKurdishDigits(e.period)}.`,
      });
    }
    if (lockedClassSlots.has(cKey)) {
      diagnostics.push({
        id: `lock_c_dup_${e.id}`,
        severity: 'error',
        title: `پێکدادان لە پۆلی قوفڵکراودا`,
        detail: `${c?.name ?? ''} دوو وانەی قوفڵکراوی هەیە لە ڕۆژی ${getDayName(e.dayId)}، وانەی ${toKurdishDigits(e.period)}.`,
      });
    }
    lockedTeacherSlots.add(tKey);
    lockedClassSlots.add(cKey);
  }

  return diagnostics;
}

/**
 * Evaluates full schedule statistics (hard conflicts, teacher gaps, soft constraint hits, completion).
 */
export function evaluateScheduleStats(
  timeStructure: TimeStructure,
  classes: ClassSection[],
  teachers: Teacher[],
  subjects: Subject[],
  assignments: LessonAssignment[],
  entries: TimetableEntry[]
): ScheduleStats {
  const activeDaySet = new Set(timeStructure.activeDays);
  const validEntries = entries.filter(
    (e) => activeDaySet.has(e.dayId) && e.period >= 1 && e.period <= timeStructure.periodsPerDay
  );

  const totalRequired = assignments.reduce((sum, a) => sum + a.weeklyPeriods, 0);
  const totalPlaced = validEntries.length;
  const unplacedCount = Math.max(0, totalRequired - totalPlaced);
  const completionPercent = totalRequired === 0 ? 100 : Math.min(100, Math.round((totalPlaced / totalRequired) * 100));

  const classMap = new Map(classes.map((c) => [c.id, c]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  let hardConflicts = 0;
  let yellowSlotCount = 0;
  let lastPeriodHeavyCount = 0;

  const teacherSlotCount = new Map<string, number>();
  const classSlotCount = new Map<string, number>();
  const teacherDayPeriods = new Map<string, number[]>();
  const classDaySubjects = new Map<string, TimetableEntry[]>();

  for (const e of validEntries) {
    const tKey = `${e.teacherId}|${e.dayId}|${e.period}`;
    const cKey = `${e.classId}|${e.dayId}|${e.period}`;
    teacherSlotCount.set(tKey, (teacherSlotCount.get(tKey) ?? 0) + 1);
    classSlotCount.set(cKey, (classSlotCount.get(cKey) ?? 0) + 1);

    const t = teacherMap.get(e.teacherId);
    const c = classMap.get(e.classId);
    const s = subjectMap.get(e.subjectId);

    if (c && c.blockedSlots[slotKey(e.dayId, e.period)]) {
      hardConflicts++;
    }
    if (t) {
      const avail = getTeacherAvailability(t, e.dayId, e.period);
      if (avail === 'unavailable') hardConflicts++;
      if (avail === 'avoid') yellowSlotCount++;
    }
    if (s?.isHeavy && e.period === timeStructure.periodsPerDay) {
      lastPeriodHeavyCount++;
    }

    const tdKey = `${e.teacherId}|${e.dayId}`;
    const list = teacherDayPeriods.get(tdKey) ?? [];
    list.push(e.period);
    teacherDayPeriods.set(tdKey, list);

    const cdKey = `${e.classId}|${e.dayId}|${e.subjectId}`;
    const subjList = classDaySubjects.get(cdKey) ?? [];
    subjList.push(e);
    classDaySubjects.set(cdKey, subjList);
  }

  for (const count of teacherSlotCount.values()) {
    if (count > 1) hardConflicts += count - 1;
  }
  for (const count of classSlotCount.values()) {
    if (count > 1) hardConflicts += count - 1;
  }

  let totalTeacherGaps = 0;
  for (const periods of teacherDayPeriods.values()) {
    totalTeacherGaps += analyzeDayPeriods(periods).gaps;
  }

  let duplicateSubjectDays = 0;
  for (const list of classDaySubjects.values()) {
    if (list.length > 1) {
      // If it's a single double-lesson pair, that's intentional, not a duplicate
      const nonPairedGroups = new Set(list.map((x) => x.doubleGroupId ?? x.id));
      if (nonPairedGroups.size > 1) {
        duplicateSubjectDays += nonPairedGroups.size - 1;
      }
    }
  }

  return {
    totalRequired,
    totalPlaced,
    unplacedCount,
    completionPercent,
    hardConflicts,
    totalTeacherGaps,
    yellowSlotCount,
    duplicateSubjectDays,
    lastPeriodHeavyCount,
  };
}

/**
 * Evaluates whether a selected timetable entry in Class View can safely move to or swap with a target slot (dayId, period).
 */
export function evaluateClassSlotSwap(
  sourceEntry: TimetableEntry,
  targetDayId: DayId,
  targetPeriod: number,
  allEntries: TimetableEntry[],
  timeStructure: TimeStructure,
  classes: ClassSection[],
  teachers: Teacher[]
): SlotSwapEvaluation {
  if (sourceEntry.dayId === targetDayId && sourceEntry.period === targetPeriod) {
    return { canMoveOrSwap: false, mode: 'same' };
  }

  const classMap = new Map(classes.map((c) => [c.id, c]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const cls = classMap.get(sourceEntry.classId);
  const srcTeacher = teacherMap.get(sourceEntry.teacherId);

  if (!cls || !srcTeacher) {
    return { canMoveOrSwap: false, mode: 'invalid', reason: 'داتای پۆل یان مامۆستا نەدۆزرایەوە.' };
  }

  // Check if target is blocked for this class
  if (cls.blockedSlots[slotKey(targetDayId, targetPeriod)]) {
    return { canMoveOrSwap: false, mode: 'invalid', reason: 'ئەم کاتە بۆ ئەم پۆلە داخراوە.' };
  }

  const targetEntry = allEntries.find(
    (e) => e.classId === sourceEntry.classId && e.dayId === targetDayId && e.period === targetPeriod
  );

  if (targetEntry?.locked) {
    return { canMoveOrSwap: false, mode: 'invalid', reason: 'وانەی خانەی مەبەست قوفڵکراوە.' };
  }

  // Check if source teacher is available (not Red) at target slot
  if (getTeacherAvailability(srcTeacher, targetDayId, targetPeriod) === 'unavailable') {
    return {
      canMoveOrSwap: false,
      mode: 'invalid',
      reason: `کاتی پشوو (سوور)ی مامۆستا ${srcTeacher.name} لەم کاتەدایە.`,
    };
  }

  // Check if source teacher already teaches another class at target slot
  const srcTeacherConflict = allEntries.find(
    (e) =>
      e.id !== sourceEntry.id &&
      e.id !== targetEntry?.id &&
      e.teacherId === sourceEntry.teacherId &&
      e.dayId === targetDayId &&
      e.period === targetPeriod
  );
  if (srcTeacherConflict) {
    const conflictCls = classMap.get(srcTeacherConflict.classId);
    return {
      canMoveOrSwap: false,
      mode: 'invalid',
      reason: `مامۆستا ${srcTeacher.name} لەم کاتەدا وانەی لە ${conflictCls?.name ?? 'پۆلێکی تر'} هەیە.`,
    };
  }

  if (!targetEntry) {
    return { canMoveOrSwap: true, mode: 'move' };
  }

  // Swap validation: targetEntry will move to (sourceEntry.dayId, sourceEntry.period)
  const tgtTeacher = teacherMap.get(targetEntry.teacherId);
  if (!tgtTeacher) {
    return { canMoveOrSwap: false, mode: 'invalid', reason: 'مامۆستای خانەی بەرامبەر نەدۆزرایەوە.' };
  }

  if (getTeacherAvailability(tgtTeacher, sourceEntry.dayId, sourceEntry.period) === 'unavailable') {
    return {
      canMoveOrSwap: false,
      mode: 'invalid',
      reason: `مامۆستا ${tgtTeacher.name} لە کاتی سەرەتاییدا پشووی هەیە (ناتوانێت ئاڵوگۆڕ بکات).`,
    };
  }

  const tgtTeacherConflict = allEntries.find(
    (e) =>
      e.id !== targetEntry.id &&
      e.id !== sourceEntry.id &&
      e.teacherId === targetEntry.teacherId &&
      e.dayId === sourceEntry.dayId &&
      e.period === sourceEntry.period
  );
  if (tgtTeacherConflict) {
    const conflictCls = classMap.get(tgtTeacherConflict.classId);
    return {
      canMoveOrSwap: false,
      mode: 'invalid',
      reason: `مامۆستا ${tgtTeacher.name} لە کاتی سەرەتاییدا وانەی لە ${conflictCls?.name ?? 'پۆلێکی تر'} هەیە.`,
    };
  }

  // Also ensure source class isn't blocked at source slot (defensive)
  if (cls.blockedSlots[slotKey(sourceEntry.dayId, sourceEntry.period)]) {
    return { canMoveOrSwap: false, mode: 'invalid', reason: 'کاتی سەرەتایی داخراوە.' };
  }

  return { canMoveOrSwap: true, mode: 'swap' };
}

/**
 * Evaluates whether a selected timetable entry in Teacher View can move to an empty slot for that teacher.
 */
export function evaluateTeacherSlotMove(
  sourceEntry: TimetableEntry,
  targetDayId: DayId,
  targetPeriod: number,
  allEntries: TimetableEntry[],
  classes: ClassSection[],
  teachers: Teacher[]
): SlotSwapEvaluation {
  if (sourceEntry.dayId === targetDayId && sourceEntry.period === targetPeriod) {
    return { canMoveOrSwap: false, mode: 'same' };
  }

  const teacher = teachers.find((t) => t.id === sourceEntry.teacherId);
  const cls = classes.find((c) => c.id === sourceEntry.classId);
  if (!teacher || !cls) return { canMoveOrSwap: false, mode: 'invalid' };

  if (getTeacherAvailability(teacher, targetDayId, targetPeriod) === 'unavailable') {
    return { canMoveOrSwap: false, mode: 'invalid', reason: 'کاتی پشوو (سوور)ی مامۆستایە.' };
  }

  if (cls.blockedSlots[slotKey(targetDayId, targetPeriod)]) {
    return { canMoveOrSwap: false, mode: 'invalid', reason: `ئەم کاتە بۆ ${cls.name} داخراوە.` };
  }

  const teacherBusy = allEntries.find(
    (e) =>
      e.id !== sourceEntry.id &&
      e.teacherId === sourceEntry.teacherId &&
      e.dayId === targetDayId &&
      e.period === targetPeriod
  );
  if (teacherBusy) {
    return { canMoveOrSwap: false, mode: 'invalid', reason: 'مامۆستا لەم کاتەدا وانەیەکی تری هەیە.' };
  }

  const classBusy = allEntries.find(
    (e) =>
      e.id !== sourceEntry.id &&
      e.classId === sourceEntry.classId &&
      e.dayId === targetDayId &&
      e.period === targetPeriod
  );
  if (classBusy) {
    if (classBusy.locked) {
      return { canMoveOrSwap: false, mode: 'invalid', reason: `${cls.name} وانەیەکی قوفڵکراوی لەم کاتەدا هەیە.` };
    }
    // Check if we can swap with the other teacher in that class at sourceEntry's slot
    const otherTeacher = teachers.find((t) => t.id === classBusy.teacherId);
    if (!otherTeacher) return { canMoveOrSwap: false, mode: 'invalid' };
    if (getTeacherAvailability(otherTeacher, sourceEntry.dayId, sourceEntry.period) === 'unavailable') {
      return {
        canMoveOrSwap: false,
        mode: 'invalid',
        reason: `${cls.name} لەم کاتەدا وانەی لەگەڵ ${otherTeacher.name} هەیە و ناتوانرێت ئاڵوگۆڕ بکرێت.`,
      };
    }
    const otherBusyAtSource = allEntries.find(
      (e) =>
        e.id !== classBusy.id &&
        e.teacherId === otherTeacher.id &&
        e.dayId === sourceEntry.dayId &&
        e.period === sourceEntry.period
    );
    if (otherBusyAtSource) {
      return {
        canMoveOrSwap: false,
        mode: 'invalid',
        reason: `مامۆستا ${otherTeacher.name} لە کاتی سەرەتاییدا سەرقاڵە.`,
      };
    }
    return { canMoveOrSwap: true, mode: 'swap' };
  }

  return { canMoveOrSwap: true, mode: 'move' };
}

/**
 * Internal mutable state for fast heuristic + ejection-chain backtracking solver.
 */
class SolverBoard {
  entries: TimetableEntry[] = [];
  classGrid = new Map<string, TimetableEntry>(); // `${classId}|${dayId}|${period}`
  teacherGrid = new Map<string, TimetableEntry>(); // `${teacherId}|${dayId}|${period}`
  teacherDayPeriods = new Map<string, number[]>(); // `${teacherId}|${dayId}`
  classDaySubjectCount = new Map<string, number>(); // `${classId}|${dayId}|${subjectId}`
  classDayCount = new Map<string, number>(); // `${classId}|${dayId}`
  classLastPeriodHeavyCount = new Map<string, number>(); // classId

  constructor(
    private timeStructure: TimeStructure,
    private classMap: Map<string, ClassSection>,
    private teacherMap: Map<string, Teacher>,
    private subjectMap: Map<string, Subject>
  ) {}

  placeEntry(entry: TimetableEntry) {
    this.entries.push(entry);
    this.classGrid.set(`${entry.classId}|${entry.dayId}|${entry.period}`, entry);
    this.teacherGrid.set(`${entry.teacherId}|${entry.dayId}|${entry.period}`, entry);

    const tdKey = `${entry.teacherId}|${entry.dayId}`;
    const arr = this.teacherDayPeriods.get(tdKey) ?? [];
    arr.push(entry.period);
    this.teacherDayPeriods.set(tdKey, arr);

    const cdsKey = `${entry.classId}|${entry.dayId}|${entry.subjectId}`;
    this.classDaySubjectCount.set(cdsKey, (this.classDaySubjectCount.get(cdsKey) ?? 0) + 1);

    const cdKey = `${entry.classId}|${entry.dayId}`;
    this.classDayCount.set(cdKey, (this.classDayCount.get(cdKey) ?? 0) + 1);

    const subj = this.subjectMap.get(entry.subjectId);
    if (subj?.isHeavy && entry.period === this.timeStructure.periodsPerDay) {
      this.classLastPeriodHeavyCount.set(
        entry.classId,
        (this.classLastPeriodHeavyCount.get(entry.classId) ?? 0) + 1
      );
    }
  }

  removeEntry(entry: TimetableEntry) {
    const idx = this.entries.indexOf(entry);
    if (idx !== -1) this.entries.splice(idx, 1);

    this.classGrid.delete(`${entry.classId}|${entry.dayId}|${entry.period}`);
    this.teacherGrid.delete(`${entry.teacherId}|${entry.dayId}|${entry.period}`);

    const tdKey = `${entry.teacherId}|${entry.dayId}`;
    const arr = this.teacherDayPeriods.get(tdKey);
    if (arr) {
      const pIdx = arr.indexOf(entry.period);
      if (pIdx !== -1) arr.splice(pIdx, 1);
    }

    const cdsKey = `${entry.classId}|${entry.dayId}|${entry.subjectId}`;
    this.classDaySubjectCount.set(cdsKey, Math.max(0, (this.classDaySubjectCount.get(cdsKey) ?? 1) - 1));

    const cdKey = `${entry.classId}|${entry.dayId}`;
    this.classDayCount.set(cdKey, Math.max(0, (this.classDayCount.get(cdKey) ?? 1) - 1));

    const subj = this.subjectMap.get(entry.subjectId);
    if (subj?.isHeavy && entry.period === this.timeStructure.periodsPerDay) {
      this.classLastPeriodHeavyCount.set(
        entry.classId,
        Math.max(0, (this.classLastPeriodHeavyCount.get(entry.classId) ?? 1) - 1)
      );
    }
  }

  getUnitEntries(entry: TimetableEntry): TimetableEntry[] {
    if (!entry.doubleGroupId) return [entry];
    return this.entries.filter((e) => e.doubleGroupId === entry.doubleGroupId);
  }

  canPlaceUnit(
    unit: Pick<ScheduleUnit, 'classId' | 'teacherId' | 'duration'>,
    dayId: DayId,
    startPeriod: number,
    relaxConsecutive = false
  ): boolean {
    const cls = this.classMap.get(unit.classId);
    const teacher = this.teacherMap.get(unit.teacherId);
    if (!cls || !teacher) return false;

    const periodsToCheck = unit.duration === 2 ? [startPeriod, startPeriod + 1] : [startPeriod];
    if (periodsToCheck[periodsToCheck.length - 1] > this.timeStructure.periodsPerDay) return false;

    for (const p of periodsToCheck) {
      if (cls.blockedSlots[slotKey(dayId, p)]) return false;
      if (getTeacherAvailability(teacher, dayId, p) === 'unavailable') return false;
      if (this.classGrid.has(`${unit.classId}|${dayId}|${p}`)) return false;
      if (this.teacherGrid.has(`${unit.teacherId}|${dayId}|${p}`)) return false;
    }

    const existingPeriods = this.teacherDayPeriods.get(`${unit.teacherId}|${dayId}`) ?? [];
    if (existingPeriods.length + unit.duration > teacher.maxLessonsPerDay) return false;

    if (!relaxConsecutive) {
      const { maxConsecutive } = analyzeDayPeriods([...existingPeriods, ...periodsToCheck]);
      if (maxConsecutive > teacher.maxConsecutiveLessons) return false;
    }

    return true;
  }

  scorePlacement(
    unit: Pick<ScheduleUnit, 'classId' | 'teacherId' | 'subjectId' | 'duration' | 'isHeavy' | 'teacherType'>,
    dayId: DayId,
    startPeriod: number,
    jitter: number
  ): number {
    const teacher = this.teacherMap.get(unit.teacherId)!;
    const periods = unit.duration === 2 ? [startPeriod, startPeriod + 1] : [startPeriod];
    let penalty = Math.random() * jitter;

    // 1. Yellow 'avoid' soft constraint
    for (const p of periods) {
      if (getTeacherAvailability(teacher, dayId, p) === 'avoid') {
        penalty += 65;
      }
    }

    // 2. Daily Subject Spread: strongly avoid same subject appearing twice on same day
    const existingSameSubj = this.classDaySubjectCount.get(`${unit.classId}|${dayId}|${unit.subjectId}`) ?? 0;
    if (existingSameSubj > 0) {
      penalty += 220 * existingSameSubj;
    }

    // 3. Teacher Gap Minimization (especially strong for visiting teachers)
    const existingPeriods = this.teacherDayPeriods.get(`${unit.teacherId}|${dayId}`) ?? [];
    if (existingPeriods.length > 0) {
      const oldStats = analyzeDayPeriods(existingPeriods);
      const newStats = analyzeDayPeriods([...existingPeriods, ...periods]);
      const gapDelta = newStats.gaps - oldStats.gaps;
      const gapWeight = unit.teacherType === 'visiting' ? 110 : 50;
      if (gapDelta > 0) {
        penalty += gapDelta * gapWeight;
      } else if (gapDelta === 0) {
        // Adjacent to an existing lesson on same day — keeps teacher compact!
        penalty -= unit.teacherType === 'visiting' ? 35 : 22;
      } else {
        // Actually fills an existing gap! Big reward!
        penalty += gapDelta * gapWeight * 1.4;
      }
    } else if (unit.teacherType === 'visiting') {
      // Visiting teacher opening a brand new day when they could pack into existing days
      penalty += 18;
    }

    // 4. Morning / Afternoon Balance for heavy subjects
    if (unit.isHeavy) {
      const lastP = this.timeStructure.periodsPerDay;
      for (const p of periods) {
        if (p === lastP) {
          const alreadyHasHeavyLast = this.classLastPeriodHeavyCount.get(unit.classId) ?? 0;
          penalty += 45 + alreadyHasHeavyLast * 75;
        } else if (p === lastP - 1 && lastP >= 5) {
          penalty += 14;
        } else if (p <= 3) {
          penalty -= 12;
        }
      }
    }

    // 5. Avoid putting double lesson across a long break if avoidable
    if (unit.duration === 2) {
      const timing = this.timeStructure.periodTimings.find((t) => t.period === startPeriod);
      if (timing?.breakAfterMinutes && timing.breakAfterMinutes >= 15) {
        penalty += 25;
      }
    }

    // 6. Gentle day balancing for class
    const dayLoad = this.classDayCount.get(`${unit.classId}|${dayId}`) ?? 0;
    penalty += dayLoad * 4;

    return penalty;
  }

  placeUnit(unit: ScheduleUnit, dayId: DayId, startPeriod: number): TimetableEntry[] {
    if (unit.duration === 2) {
      const grpId = uid('dbl');
      const e1: TimetableEntry = {
        id: uid('ent'),
        assignmentId: unit.assignmentId,
        classId: unit.classId,
        teacherId: unit.teacherId,
        subjectId: unit.subjectId,
        dayId,
        period: startPeriod,
        locked: false,
        isDoublePart: 'first',
        doubleGroupId: grpId,
      };
      const e2: TimetableEntry = {
        id: uid('ent'),
        assignmentId: unit.assignmentId,
        classId: unit.classId,
        teacherId: unit.teacherId,
        subjectId: unit.subjectId,
        dayId,
        period: startPeriod + 1,
        locked: false,
        isDoublePart: 'second',
        doubleGroupId: grpId,
      };
      this.placeEntry(e1);
      this.placeEntry(e2);
      return [e1, e2];
    } else {
      const e: TimetableEntry = {
        id: uid('ent'),
        assignmentId: unit.assignmentId,
        classId: unit.classId,
        teacherId: unit.teacherId,
        subjectId: unit.subjectId,
        dayId,
        period: startPeriod,
        locked: false,
      };
      this.placeEntry(e);
      return [e];
    }
  }
}

function runSingleSolverAttempt(
  timeStructure: TimeStructure,
  classes: ClassSection[],
  teachers: Teacher[],
  subjects: Subject[],
  assignments: LessonAssignment[],
  lockedEntries: TimetableEntry[],
  jitter: number
): { entries: TimetableEntry[]; unplaced: ScheduleUnit[]; totalPenalty: number } {
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const board = new SolverBoard(timeStructure, classMap, teacherMap, subjectMap);

  // Place valid locked entries first
  const activeDaySet = new Set(timeStructure.activeDays);
  const lockedCountByAssignment = new Map<string, number>();

  for (const e of lockedEntries) {
    if (!activeDaySet.has(e.dayId) || e.period < 1 || e.period > timeStructure.periodsPerDay) continue;
    if (!classMap.has(e.classId) || !teacherMap.has(e.teacherId) || !subjectMap.has(e.subjectId)) continue;
    board.placeEntry({ ...e });
    lockedCountByAssignment.set(e.assignmentId, (lockedCountByAssignment.get(e.assignmentId) ?? 0) + 1);
  }

  // Compute teacher tightness for MRV sorting
  const teacherLoad = new Map<string, number>();
  for (const a of assignments) {
    teacherLoad.set(a.teacherId, (teacherLoad.get(a.teacherId) ?? 0) + a.weeklyPeriods);
  }
  const teacherTightness = new Map<string, number>();
  for (const t of teachers) {
    const avail = countTeacherAvailableSlots(t, timeStructure).totalUsable;
    const load = teacherLoad.get(t.id) ?? 0;
    teacherTightness.set(t.id, avail > 0 ? load / avail : 10);
  }

  // Build schedulable units
  const units: ScheduleUnit[] = [];
  for (const a of assignments) {
    const teacher = teacherMap.get(a.teacherId);
    const subj = subjectMap.get(a.subjectId);
    const cls = classMap.get(a.classId);
    if (!teacher || !subj || !cls) continue;

    const alreadyLocked = lockedCountByAssignment.get(a.id) ?? 0;
    let remaining = Math.max(0, a.weeklyPeriods - alreadyLocked);

    const tightness = teacherTightness.get(teacher.id) ?? 0;
    const baseDifficulty =
      tightness * 100 +
      (teacher.type === 'visiting' ? 40 : 0) +
      (subj.isHeavy ? 15 : 0) +
      (teacherLoad.get(teacher.id) ?? 0);

    if (a.isDouble) {
      while (remaining >= 2) {
        units.push({
          unitId: uid('u'),
          assignmentId: a.id,
          classId: a.classId,
          teacherId: a.teacherId,
          subjectId: a.subjectId,
          duration: 2,
          isHeavy: subj.isHeavy,
          teacherType: teacher.type,
          difficultyScore: baseDifficulty + 500 + Math.random() * jitter,
        });
        remaining -= 2;
      }
    }
    while (remaining >= 1) {
      units.push({
        unitId: uid('u'),
        assignmentId: a.id,
        classId: a.classId,
        teacherId: a.teacherId,
        subjectId: a.subjectId,
        duration: 1,
        isHeavy: subj.isHeavy,
        teacherType: teacher.type,
        difficultyScore: baseDifficulty + Math.random() * jitter,
      });
      remaining -= 1;
    }
  }

  // Sort hardest-first (MRV + Double lessons first)
  units.sort((a, b) => b.difficultyScore - a.difficultyScore);

  const unplaced: ScheduleUnit[] = [];

  const getCandidateSlots = (unit: ScheduleUnit, relaxConsecutive = false) => {
    const candidates: { dayId: DayId; period: number; score: number }[] = [];
    const maxStart = unit.duration === 2 ? timeStructure.periodsPerDay - 1 : timeStructure.periodsPerDay;
    for (const dayId of timeStructure.activeDays) {
      for (let p = 1; p <= maxStart; p++) {
        if (board.canPlaceUnit(unit, dayId, p, relaxConsecutive)) {
          candidates.push({
            dayId,
            period: p,
            score: board.scorePlacement(unit, dayId, p, jitter),
          });
        }
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    return candidates;
  };

  /**
   * 1-step Ejection / Displacement Backtracking Repair:
   * If unit cannot fit directly, find a slot where class & teacher availability allow it,
   * temporarily eject the blocking unlocked unit(s), place our unit, and relocate ejected unit(s).
   */
  const tryEjectionRepair = (unit: ScheduleUnit): boolean => {
    const cls = classMap.get(unit.classId);
    const teacher = teacherMap.get(unit.teacherId);
    if (!cls || !teacher) return false;

    const maxStart = unit.duration === 2 ? timeStructure.periodsPerDay - 1 : timeStructure.periodsPerDay;
    const days = [...timeStructure.activeDays].sort(() => Math.random() - 0.5);

    for (const dayId of days) {
      for (let p = 1; p <= maxStart; p++) {
        const periods = unit.duration === 2 ? [p, p + 1] : [p];
        // Hard availability check first
        let availOk = true;
        for (const pr of periods) {
          if (cls.blockedSlots[slotKey(dayId, pr)] || getTeacherAvailability(teacher, dayId, pr) === 'unavailable') {
            availOk = false;
            break;
          }
        }
        if (!availOk) continue;

        // Collect all blocking entries
        const blockersSet = new Set<TimetableEntry>();
        let hasLockedBlocker = false;
        for (const pr of periods) {
          const cb = board.classGrid.get(`${unit.classId}|${dayId}|${pr}`);
          const tb = board.teacherGrid.get(`${unit.teacherId}|${dayId}|${pr}`);
          for (const b of [cb, tb]) {
            if (!b) continue;
            const grp = board.getUnitEntries(b);
            if (grp.some((x) => x.locked)) {
              hasLockedBlocker = true;
              break;
            }
            for (const x of grp) blockersSet.add(x);
          }
          if (hasLockedBlocker) break;
        }
        if (hasLockedBlocker || blockersSet.size === 0 || blockersSet.size > 2) continue;

        const blockers = Array.from(blockersSet);
        // Group blockers into units to relocate
        const blockerGroups = new Map<string, TimetableEntry[]>();
        for (const b of blockers) {
          const gKey = b.doubleGroupId ?? b.id;
          const arr = blockerGroups.get(gKey) ?? [];
          arr.push(b);
          blockerGroups.set(gKey, arr);
        }

        // Remove blockers temporarily
        for (const b of blockers) board.removeEntry(b);

        if (!board.canPlaceUnit(unit, dayId, p, false)) {
          // Restore blockers
          for (const b of blockers) board.placeEntry(b);
          continue;
        }

        // Place target unit
        const placedNew = board.placeUnit(unit, dayId, p);

        // Try to relocate every ejected blocker group
        const relocatedEntries: TimetableEntry[] = [];
        let allRelocated = true;
        for (const grpEntries of blockerGroups.values()) {
          const rep = grpEntries[0];
          const bSubj = subjectMap.get(rep.subjectId);
          const bTeacher = teacherMap.get(rep.teacherId);
          const bUnit: ScheduleUnit = {
            unitId: uid('reloc'),
            assignmentId: rep.assignmentId,
            classId: rep.classId,
            teacherId: rep.teacherId,
            subjectId: rep.subjectId,
            duration: grpEntries.length === 2 ? 2 : 1,
            isHeavy: bSubj?.isHeavy ?? false,
            teacherType: bTeacher?.type ?? 'permanent',
            difficultyScore: 0,
          };
          const relocCandidates = getCandidateSlots(bUnit, false);
          if (relocCandidates.length === 0) {
            allRelocated = false;
            break;
          }
          const bestReloc = relocCandidates[0];
          const newReloc = board.placeUnit(bUnit, bestReloc.dayId, bestReloc.period);
          relocatedEntries.push(...newReloc);
        }

        if (allRelocated) {
          return true;
        }

        // Rollback everything
        for (const r of relocatedEntries) board.removeEntry(r);
        for (const n of placedNew) board.removeEntry(n);
        for (const b of blockers) board.placeEntry(b);
      }
    }

    return false;
  };

  // Phase 1: Greedy MRV + Ejection-Chain Repair
  for (const unit of units) {
    const candidates = getCandidateSlots(unit, false);
    if (candidates.length > 0) {
      const best = candidates[0];
      board.placeUnit(unit, best.dayId, best.period);
    } else if (!tryEjectionRepair(unit)) {
      unplaced.push(unit);
    }
  }

  // Phase 2: Second repair pass for any remaining unplaced units
  const stillUnplaced: ScheduleUnit[] = [];
  for (const unit of unplaced) {
    const candidates = getCandidateSlots(unit, false);
    if (candidates.length > 0) {
      board.placeUnit(unit, candidates[0].dayId, candidates[0].period);
    } else if (!tryEjectionRepair(unit)) {
      stillUnplaced.push(unit);
    }
  }

  // Phase 3: Local search hill-climbing to reduce teacher gaps, yellow slots, and duplicate subjects
  const unlockedSingles = board.entries.filter((e) => !e.locked && !e.doubleGroupId);
  for (let pass = 0; pass < 2; pass++) {
    for (const entry of unlockedSingles) {
      if (!board.entries.includes(entry)) continue;
      const teacher = teacherMap.get(entry.teacherId);
      const subj = subjectMap.get(entry.subjectId);
      if (!teacher || !subj) continue;

      const unitMeta = {
        classId: entry.classId,
        teacherId: entry.teacherId,
        subjectId: entry.subjectId,
        duration: 1 as const,
        isHeavy: subj.isHeavy,
        teacherType: teacher.type,
      };

      board.removeEntry(entry);
      const curScore = board.scorePlacement(unitMeta, entry.dayId, entry.period, 0);

      let bestDay = entry.dayId;
      let bestPeriod = entry.period;
      let bestScore = curScore;

      for (const dayId of timeStructure.activeDays) {
        for (let p = 1; p <= timeStructure.periodsPerDay; p++) {
          if (dayId === entry.dayId && p === entry.period) continue;
          if (!board.canPlaceUnit(unitMeta, dayId, p, false)) continue;
          const sc = board.scorePlacement(unitMeta, dayId, p, 0);
          if (sc < bestScore - 5) {
            bestScore = sc;
            bestDay = dayId;
            bestPeriod = p;
          }
        }
      }

      entry.dayId = bestDay;
      entry.period = bestPeriod;
      board.placeEntry(entry);
    }
  }

  const stats = evaluateScheduleStats(
    timeStructure,
    classes,
    teachers,
    subjects,
    assignments,
    board.entries
  );

  const totalPenalty =
    stillUnplaced.length * 100000 +
    stats.hardConflicts * 50000 +
    stats.duplicateSubjectDays * 250 +
    stats.totalTeacherGaps * 55 +
    stats.yellowSlotCount * 65 +
    stats.lastPeriodHeavyCount * 40;

  return {
    entries: board.entries,
    unplaced: stillUnplaced,
    totalPenalty,
  };
}

/**
 * Enterprise Async Smart Timetable Generator with multi-start optimization & live progress callback.
 */
export async function generateSmartTimetable(
  timeStructure: TimeStructure,
  classes: ClassSection[],
  teachers: Teacher[],
  subjects: Subject[],
  assignments: LessonAssignment[],
  existingEntries: TimetableEntry[],
  onProgress?: (percent: number, stageLabel: string) => void
): Promise<SchedulerResult> {
  const startTime = performance.now();
  const lockedEntries = existingEntries.filter((e) => e.locked);

  onProgress?.(10, 'پشکنینی مەرجەکان و کاتی بەردەستبوون...');
  const preDiagnostics = analyzeConstraints(
    timeStructure,
    classes,
    teachers,
    subjects,
    assignments,
    lockedEntries
  );

  const attempts = 6;
  let bestResult: ReturnType<typeof runSingleSolverAttempt> | null = null;

  const stageLabels = [
    'دابەشکردنی وانە دووانەکان و مامۆستایانی میوان...',
    'باشترکردنی هاوسەنگی بەیانیان و وانە قورسەکان...',
    'کەمکردنەوەی بۆشایی نێوان وانەکانی مامۆستایان...',
    'بەراوردکردنی چەندین نەخشەی جیاواز بۆ باشترین ئەنجام...',
    'چاککردنەوەی ورد و جێگیرکردنی پێکدادانەکان...',
    'هەڵبژاردنی باشترین خشتەی کۆتایی...',
  ];

  for (let i = 0; i < attempts; i++) {
    onProgress?.(18 + Math.round(((i + 1) / attempts) * 76), stageLabels[i] ?? 'خەریکی دروستکردنی خشتەیە...');
    // Yield to browser so progress indicator animates smoothly
    await new Promise((resolve) => setTimeout(resolve, 45));

    const jitter = i === 0 ? 2 : 12 + i * 6;
    const candidate = runSingleSolverAttempt(
      timeStructure,
      classes,
      teachers,
      subjects,
      assignments,
      lockedEntries,
      jitter
    );

    if (!bestResult || candidate.totalPenalty < bestResult.totalPenalty) {
      bestResult = candidate;
    }

    // Early stop if we already achieved a near-perfect 0-unplaced, 0-gap, 0-yellow solution
    if (candidate.unplaced.length === 0 && candidate.totalPenalty < 60) {
      break;
    }
  }

  onProgress?.(100, 'خشتەکە بە سەرکەوتوویی دروستکرا');

  const finalEntries = bestResult?.entries ?? lockedEntries;
  const unplaced = bestResult?.unplaced ?? [];

  const stats = evaluateScheduleStats(
    timeStructure,
    classes,
    teachers,
    subjects,
    assignments,
    finalEntries
  );

  const diagnostics: DiagnosticItem[] = [...preDiagnostics];
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  // Add specific diagnostics for any unplaced units
  if (unplaced.length > 0) {
    const grouped = new Map<string, { count: number; unit: ScheduleUnit }>();
    for (const u of unplaced) {
      const k = `${u.classId}|${u.teacherId}|${u.subjectId}|${u.duration}`;
      const existing = grouped.get(k);
      if (existing) {
        existing.count += u.duration;
      } else {
        grouped.set(k, { count: u.duration, unit: u });
      }
    }

    for (const [key, { count, unit }] of grouped.entries()) {
      const t = teacherMap.get(unit.teacherId);
      const c = classMap.get(unit.classId);
      const s = subjectMap.get(unit.subjectId);
      diagnostics.push({
        id: `unplaced_${key}`,
        severity: 'error',
        title: `نەتوانرا ${toKurdishDigits(count)} وانەی ${s?.name ?? ''} بۆ ${c?.name ?? ''} دابنرێت`,
        detail: `مامۆستا ${t?.name ?? ''} لە کاتە کراوەکانی ${c?.name ?? ''} دا کاتی بەتاڵی گونجاوی نەبوو (یاخود سنووری وانەی ڕۆژانە / بەسەریەکەوەی تێپەڕاندبوو). تکایە کاتی بەردەستبوونی مامۆستاکە یان سنووری وانەکان فراوانتر بکە.`,
      });
    }
  }

  if (stats.yellowSlotCount > 0) {
    diagnostics.push({
      id: 'soft_yellow',
      severity: 'warning',
      title: `بەکارهێنانی ${toKurdishDigits(stats.yellowSlotCount)} کاتی نەخوازراو (زەرد)`,
      detail: 'بۆ تەواوکردنی خشتەکە بەبێ پێکدادان، چەند وانەیەک لە کاتە زەردەکاندا دانراون.',
    });
  }

  if (stats.duplicateSubjectDays > 0) {
    diagnostics.push({
      id: 'soft_dup_subj',
      severity: 'warning',
      title: `دووبارەبوونەوەی بابەت لە هەمان ڕۆژدا (${toKurdishDigits(stats.duplicateSubjectDays)} جار)`,
      detail: 'بەهۆی تەسکی مەرجەکانەوە هەندێک بابەت ناچار بوون دووجار لە هەمان ڕۆژدا بۆ هەمان پۆل دابنرێن.',
    });
  }

  if (diagnostics.length === 0 && stats.totalPlaced > 0) {
    diagnostics.push({
      id: 'all_clear',
      severity: 'info',
      title: 'خشتەکە ١٠٠٪ بێ پێکدادان و گونجاوە',
      detail: `هەموو ${toKurdishDigits(stats.totalPlaced)} وانە هەفتانەکان بە سەرکەوتوویی دابەشکران؛ کۆی بۆشایی مامۆستایان تەنها ${toKurdishDigits(stats.totalTeacherGaps)} وانەیە.`,
    });
  }

  return {
    entries: finalEntries,
    diagnostics,
    stats,
    durationMs: Math.round(performance.now() - startTime),
  };
}

/**
 * Synchronous initial solver helper for seeding sample data on first load.
 */
export function generateInitialScheduleSync(
  timeStructure: TimeStructure,
  classes: ClassSection[],
  teachers: Teacher[],
  subjects: Subject[],
  assignments: LessonAssignment[]
): { entries: TimetableEntry[]; diagnostics: DiagnosticItem[] } {
  let best = runSingleSolverAttempt(timeStructure, classes, teachers, subjects, assignments, [], 4);
  for (let i = 0; i < 3; i++) {
    const next = runSingleSolverAttempt(timeStructure, classes, teachers, subjects, assignments, [], 10 + i * 5);
    if (next.totalPenalty < best.totalPenalty) best = next;
  }
  const diagnostics = analyzeConstraints(timeStructure, classes, teachers, subjects, assignments, []);
  if (best.unplaced.length === 0 && diagnostics.length === 0) {
    diagnostics.push({
      id: 'init_ok',
      severity: 'info',
      title: 'خشتەی نموونەیی بە سەرکەوتوویی ئامادەکراوە',
      detail: 'هەموو وانەکان بێ پێکدادان دابەشکراون و ئامادەن بۆ دەستکاریکردن یان دووبارە دروستکردنەوە.',
    });
  }
  return { entries: best.entries, diagnostics };
}
