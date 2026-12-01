import {
  AppDataState,
  ClassSection,
  DayId,
  PeriodTiming,
  Subject,
  Teacher,
  TimetableEntry,
} from '../types/timetable';

export interface DayInfo {
  id: DayId;
  name: string;
  shortName: string;
  jsDay: number; // 0 = Sun, 6 = Sat
}

export const ALL_DAYS: DayInfo[] = [
  { id: 'sat', name: 'شەممە', shortName: 'شەم', jsDay: 6 },
  { id: 'sun', name: 'یەکشەممە', shortName: 'یەک', jsDay: 0 },
  { id: 'mon', name: 'دووشەممە', shortName: 'دوو', jsDay: 1 },
  { id: 'tue', name: 'سێشەممە', shortName: 'سێ', jsDay: 2 },
  { id: 'wed', name: 'چوارشەممە', shortName: 'چوار', jsDay: 3 },
  { id: 'thu', name: 'پێنجشەممە', shortName: 'پێنج', jsDay: 4 },
  { id: 'fri', name: 'هەینی', shortName: 'هەینی', jsDay: 5 },
];

export const DAY_MAP: Record<DayId, DayInfo> = ALL_DAYS.reduce(
  (acc, d) => {
    acc[d.id] = d;
    return acc;
  },
  {} as Record<DayId, DayInfo>
);

const KURDISH_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toKurdishDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => KURDISH_DIGITS[Number(d)] ?? d);
}

export function slotKey(dayId: DayId, period: number): string {
  return `${dayId}-${period}`;
}

export function getDayName(dayId: DayId): string {
  return DAY_MAP[dayId]?.name ?? dayId;
}

export function getPeriodLabel(period: number): string {
  const ordinals: Record<number, string> = {
    1: 'وانەی یەکەم',
    2: 'وانەی دووەم',
    3: 'وانەی سێیەم',
    4: 'وانەی چوارەم',
    5: 'وانەی پێنجەم',
    6: 'وانەی شەشەم',
    7: 'وانەی حەوتەم',
    8: 'وانەی هەشتەم',
  };
  return ordinals[period] ?? `وانەی ${toKurdishDigits(period)}`;
}

export function getPeriodShortLabel(period: number): string {
  return `وانەی ${toKurdishDigits(period)}`;
}

export function getTodayDayId(): DayId {
  const jsDay = new Date().getDay();
  const match = ALL_DAYS.find((d) => d.jsDay === jsDay);
  return match ? match.id : 'sat';
}

