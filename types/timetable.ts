export type DayId = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export type AvailabilityStatus = 'available' | 'unavailable' | 'avoid';

export type TeacherType = 'permanent' | 'visiting';

export interface SchoolBranding {
  schoolName: string;
  directorate: string;
  academicYear: string;
  principalName: string;
}

export interface PeriodTiming {
  period: number; // 1-based
  startTime: string; // "08:00"
  endTime: string; // "08:45"
  breakAfterMinutes?: number; // e.g. 15 for break after this period
  breakLabel?: string; // e.g. "پشووی گەورە"
}

export interface TimeStructure {
  activeDays: DayId[];
  periodsPerDay: number;
  periodTimings: PeriodTiming[];
}

export interface ClassSection {
  id: string;
  name: string; // e.g. "پۆلی ١٠ - أ"
  grade: string; // e.g. "پۆلی ١٠"
  section: string; // e.g. "أ"
  color: string; // hex color accent
  blockedSlots: Record<string, boolean>; // key: `${dayId}-${period}`
}

export interface Teacher {
  id: string;
  name: string;
  phone: string;
  type: TeacherType;
  maxLessonsPerDay: number;
  maxConsecutiveLessons: number;
  availability: Record<string, AvailabilityStatus>; // key: `${dayId}-${period}`
}

export interface Subject {
  id: string;
  name: string;
  shortName: string;
  color: string; // soft pastel background hex
  textColor: string; // accessible dark ink hex
  borderColor: string; // crisp subtle border hex
  isHeavy: boolean; // heavy morning subjects like Math/Physics
}

export interface LessonAssignment {
  id: string;
  teacherId: string;
  subjectId: string;
  classId: string;
  weeklyPeriods: number;
  isDouble: boolean; // consecutive 2-period blocks
}

export interface TimetableEntry {
  id: string;
  assignmentId: string;
  classId: string;
  teacherId: string;
  subjectId: string;
  dayId: DayId;
  period: number; // 1-based
  locked: boolean;
  isDoublePart?: 'first' | 'second';
  doubleGroupId?: string;
}

export interface DiagnosticItem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
}

export interface ScheduleStats {
  totalRequired: number;
  totalPlaced: number;
  unplacedCount: number;
  completionPercent: number;
  hardConflicts: number;
  totalTeacherGaps: number;
  yellowSlotCount: number;
  duplicateSubjectDays: number;
  lastPeriodHeavyCount: number;
}

export interface SchedulerResult {
  entries: TimetableEntry[];
  diagnostics: DiagnosticItem[];
  stats: ScheduleStats;
  durationMs: number;
}

export interface SubstitutionPlan {
  dayId: DayId;
  dateLabel: string;
  absentTeacherIds: string[];
  /** key: entryId -> substitute teacherId */
  substitutes: Record<string, string>;
}

export type ActiveTab =
  | 'dashboard'
  | 'classes'
  | 'teachers'
  | 'subjects'
  | 'timetable'
  | 'substitutions'
  | 'print';

export type TimetableViewMode = 'class' | 'teacher' | 'master' | 'live';

export type PrintLayoutMode =
  | 'classes-one'
  | 'classes-two'
  | 'teacher-slips'
  | 'master-wall'
  | 'substitutions';

export interface AppDataState {
  version: number;
  branding: SchoolBranding;
  timeStructure: TimeStructure;
  classes: ClassSection[];
  teachers: Teacher[];
  subjects: Subject[];
  assignments: LessonAssignment[];
  entries: TimetableEntry[];
  lastDiagnostics: DiagnosticItem[];
  substitutionPlan: SubstitutionPlan;
}
