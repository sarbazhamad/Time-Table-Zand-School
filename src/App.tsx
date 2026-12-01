import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Menu,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  AppDataState,
  ClassSection,
  DayId,
  LessonAssignment,
  PrintLayoutMode,
  SchoolBranding,
  Subject,
  SubstitutionPlan,
  Teacher,
  TimeStructure,
} from './types/timetable';
import {
  createDefaultKurdistanSchoolData,
  createEmptySchoolData,
} from './data/defaultData';
import {
  downloadExcelCsv,
  downloadJsonBackup,
  toKurdishDigits,
} from './utils/kurdish';
import {
  evaluateScheduleStats,
  generateSmartTimetable,
} from './utils/scheduler';
import { Sidebar } from './components/Sidebar';
import { DashboardTab } from './components/DashboardTab';
import { ClassesTab } from './components/ClassesTab';
import { TeachersTab } from './components/TeachersTab';
import { SubjectsAssignmentsTab } from './components/SubjectsAssignmentsTab';
import { TimetableWorkspaceTab } from './components/TimetableWorkspaceTab';
import { SubstitutionsTab } from './components/SubstitutionsTab';
import { PrintCenterTab, PrintableDocument } from './components/PrintCenterTab';

const STORAGE_KEY = 'khashtasaz_kurdistan_timetable_v3';
const PREV_STORAGE_KEY = 'khashtasaz_kurdistan_timetable_v2';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

const TAB_TITLES: Record<ActiveTab, { title: string; breadcrumb: string }> = {
  dashboard: {
    title: 'داشبۆرد و ڕێکخستنە گشتییەکان',
    breadcrumb: 'خشتەساز / داشبۆرد و ڕێکخستن',
  },
  classes: {
    title: 'پۆل و هۆبەکان',
    breadcrumb: 'خشتەساز / پۆل و هۆبەکان',
  },
  teachers: {
    title: 'مامۆستایان و مەرجەکانیان',
    breadcrumb: 'خشتەساز / مامۆستایان',
  },
  subjects: {
    title: 'بابەتەکان و دابەشکردنی بەشەوانەکان',
    breadcrumb: 'خشتەساز / بابەت و بەشەوانە',
  },
  timetable: {
    title: 'بزوێنەری زیرەک و خشتەی وانەکان',
    breadcrumb: 'خشتەساز / خشتەی وانەکان',
  },
  substitutions: {
    title: 'مۆڵەت و جێگرەوەی ڕۆژانە',
    breadcrumb: 'خشتەساز / مۆڵەت و جێگرەوە',
  },
  print: {
    title: 'ناوەندی چاپکردن و هەناردەکردن',
    breadcrumb: 'خشتەساز / چاپکردن',
  },
};

function loadInitialState(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDataState;
      if (
        parsed &&
        parsed.branding &&
        parsed.timeStructure &&
        Array.isArray(parsed.classes) &&
        Array.isArray(parsed.teachers) &&
        Array.isArray(parsed.subjects) &&
        Array.isArray(parsed.assignments) &&
        Array.isArray(parsed.entries)
      ) {
        return {
          ...parsed,
          lastDiagnostics: parsed.lastDiagnostics ?? [],
          substitutionPlan: parsed.substitutionPlan ?? {
            dayId: parsed.timeStructure.activeDays[0] ?? 'sat',
            dateLabel: new Date().toISOString().slice(0, 10),
            absentTeacherIds: [],
            substitutes: {},
          },
        };
      }
    }

    // Migrate v2 user data if present while applying updated principal & teacher
    const prevRaw = localStorage.getItem(PREV_STORAGE_KEY);
    if (prevRaw) {
      const parsed = JSON.parse(prevRaw) as AppDataState;
      if (parsed && parsed.branding && parsed.timeStructure && Array.isArray(parsed.teachers)) {
        const hasSarbaz = parsed.teachers.some((t) => t.name.trim() === 'سەرباز حمد احمد');
        const nextTeachers: Teacher[] = hasSarbaz
          ? parsed.teachers
          : [
              {
                id: 't_sarbaz',
                name: 'سەرباز حمد احمد',
                phone: '',
                type: 'permanent',
                maxLessonsPerDay: 5,
                maxConsecutiveLessons: 3,
                availability: {},
              },
              ...parsed.teachers,
            ];
        return {
          ...parsed,
          version: 3,
          branding: {
            ...parsed.branding,
            principalName: 'محمد پیرۆت عبداللە',
          },
          teachers: nextTeachers,
          lastDiagnostics: parsed.lastDiagnostics ?? [],
          substitutionPlan: parsed.substitutionPlan ?? {
            dayId: parsed.timeStructure.activeDays[0] ?? 'sat',
            dateLabel: new Date().toISOString().slice(0, 10),
            absentTeacherIds: [],
            substitutes: {},
          },
        };
      }
    }
  } catch {
    // Fallback to default school data
  }
  return createDefaultKurdistanSchoolData();
}