export function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map((x) => parseInt(x, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function getCurrentPeriodFromTime(
  timeStr: string,
  timings: PeriodTiming[],
  periodsPerDay: number
): { status: 'in-period' | 'break' | 'before' | 'after'; period?: number; nextPeriod?: number } {
  const nowMin = timeStringToMinutes(timeStr);
  const activeTimings = timings.slice(0, periodsPerDay);
  if (activeTimings.length === 0 || nowMin < 0) {
    return { status: 'before', nextPeriod: 1 };
  }

  const firstStart = timeStringToMinutes(activeTimings[0].startTime);
  const lastEnd = timeStringToMinutes(activeTimings[activeTimings.length - 1].endTime);

  if (nowMin < firstStart) {
    return { status: 'before', nextPeriod: activeTimings[0].period };
  }
  if (nowMin > lastEnd) {
    return { status: 'after' };
  }

  for (let i = 0; i < activeTimings.length; i++) {
    const t = activeTimings[i];
    const s = timeStringToMinutes(t.startTime);
    const e = timeStringToMinutes(t.endTime);
    if (nowMin >= s && nowMin <= e) {
      return {
        status: 'in-period',
        period: t.period,
        nextPeriod: activeTimings[i + 1]?.period,
      };
    }
    if (i < activeTimings.length - 1) {
      const nextStart = timeStringToMinutes(activeTimings[i + 1].startTime);
      if (nowMin > e && nowMin < nextStart) {
        return {
          status: 'break',
          nextPeriod: activeTimings[i + 1].period,
        };
      }
    }
  }

  return { status: 'after' };
}

export function buildDefaultPeriodTimings(count: number, existing?: PeriodTiming[]): PeriodTiming[] {
  const defaults: PeriodTiming[] = [
    { period: 1, startTime: '08:00', endTime: '08:45', breakAfterMinutes: 5 },
    { period: 2, startTime: '08:50', endTime: '09:35', breakAfterMinutes: 15, breakLabel: 'پشووی یەکەم' },
    { period: 3, startTime: '09:50', endTime: '10:35', breakAfterMinutes: 5 },
    { period: 4, startTime: '10:40', endTime: '11:25', breakAfterMinutes: 10, breakLabel: 'پشووی دووەم' },
    { period: 5, startTime: '11:35', endTime: '12:20', breakAfterMinutes: 5 },
    { period: 6, startTime: '12:25', endTime: '13:10', breakAfterMinutes: 5 },
    { period: 7, startTime: '13:15', endTime: '14:00', breakAfterMinutes: 5 },
    { period: 8, startTime: '14:05', endTime: '14:50' },
  ];

  const result: PeriodTiming[] = [];
  for (let p = 1; p <= count; p++) {
    const found = existing?.find((x) => x.period === p);
    if (found) {
      result.push(found);
    } else {
      result.push(defaults[p - 1] ?? { period: p, startTime: '14:00', endTime: '14:45' });
    }
  }
  return result;
}

export function downloadJsonBackup(state: AppDataState): void {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = state.branding.schoolName.replace(/\s+/g, '_') || 'school_timetable';
  const datePart = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${safeName}_${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(text: string): string {
  const clean = text.replace(/"/g, '""');
  return `"${clean}"`;
}

export function downloadExcelCsv(
  state: AppDataState,
  classesMap: Map<string, ClassSection>,
  teachersMap: Map<string, Teacher>,
  subjectsMap: Map<string, Subject>
): void {
  const rows: string[][] = [];
  const { activeDays, periodsPerDay } = state.timeStructure;

  // Header
  rows.push([
    'خوێندنگا',
    state.branding.schoolName,
    'بەڕێوەبەرێتی',
    state.branding.directorate,
    'ساڵی خوێندن',
    state.branding.academicYear,
  ]);
  rows.push([]);
  rows.push(['پۆل / هۆبە', 'ڕۆژ', ...Array.from({ length: periodsPerDay }, (_, i) => getPeriodLabel(i + 1))]);

  const entryIndex = new Map<string, TimetableEntry>();
  for (const e of state.entries) {
    entryIndex.set(`${e.classId}|${e.dayId}|${e.period}`, e);
  }

  for (const cls of state.classes) {
    for (const dayId of activeDays) {
      const row: string[] = [cls.name, getDayName(dayId)];
      for (let p = 1; p <= periodsPerDay; p++) {
        if (cls.blockedSlots[slotKey(dayId, p)]) {
          row.push('داخراو / پشوو');
          continue;
        }
        const entry = entryIndex.get(`${cls.id}|${dayId}|${p}`);
        if (!entry) {
          row.push('—');
        } else {
          const subj = subjectsMap.get(entry.subjectId)?.name ?? '';
          const teacher = teachersMap.get(entry.teacherId)?.name ?? '';
          row.push(`${subj} (${teacher})`);
        }
      }
      rows.push(row);
    }
    rows.push([]);
  }

  // Add Teachers section
  rows.push(['خشتەی مامۆستایان']);
  rows.push(['مامۆستا', 'جۆر', 'ڕۆژ', ...Array.from({ length: periodsPerDay }, (_, i) => getPeriodLabel(i + 1))]);

  const teacherEntryIndex = new Map<string, TimetableEntry>();
  for (const e of state.entries) {
    teacherEntryIndex.set(`${e.teacherId}|${e.dayId}|${e.period}`, e);
  }

  for (const t of state.teachers) {
    for (const dayId of activeDays) {
      const row: string[] = [
        t.name,
        t.type === 'permanent' ? 'میلاک' : 'میوان / وانەبێژ',
        getDayName(dayId),
      ];
      for (let p = 1; p <= periodsPerDay; p++) {
        const entry = teacherEntryIndex.get(`${t.id}|${dayId}|${p}`);
        if (!entry) {
          row.push('بەتاڵ');
        } else {
          const cls = classesMap.get(entry.classId)?.name ?? '';
          const subj = subjectsMap.get(entry.subjectId)?.name ?? '';
          row.push(`${cls} - ${subj}`);
        }
      }
      rows.push(row);
    }
    rows.push([]);
  }

  // UTF-8 BOM for proper Kurdish Sorani display in Excel
  const csvContent = '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = state.branding.schoolName.replace(/\s+/g, '_') || 'timetable';
  a.href = url;
  a.download = `${safeName}_خشتەی_وانەکان.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}
