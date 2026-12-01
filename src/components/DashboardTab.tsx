import React, { useRef } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ActiveTab,
  AppDataState,
  DayId,
  PeriodTiming,
  ScheduleStats,
  SchoolBranding,
  TimeStructure,
} from '../types/timetable';
import {
  ALL_DAYS,
  buildDefaultPeriodTimings,
  getPeriodLabel,
  toKurdishDigits,
} from '../utils/kurdish';

interface DashboardTabProps {
  state: AppDataState;
  stats: ScheduleStats;
  onUpdateBranding: (branding: SchoolBranding) => void;
  onUpdateTimeStructure: (ts: TimeStructure) => void;
  onNavigate: (tab: ActiveTab) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onExportCsv: () => void;
  onLoadSampleData: () => void;
  onClearAllData: () => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  state,
  stats,
  onUpdateBranding,
  onUpdateTimeStructure,
  onNavigate,
  onExportJson,
  onImportJson,
  onExportCsv,
  onLoadSampleData,
  onClearAllData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { branding, timeStructure } = state;

  const toggleDay = (dayId: DayId) => {
    const exists = timeStructure.activeDays.includes(dayId);
    if (exists && timeStructure.activeDays.length <= 1) return;
    const nextDays = exists
      ? timeStructure.activeDays.filter((d) => d !== dayId)
      : ALL_DAYS.map((d) => d.id).filter((id) => timeStructure.activeDays.includes(id) || id === dayId);
    onUpdateTimeStructure({ ...timeStructure, activeDays: nextDays });
  };

  const handlePeriodsCountChange = (newCount: number) => {
    const clamped = Math.max(1, Math.min(8, newCount));
    onUpdateTimeStructure({
      ...timeStructure,
      periodsPerDay: clamped,
      periodTimings: buildDefaultPeriodTimings(clamped, timeStructure.periodTimings),
    });
  };

  const updatePeriodTiming = (period: number, patch: Partial<PeriodTiming>) => {
    const next = timeStructure.periodTimings.map((t) =>
      t.period === period ? { ...t, ...patch } : t
    );
    onUpdateTimeStructure({ ...timeStructure, periodTimings: next });
  };

  const isScheduleHealthy = stats.hardConflicts === 0 && stats.unplacedCount === 0 && stats.totalRequired > 0;

