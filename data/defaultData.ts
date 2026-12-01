import {
  AppDataState,
  ClassSection,
  DayId,
  LessonAssignment,
  Subject,
  Teacher,
  TimeStructure,
} from '../types/timetable';
import { buildDefaultPeriodTimings, getTodayDayId, slotKey } from '../utils/kurdish';

export const SUBJECT_PALETTES: Array<{
  name: string;
  color: string;
  textColor: string;
  borderColor: string;
}> = [
  { name: 'شینی ئاسمانی', color: '#e0f2fe', textColor: '#0c4a6e', borderColor: '#bae6fd' },
  { name: 'سەوزی نەعنایی', color: '#dcfce7', textColor: '#14532d', borderColor: '#bbf7d0' },
  { name: 'زەردی گەرم', color: '#fef3c7', textColor: '#78350f', borderColor: '#fde68a' },
  { name: 'مۆری کاڵ', color: '#f3e8ff', textColor: '#581c87', borderColor: '#e9d5ff' },
  { name: 'پەمەیی گوڵ', color: '#ffe4e6', textColor: '#881337', borderColor: '#fecdd3' },
  { name: 'پرتەقاڵی کاڵ', color: '#ffedd5', textColor: '#7c2d12', borderColor: '#fed7aa' },
  { name: 'فیروزەیی', color: '#ccfbf1', textColor: '#134e4a', borderColor: '#99f6e4' },
  { name: 'نیلی کاڵ', color: '#e0e7ff', textColor: '#312e81', borderColor: '#c7d2fe' },
  { name: 'لیمۆیی نەرم', color: '#ecfccb', textColor: '#365314', borderColor: '#d9f99d' },
  { name: 'خۆڵەمێشی نەرم', color: '#f1f5f9', textColor: '#1e293b', borderColor: '#cbd5e1' },
  { name: 'ئەرخەوانی', color: '#fae8ff', textColor: '#701a75', borderColor: '#f5d0fe' },
  { name: 'سایان کاڵ', color: '#cffafe', textColor: '#164e63', borderColor: '#a5f3fc' },
];

export const CLASS_COLORS = [
  '#1e3a8a',
  '#0f766e',
  '#b45309',
  '#6d28d9',
  '#be123c',
  '#15803d',
  '#0369a1',
  '#4338ca',
];