export default function App() {
  const [state, setState] = useState<AppDataState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [printLayout, setPrintLayout] = useState<PrintLayoutMode>('classes-one');

  // Auto-scheduler progress state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStage, setGenerationStage] = useState('');

  // In-app notifications & modal
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now();
    setToast({ id, text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  // Auto-save to localStorage on every state update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [state]);

  // Dynamic @page orientation for Master Wall Landscape printing
  useEffect(() => {
    const styleId = 'dynamic-print-orientation';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent =
      printLayout === 'master-wall'
        ? '@media print { @page { size: landscape; margin: 8mm; } }'
        : '@media print { @page { size: portrait; margin: 10mm; } }';
  }, [printLayout]);

  const stats = useMemo(
    () =>
      evaluateScheduleStats(
        state.timeStructure,
        state.classes,
        state.teachers,
        state.subjects,
        state.assignments,
        state.entries
      ),
    [
      state.timeStructure,
      state.classes,
      state.teachers,
      state.subjects,
      state.assignments,
      state.entries,
    ]
  );

  const classesMap = useMemo(() => new Map(state.classes.map((c) => [c.id, c])), [state.classes]);
  const teachersMap = useMemo(() => new Map(state.teachers.map((t) => [t.id, t])), [state.teachers]);
  const subjectsMap = useMemo(() => new Map(state.subjects.map((s) => [s.id, s])), [state.subjects]);

  // Smart Generator Execution
  const handleRunSmartGenerator = async () => {
    if (isGenerating) return;
    if (state.assignments.length === 0) {
      showToast('هیچ بەشەوانەیەک دابەش نەکراوە. تکایە سەرەتا لە بەشی بابەتەکان بەشەوانە زیاد بکە.', 'error');
      setActiveTab('subjects');
      return;
    }

    setActiveTab('timetable');
    setIsGenerating(true);
    setGenerationProgress(5);
    setGenerationStage('دەستپێکردنی بزوێنەری زیرەک...');

    try {
      const result = await generateSmartTimetable(
        state.timeStructure,
        state.classes,
        state.teachers,
        state.subjects,
        state.assignments,
        state.entries,
        (pct, stage) => {
          setGenerationProgress(pct);
          setGenerationStage(stage);
        }
      );

      setState((prev) => ({
        ...prev,
        entries: result.entries,
        lastDiagnostics: result.diagnostics,
      }));

      if (result.stats.unplacedCount === 0 && result.stats.hardConflicts === 0) {
        showToast(
          `خشتەکە ١٠٠٪ بێ پێکدادان دروستکرا (${toKurdishDigits(result.stats.totalPlaced)} وانە لە ${toKurdishDigits(result.durationMs)}ms)`,
          'success'
        );
      } else {
        showToast(
          `خشتەکە بە ${toKurdishDigits(result.stats.completionPercent)}٪ تەواو بوو. تکایە ڕاپۆرتی کێشەکان ببینە.`,
          'info'
        );
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // Branding & Time Structure updates
  const handleUpdateBranding = (branding: SchoolBranding) => {
    setState((prev) => ({ ...prev, branding }));
  };

  const handleUpdateTimeStructure = (timeStructure: TimeStructure) => {
    setState((prev) => ({
      ...prev,
      timeStructure,
      entries: prev.entries.filter(
        (e) => timeStructure.activeDays.includes(e.dayId) && e.period <= timeStructure.periodsPerDay
      ),
    }));
  };

  // Classes CRUD
  const handleAddClass = (cls: ClassSection) => {
    setState((prev) => ({ ...prev, classes: [...prev.classes, cls] }));
    showToast(`پۆلی «${cls.name}» زیادکرا`);
  };

  const handleUpdateClass = (cls: ClassSection) => {
    setState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === cls.id ? cls : c)),
    }));
  };

  const handleDeleteClass = (classId: string) => {
    const cls = classesMap.get(classId);
    setConfirmDialog({
      title: 'سڕینەوەی پۆل',
      message: `ئایا دڵنیایت لە سڕینەوەی «${cls?.name ?? ''}»؟ هەموو بەشەوانە و وانەکانی ناو خشتەکەی لادەبرێن.`,
      confirmLabel: 'سڕینەوە',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          classes: prev.classes.filter((c) => c.id !== classId),
          assignments: prev.assignments.filter((a) => a.classId !== classId),
          entries: prev.entries.filter((e) => e.classId !== classId),
        }));
        setConfirmDialog(null);
        showToast('پۆلەکە سڕایەوە', 'info');
      },
    });
  };

  // Teachers CRUD
  const handleAddTeacher = (teacher: Teacher) => {
    setState((prev) => ({ ...prev, teachers: [...prev.teachers, teacher] }));
    showToast(`مامۆستا «${teacher.name}» زیادکرا`);
  };

  const handleUpdateTeacher = (teacher: Teacher) => {
    setState((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === teacher.id ? teacher : t)),
    }));
  };

  const handleDeleteTeacher = (teacherId: string) => {
    const t = teachersMap.get(teacherId);
    setConfirmDialog({
      title: 'سڕینەوەی مامۆستا',
      message: `ئایا دڵنیایت لە سڕینەوەی «${t?.name ?? ''}»؟ هەموو بەشەوانەکانی ئەم مامۆستایەش لادەبرێن.`,
      confirmLabel: 'سڕینەوە',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          teachers: prev.teachers.filter((x) => x.id !== teacherId),
          assignments: prev.assignments.filter((a) => a.teacherId !== teacherId),
          entries: prev.entries.filter((e) => e.teacherId !== teacherId),
          substitutionPlan: {
            ...prev.substitutionPlan,
            absentTeacherIds: prev.substitutionPlan.absentTeacherIds.filter((id) => id !== teacherId),
          },
        }));
        setConfirmDialog(null);
        showToast('مامۆستاکە سڕایەوە', 'info');
      },
    });
  };

  // Subjects & Assignments CRUD
  const handleAddSubject = (subject: Subject) => {
    setState((prev) => ({ ...prev, subjects: [...prev.subjects, subject] }));
    showToast(`بابەتی «${subject.name}» زیادکرا`);
  };

  const handleUpdateSubject = (subject: Subject) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === subject.id ? subject : s)),
    }));
  };

  const handleDeleteSubject = (subjectId: string) => {
    const s = subjectsMap.get(subjectId);
    setConfirmDialog({
      title: 'سڕینەوەی بابەت',
      message: `ئایا دڵنیایت لە سڕینەوەی بابەتی «${s?.name ?? ''}»؟ هەموو دابەشکردنە پەیوەندیدارەکانیشی لادەبرێن.`,
      confirmLabel: 'سڕینەوە',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          subjects: prev.subjects.filter((x) => x.id !== subjectId),
          assignments: prev.assignments.filter((a) => a.subjectId !== subjectId),
          entries: prev.entries.filter((e) => e.subjectId !== subjectId),
        }));
        setConfirmDialog(null);
        showToast('بابەتەکە سڕایەوە', 'info');
      },
    });
  };

  const handleAddAssignment = (assignment: LessonAssignment) => {
    setState((prev) => ({ ...prev, assignments: [...prev.assignments, assignment] }));
    showToast('بەشەوانەی نوێ زیادکرا');
  };

  const handleUpdateAssignment = (assignment: LessonAssignment) => {
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.id === assignment.id ? assignment : a)),
    }));
  };

  const handleDeleteAssignment = (assignmentId: string) => {
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((a) => a.id !== assignmentId),
      entries: prev.entries.filter((e) => e.assignmentId !== assignmentId),
    }));
  };

  // Timetable Interactive Edits & Locking
  const handleToggleLock = (entryId: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.id === entryId ? { ...e, locked: !e.locked } : e)),
    }));
  };

  const handleLockAll = (locked: boolean) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => ({ ...e, locked })),
    }));
    showToast(locked ? 'هەموو وانەکان قوفڵکران' : 'قوفڵی هەموو وانەکان کرایەوە', 'info');
  };

  const handleClearUnlocked = () => {
    setConfirmDialog({
      title: 'پاککردنەوەی وانە قوفڵنەکراوەکان',
      message: 'هەموو ئەو وانانەی قوفڵ نەکراون لە خشتەکە لادەبرێن و تەنها وانە قوفڵکراوەکان دەمێننەوە.',
      confirmLabel: 'پاککردنەوە',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          entries: prev.entries.filter((e) => e.locked),
          lastDiagnostics: [],
        }));
        setConfirmDialog(null);
        showToast('وانە قوفڵنەکراوەکان پاککرانەوە', 'info');
      },
    });
  };

  const handleClassSwapOrMove = (sourceEntryId: string, targetDayId: DayId, targetPeriod: number) => {
    setState((prev) => {
      const src = prev.entries.find((e) => e.id === sourceEntryId);
      if (!src || src.locked) return prev;
      const target = prev.entries.find(
        (e) => e.classId === src.classId && e.dayId === targetDayId && e.period === targetPeriod
      );
      if (target?.locked) return prev;

      const nextEntries = prev.entries.map((e) => {
        if (e.id === src.id) {
          return {
            ...e,
            dayId: targetDayId,
            period: targetPeriod,
            doubleGroupId: undefined,
            isDoublePart: undefined,
          };
        }
        if (target && e.id === target.id) {
          return {
            ...e,
            dayId: src.dayId,
            period: src.period,
            doubleGroupId: undefined,
            isDoublePart: undefined,
          };
        }
        return e;
      });
      return { ...prev, entries: nextEntries };
    });
    showToast('وانەکە بە سەلامەتی گواسترایەوە / ئاڵوگۆڕ کرا');
  };

  const handleTeacherMoveOrSwap = (sourceEntryId: string, targetDayId: DayId, targetPeriod: number) => {
    setState((prev) => {
      const src = prev.entries.find((e) => e.id === sourceEntryId);
      if (!src || src.locked) return prev;
      const classOccupyingTarget = prev.entries.find(
        (e) => e.classId === src.classId && e.dayId === targetDayId && e.period === targetPeriod
      );
      if (classOccupyingTarget?.locked) return prev;

      const nextEntries = prev.entries.map((e) => {
        if (e.id === src.id) {
          return {
            ...e,
            dayId: targetDayId,
            period: targetPeriod,
            doubleGroupId: undefined,
            isDoublePart: undefined,
          };
        }
        if (classOccupyingTarget && e.id === classOccupyingTarget.id) {
          return {
            ...e,
            dayId: src.dayId,
            period: src.period,
            doubleGroupId: undefined,
            isDoublePart: undefined,
          };
        }
        return e;
      });
      return { ...prev, entries: nextEntries };
    });
    showToast('خشتەی مامۆستاکە بە سەلامەتی نوێکرایەوە');
  };

  // Daily Substitutions
  const handleUpdateSubstitutionPlan = (substitutionPlan: SubstitutionPlan) => {
    setState((prev) => ({ ...prev, substitutionPlan }));
  };

  // Backup / Import / Export / Reset
  const handleExportJson = () => {
    downloadJsonBackup(state);
    showToast('فایلی یەدەگی JSON دابەزێنرا');
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDataState;
        if (!parsed.branding || !parsed.timeStructure || !Array.isArray(parsed.classes)) {
          showToast('فایلەکە شێوازێکی دروستی خشتەساز نییە.', 'error');
          return;
        }
        setState({
          ...parsed,
          lastDiagnostics: parsed.lastDiagnostics ?? [],
          substitutionPlan: parsed.substitutionPlan ?? {
            dayId: parsed.timeStructure.activeDays[0] ?? 'sat',
            dateLabel: new Date().toISOString().slice(0, 10),
            absentTeacherIds: [],
            substitutes: {},
          },
        });
        showToast('داتای خوێندنگا بە سەرکەوتوویی هاوردە کرا');
      } catch {
        showToast('هەڵە لە خوێندنەوەی فایلی JSON ڕوویدا.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleExportCsv = () => {
    downloadExcelCsv(state, classesMap, teachersMap, subjectsMap);
    showToast('فایلی Excel / CSV بە کۆدکردنی تەواوی کوردی دابەزێنرا');
  };

  const handleLoadSampleData = () => {
    setConfirmDialog({
      title: 'بارکردنی داتای نموونەیی خوێندنگای کوردستان',
      message: 'داتای ئێستا دەگۆڕدرێت بۆ خوێندنگایەکی نموونەیی ئامادەیی (پۆلی ١٠ تا ١٢) لەگەڵ مامۆستا و خشتەی تەواو.',
      confirmLabel: 'بارکردنی نموونە',
      onConfirm: () => {
        setState(createDefaultKurdistanSchoolData());
        setConfirmDialog(null);
        showToast('داتای نموونەیی بە سەرکەوتوویی بارکرا');
      },
    });
  };

  const handleClearAllData = () => {
    setConfirmDialog({
      title: 'پاککردنەوەی تەواوی داتاکان',
      message: 'ئایا دڵنیایت لە سڕینەوەی هەموو پۆلەکان، مامۆستایان، بابەتەکان و خشتەکە بۆ دەستپێکردن لە سفرەوە؟',
      confirmLabel: 'پاککردنەوەی هەمووی',
      danger: true,
      onConfirm: () => {
        setState(createEmptySchoolData());
        setConfirmDialog(null);
        showToast('هەموو داتاکان پاککرانەوە', 'info');
      },
    });
  };

  const handleTriggerPrint = () => {
    setTimeout(() => {
      window.print();
    }, 60);
  };

  const handlePrintSubstitutions = () => {
    setPrintLayout('substitutions');
    setActiveTab('print');
    setTimeout(() => {
      window.print();
    }, 120);
  };

  const currentTabInfo = TAB_TITLES[activeTab];

  return (
    <>
      {/* Main Interactive Application Shell (hidden during print) */}
      <div className="no-print flex min-h-screen bg-slate-50 text-slate-900">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          branding={state.branding}
          counts={{
            classes: state.classes.length,
            teachers: state.teachers.length,
            assignments: state.assignments.length,
            conflicts: stats.hardConflicts + stats.unplacedCount,
          }}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Executive Top Bar — Strictly Clean Single-Row Contract */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
                aria-label="کردنەوەی لیستی بەشەکان"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-medium text-slate-500">
                  {currentTabInfo.breadcrumb}
                </div>
                <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                  {currentTabInfo.title}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('print')}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:inline-flex whitespace-nowrap shrink-0"
              >
                <Printer className="h-4 w-4 text-[#1e3a8a]" />
                چاپکردن
              </button>
              <button
                type="button"
                onClick={handleRunSmartGenerator}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#172e6e] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-4 w-4 text-[#f59e0b]" />
                {isGenerating ? 'خەریکی دروستکردنە...' : 'دروستکردنی خشتە بە زیرەکی'}
              </button>
            </div>
          </header>

          {/* Main Workspace Viewport */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
            {activeTab === 'dashboard' && (
              <DashboardTab
                state={state}
                stats={stats}
                onUpdateBranding={handleUpdateBranding}
                onUpdateTimeStructure={handleUpdateTimeStructure}
                onNavigate={setActiveTab}
                onExportJson={handleExportJson}
                onImportJson={handleImportJson}
                onExportCsv={handleExportCsv}
                onLoadSampleData={handleLoadSampleData}
                onClearAllData={handleClearAllData}
              />
            )}

            {activeTab === 'classes' && (
              <ClassesTab
                classes={state.classes}
                assignments={state.assignments}
                timeStructure={state.timeStructure}
                onAddClass={handleAddClass}
                onUpdateClass={handleUpdateClass}
                onDeleteClass={handleDeleteClass}
              />
            )}

            {activeTab === 'teachers' && (
              <TeachersTab
                teachers={state.teachers}
                assignments={state.assignments}
                timeStructure={state.timeStructure}
                onAddTeacher={handleAddTeacher}
                onUpdateTeacher={handleUpdateTeacher}
                onDeleteTeacher={handleDeleteTeacher}
              />
            )}

            {activeTab === 'subjects' && (
              <SubjectsAssignmentsTab
                subjects={state.subjects}
                teachers={state.teachers}
                classes={state.classes}
                assignments={state.assignments}
                timeStructure={state.timeStructure}
                onAddSubject={handleAddSubject}
                onUpdateSubject={handleUpdateSubject}
                onDeleteSubject={handleDeleteSubject}
                onAddAssignment={handleAddAssignment}
                onUpdateAssignment={handleUpdateAssignment}
                onDeleteAssignment={handleDeleteAssignment}
              />
            )}

            {activeTab === 'timetable' && (
              <TimetableWorkspaceTab
                timeStructure={state.timeStructure}
                classes={state.classes}
                teachers={state.teachers}
                subjects={state.subjects}
                entries={state.entries}
                diagnostics={state.lastDiagnostics}
                stats={stats}
                isGenerating={isGenerating}
                generationProgress={generationProgress}
                generationStage={generationStage}
                onGenerate={handleRunSmartGenerator}
                onClearUnlocked={handleClearUnlocked}
                onToggleLock={handleToggleLock}
                onLockAll={handleLockAll}
                onClassSwapOrMove={handleClassSwapOrMove}
                onTeacherMoveOrSwap={handleTeacherMoveOrSwap}
              />
            )}

            {activeTab === 'substitutions' && (
              <SubstitutionsTab
                timeStructure={state.timeStructure}
                classes={state.classes}
                teachers={state.teachers}
                subjects={state.subjects}
                assignments={state.assignments}
                entries={state.entries}
                plan={state.substitutionPlan}
                onUpdatePlan={handleUpdateSubstitutionPlan}
                onPrintSubstitutions={handlePrintSubstitutions}
              />
            )}

            {activeTab === 'print' && (
              <PrintCenterTab
                state={state}
                printLayout={printLayout}
                onChangePrintLayout={setPrintLayout}
                onTriggerPrint={handleTriggerPrint}
                onExportJson={handleExportJson}
                onExportCsv={handleExportCsv}
              />
            )}
          </main>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 left-5 z-50 max-w-md">
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
                toast.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : toast.type === 'info'
                    ? 'border-blue-200 bg-white text-slate-900'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              )}
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="mr-1 rounded p-0.5 opacity-60 hover:opacity-100"
                aria-label="داخستن"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Accessible In-App Confirmation Modal (no window.confirm) */}
        {confirmDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
              <h3 className="text-base font-bold text-slate-900">{confirmDialog.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{confirmDialog.message}</p>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  پاشگەزبوونەوە
                </button>
                <button
                  type="button"
                  onClick={confirmDialog.onConfirm}
                  className={`rounded-lg px-4 py-2 text-xs font-bold text-white ${
                    confirmDialog.danger
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-[#1e3a8a] hover:bg-[#172e6e]'
                  }`}
                >
                  {confirmDialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Dedicated Document Surface */}
      <div className="print-only hidden">
        <PrintableDocument state={state} layout={printLayout} />
      </div>
    </>
  );
}