  return (
    <div className="space-y-6">
      {/* Quick Stats Strip — Single elevation, clean hairline border, tabular figures */}
      <section aria-label="ئامارە سەرەکییەکان" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('teachers')}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-right transition-colors hover:border-[#1e3a8a]/40"
        >
          <span className="text-xs font-medium text-slate-500">کۆی مامۆستایان</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-[#1e3a8a] tabular-nums">
              {toKurdishDigits(state.teachers.length)}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {toKurdishDigits(state.teachers.filter((t) => t.type === 'permanent').length)} میلاک ·{' '}
              {toKurdishDigits(state.teachers.filter((t) => t.type === 'visiting').length)} میوان
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('classes')}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-right transition-colors hover:border-[#1e3a8a]/40"
        >
          <span className="text-xs font-medium text-slate-500">کۆی پۆل و هۆبەکان</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-[#1e3a8a] tabular-nums">
              {toKurdishDigits(state.classes.length)}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {toKurdishDigits(timeStructure.activeDays.length)} ڕۆژ ·{' '}
              {toKurdishDigits(timeStructure.periodsPerDay)} وانە/ڕۆژ
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('subjects')}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-right transition-colors hover:border-[#1e3a8a]/40"
        >
          <span className="text-xs font-medium text-slate-500">کۆی وانە هەفتانەکان</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold text-[#1e3a8a] tabular-nums">
              {toKurdishDigits(stats.totalRequired)}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {toKurdishDigits(state.subjects.length)} بابەت · {toKurdishDigits(state.assignments.length)} دابەشکردن
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('timetable')}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-right transition-colors hover:border-[#1e3a8a]/40"
        >
          <span className="text-xs font-medium text-slate-500">دۆخی تەواوبوون و پێکدادان</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={`text-3xl font-bold tabular-nums ${
                isScheduleHealthy
                  ? 'text-emerald-700'
                  : stats.hardConflicts > 0 || stats.unplacedCount > 0
                    ? 'text-amber-600'
                    : 'text-slate-700'
              }`}
            >
              {toKurdishDigits(stats.completionPercent)}٪
            </span>
            <span className="flex items-center gap-1 text-xs font-medium">
              {isScheduleHealthy ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">بێ پێکدادان</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  <span className="text-amber-700 tabular-nums">
                    {stats.hardConflicts > 0
                      ? `${toKurdishDigits(stats.hardConflicts)} پێکدادان`
                      : `${toKurdishDigits(stats.unplacedCount)} دانەنراو`}
                  </span>
                </>
              )}
            </span>
          </div>
        </button>
      </section>

      {/* Main 2-Column Configuration Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* School Branding Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <Building2 className="h-5 w-5 text-[#1e3a8a]" />
              <div>
                <h2 className="text-base font-bold text-slate-900">ناسنامە و سەردێڕی خوێندنگا</h2>
                <p className="text-xs text-slate-500">
                  بە شێوەیەکی خۆکار لەسەر هەموو لاپەڕە چاپکراوەکان دەردەکەوێت
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="schoolName" className="mb-1.5 block text-xs font-semibold text-slate-700">
                ناوی خوێندنگا
              </label>
              <input
                id="schoolName"
                type="text"
                value={branding.schoolName}
                onChange={(e) => onUpdateBranding({ ...branding, schoolName: e.target.value })}
                placeholder="بۆ نموونە: ئامادەیی (زەند)ی وێژەیی"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
              />
            </div>

            <div>
              <label htmlFor="directorate" className="mb-1.5 block text-xs font-semibold text-slate-700">
                بەڕێوەبەرێتی پەروەردە
              </label>
              <input
                id="directorate"
                type="text"
                value={branding.directorate}
                onChange={(e) => onUpdateBranding({ ...branding, directorate: e.target.value })}
                placeholder="بۆ نموونە: بەڕێوەبەرێتی پەروەردەی ڕانیە"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="academicYear" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  ساڵی خوێندن
                </label>
                <input
                  id="academicYear"
                  type="text"
                  value={branding.academicYear}
                  onChange={(e) => onUpdateBranding({ ...branding, academicYear: e.target.value })}
                  placeholder="٢٠٢٥ - ٢٠٢٦"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 tabular-nums transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
                />
              </div>

              <div>
                <label htmlFor="principalName" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  ناوی بەڕێوەبەر
                </label>
                <input
                  id="principalName"
                  type="text"
                  value={branding.principalName}
                  onChange={(e) => onUpdateBranding({ ...branding, principalName: e.target.value })}
                  placeholder="محمد پیرۆت عبداللە"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15"
                />
              </div>
            </div>
          </div>

          {/* Live Print Header Preview */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="mb-2 text-xs font-semibold text-slate-500">پێشبینینی سەردێڕی چاپکردن</div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-center">
              <div className="text-[11px] font-medium text-slate-600">
                حکومەتی هەرێمی کوردستان · وەزارەتی پەروەردە
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#1e3a8a]">
                {branding.directorate || 'بەڕێوەبەرێتی پەروەردە'}
              </div>
              <div className="mt-1 text-base font-bold text-slate-900">
                {branding.schoolName || 'ناوی خوێندنگا'}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                ساڵی خوێندنی {branding.academicYear || '—'} · بەڕێوەبەر: {branding.principalName || '—'}
              </div>
            </div>
          </div>
        </section>

        {/* Time Structure & Period Timings */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-[#1e3a8a]" />
              <div>
                <h2 className="text-base font-bold text-slate-900">پێکهاتەی کات و ڕۆژەکانی دەوام</h2>
                <p className="text-xs text-slate-500">
                  دیاریکردنی ڕۆژە چالاکەکان، ژمارەی وانەکانی ڕۆژانە، کاتی دەستپێک و پشووەکان
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="periodsCount" className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                وانەکانی ڕۆژێک:
              </label>
              <select
                id="periodsCount"
                value={timeStructure.periodsPerDay}
                onChange={(e) => handlePeriodsCountChange(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#1e3a8a] tabular-nums focus:border-[#1e3a8a] focus:outline-none"
              >
                {[4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {toKurdishDigits(n)} وانە
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active Working Days */}
          <div className="mt-5">
            <div className="mb-2 text-xs font-semibold text-slate-700">ڕۆژە چالاکەکانی هەفتە</div>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => {
                const active = timeStructure.activeDays.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => toggleDay(day.id)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#1e3a8a] bg-[#1e3a8a] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {day.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Period Timings & Breaks Table */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pl-3">وانە</th>
                  <th className="py-2.5 px-2">دەستپێک</th>
                  <th className="py-2.5 px-2">کۆتایی</th>
                  <th className="py-2.5 px-2">پشووی دوای وانە (خولەک)</th>
                  <th className="py-2.5 pr-2">ناوی پشوو (بە دڵخواز)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {timeStructure.periodTimings.slice(0, timeStructure.periodsPerDay).map((pt) => (
                  <tr key={pt.period} className="hover:bg-slate-50/70">
                    <td className="py-2 pl-3 font-semibold text-slate-800 whitespace-nowrap">
                      {getPeriodLabel(pt.period)}
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="time"
                        value={pt.startTime}
                        onChange={(e) => updatePeriodTiming(pt.period, { startTime: e.target.value })}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="time"
                        value={pt.endTime}
                        onChange={(e) => updatePeriodTiming(pt.period, { endTime: e.target.value })}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={pt.breakAfterMinutes ?? 0}
                        onChange={(e) =>
                          updatePeriodTiming(pt.period, {
                            breakAfterMinutes: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-20 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 tabular-nums focus:border-[#1e3a8a] focus:outline-none"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="text"
                        value={pt.breakLabel ?? ''}
                        onChange={(e) => updatePeriodTiming(pt.period, { breakLabel: e.target.value })}
                        placeholder="نموونە: پشووی گەورە"
                        className="w-full min-w-[130px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-[#1e3a8a] focus:outline-none"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Data Backup, Export & Sample Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">هەڵگرتنی داتا، هەناردەکردن و هاوردەکردن</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              هەموو گۆڕانکارییەکان خۆکارانە لە وێبگەڕەکەدا پاشەکەوت دەبن. دەتوانیت فایلی یەدەگ (JSON) یان Excel/CSV دابگریت.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#1e3a8a]" />
              هەناردەکردنی فایل (JSON)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportJson(file);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-[#1e3a8a]" />
              هاوردەکردنی فایل (JSON)
            </button>

            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              داگرتن وەک Excel / CSV
            </button>

            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 text-amber-700" />
              بارکردنی داتای نموونەیی
            </button>

            <button
              type="button"
              onClick={onClearAllData}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" />
              پاککردنەوەی هەموو داتا
            </button>

            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172e6e] whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-[#f59e0b]" />
              چوونە ناو خشتەی وانەکان
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