export function createDefaultKurdistanSchoolData(): AppDataState {
  const activeDays: DayId[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu'];
  const periodsPerDay = 6;

  const timeStructure: TimeStructure = {
    activeDays,
    periodsPerDay,
    periodTimings: buildDefaultPeriodTimings(periodsPerDay),
  };

  const classes: ClassSection[] = [
    {
      id: 'cls_10a',
      name: 'پۆلی ١٠ - أ',
      grade: 'پۆلی ١٠',
      section: 'أ',
      color: '#1e3a8a',
      blockedSlots: { [slotKey('thu', 6)]: true },
    },
    {
      id: 'cls_10b',
      name: 'پۆلی ١٠ - ب',
      grade: 'پۆلی ١٠',
      section: 'ب',
      color: '#0369a1',
      blockedSlots: { [slotKey('thu', 6)]: true },
    },
    {
      id: 'cls_11s',
      name: 'پۆلی ١١ - زانستی',
      grade: 'پۆلی ١١',
      section: 'زانستی',
      color: '#0f766e',
      blockedSlots: {},
    },
    {
      id: 'cls_11l',
      name: 'پۆلی ١١ - وێژەیی',
      grade: 'پۆلی ١١',
      section: 'وێژەیی',
      color: '#b45309',
      blockedSlots: {},
    },
    {
      id: 'cls_12s',
      name: 'پۆلی ١٢ - زانستی',
      grade: 'پۆلی ١٢',
      section: 'زانستی',
      color: '#6d28d9',
      blockedSlots: {},
    },
  ];

  const paletteColors = (idx: number) => ({
    color: SUBJECT_PALETTES[idx].color,
    textColor: SUBJECT_PALETTES[idx].textColor,
    borderColor: SUBJECT_PALETTES[idx].borderColor,
  });

  const subjects: Subject[] = [
    {
      id: 'sub_math',
      name: 'بیرکاری',
      shortName: 'بیرکاری',
      ...paletteColors(0),
      isHeavy: true,
    },
    {
      id: 'sub_phys',
      name: 'فیزیا',
      shortName: 'فیزیا',
      ...paletteColors(7),
      isHeavy: true,
    },
    {
      id: 'sub_chem',
      name: 'کیمیا',
      shortName: 'کیمیا',
      ...paletteColors(3),
      isHeavy: true,
    },
    {
      id: 'sub_bio',
      name: 'زیندەزانی',
      shortName: 'زیندەزانی',
      ...paletteColors(1),
      isHeavy: false,
    },
    {
      id: 'sub_kurd',
      name: 'زمانی کوردی',
      shortName: 'کوردی',
      ...paletteColors(2),
      isHeavy: false,
    },
    {
      id: 'sub_arab',
      name: 'زمانی عەرەبی',
      shortName: 'عەرەبی',
      ...paletteColors(5),
      isHeavy: false,
    },
    {
      id: 'sub_eng',
      name: 'ئینگلیزی',
      shortName: 'ئینگلیزی',
      ...paletteColors(4),
      isHeavy: false,
    },
    {
      id: 'sub_hist',
      name: 'مێژوو و جوگرافیا',
      shortName: 'مێژوو/جوگ',
      ...paletteColors(8),
      isHeavy: false,
    },
    {
      id: 'sub_isl',
      name: 'پەروەردەی ئیسلامی',
      shortName: 'ئیسلامی',
      ...paletteColors(6),
      isHeavy: false,
    },
    {
      id: 'sub_comp',
      name: 'کۆمپیوتەر و تاقیگە',
      shortName: 'کۆمپیوتەر',
      ...paletteColors(11),
      isHeavy: false,
    },
    {
      id: 'sub_sport',
      name: 'وەرزش و هونەر',
      shortName: 'وەرزش',
      ...paletteColors(9),
      isHeavy: false,
    },
  ];

  const teachers: Teacher[] = [
    {
      id: 't_sarbaz',
      name: 'سەرباز حمد احمد',
      phone: '',
      type: 'permanent',
      maxLessonsPerDay: 5,
      maxConsecutiveLessons: 3,
      availability: {},
    },
  ];

  const assignments: LessonAssignment[] = [];

  const today = getTodayDayId();
  const defaultSubDay: DayId = activeDays.includes(today) ? today : 'sat';

  return {
    version: 3,
    branding: {
      schoolName: 'ئامادەیی (زەند)ی وێژەیی',
      directorate: 'بەڕێوەبەرێتی پەروەردەی ڕانیە',
      academicYear: '٢٠٢٥ - ٢٠٢٦',
      principalName: 'محمد پیرۆت عبداللە',
    },
    timeStructure,
    classes,
    teachers,
    subjects,
    assignments,
    entries: [],
    lastDiagnostics: [],
    substitutionPlan: {
      dayId: defaultSubDay,
      dateLabel: new Date().toISOString().slice(0, 10),
      absentTeacherIds: [],
      substitutes: {},
    },
  };
}

export function createEmptySchoolData(): AppDataState {
  const activeDays: DayId[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu'];
  const periodsPerDay = 6;
  return {
    version: 3,
    branding: {
      schoolName: 'ئامادەیی (زەند)ی وێژەیی',
      directorate: 'بەڕێوەبەرێتی پەروەردەی ڕانیە',
      academicYear: '٢٠٢٥ - ٢٠٢٦',
      principalName: 'محمد پیرۆت عبداللە',
    },
    timeStructure: {
      activeDays,
      periodsPerDay,
      periodTimings: buildDefaultPeriodTimings(periodsPerDay),
    },
    classes: [],
    teachers: [],
    subjects: [],
    assignments: [],
    entries: [],
    lastDiagnostics: [],
    substitutionPlan: {
      dayId: 'sat',
      dateLabel: new Date().toISOString().slice(0, 10),
      absentTeacherIds: [],
      substitutes: {},
    },
  };
}
