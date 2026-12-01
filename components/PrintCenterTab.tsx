import React, { useMemo } from 'react';
import {
  Download,
  FileSpreadsheet,
  Grid3X3,
  LayoutGrid,
  Printer,
  Scissors,
  UserCheck,
} from 'lucide-react';
import {
  AppDataState,
  PrintLayoutMode,
  TimetableEntry,
} from '../types/timetable';
import {
  getDayName,
  getPeriodLabel,
  getPeriodShortLabel,
  slotKey,
  toKurdishDigits,
} from '../utils/kurdish';

interface PrintCenterTabProps {
  state: AppDataState;
  printLayout: PrintLayoutMode;
  onChangePrintLayout: (mode: PrintLayoutMode) => void;
  onTriggerPrint: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
}

const OfficialPrintHeader: React.FC<{
  state: AppDataState;
  documentTitle: string;
  compact?: boolean;
}> = ({ state, documentTitle, compact = false }) => (
  <div
    className={`flex items-center justify-between border-b-2 border-[#1e3a8a] ${
      compact ? 'pb-2 mb-2.5' : 'pb-3 mb-4'
    }`}
  >
    <div className="text-right">
      <div className={`${compact ? 'text-[10px]' : 'text-xs'} font-semibold text-slate-600`}>
        حکومەتی هەرێمی کوردستان · وەزارەتی پەروەردە
      </div>
      <div className={`${compact ? 'text-xs' : 'text-sm'} font-bold text-[#1e3a8a]`}>
        {state.branding.directorate || 'بەڕێوەبەرێتی پەروەردە'}
      </div>
      <div className={`${compact ? 'text-sm' : 'text-base'} font-extrabold text-slate-900`}>
        {state.branding.schoolName || 'ناوی خوێندنگا'}
      </div>
    </div>

    <div className="text-left">
      <div className={`${compact ? 'text-sm' : 'text-base'} font-extrabold text-[#1e3a8a]`}>
        {documentTitle}
      </div>
      <div className={`${compact ? 'text-[10px]' : 'text-xs'} text-slate-600 tabular-nums`}>
        ساڵی خوێندن: {state.branding.academicYear || '—'}
      </div>
    </div>
  </div>
);

const OfficialPrintFooter: React.FC<{ principalName: string; compact?: boolean }> = ({
  principalName,
  compact = false,
}) => (
  <div
    className={`flex items-center justify-between border-t border-slate-300 text-slate-700 ${
      compact ? 'mt-3 pt-2 text-[11px]' : 'mt-6 pt-3 text-xs'
    }`}
  >
    <div>بەرواری دەرچوون: {new Date().toLocaleDateString('ar-IQ')}</div>
    <div className="text-center">
      <div className="font-bold">بەڕێوەبەری خوێندنگا</div>
      <div className="mt-1 font-semibold text-slate-900">{principalName || '____________________'}</div>
    </div>
  </div>
);

/**
 * Pure Printable Document used both inside the Print Preview area and as the sole visible DOM node during @media print.
 */
export const PrintableDocument: React.FC<{
  state: AppDataState;
  layout: PrintLayoutMode;
}> = ({ state, layout }) => {
  const { timeStructure, classes, teachers, subjects, entries, substitutionPlan } = state;

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const classEntryMap = useMemo(() => {
    const map = new Map<string, TimetableEntry>();
    for (const e of entries) map.set(`${e.classId}|${e.dayId}|${e.period}`, e);
    return map;
  }, [entries]);

  const teacherEntryMap = useMemo(() => {
    const map = new Map<string, TimetableEntry>();
    for (const e of entries) map.set(`${e.teacherId}|${e.dayId}|${e.period}`, e);
    return map;
  }, [entries]);

  if (layout === 'classes-one' || layout === 'classes-two') {
    const perPage = layout === 'classes-two' ? 2 : 1;
    const chunks: typeof classes[] = [];
    for (let i = 0; i < classes.length; i += perPage) {
      chunks.push(classes.slice(i, i + perPage));
    }

    return (
      <div className="space-y-8">
        {chunks.map((group, pageIdx) => (
          <div
            key={pageIdx}
            className={`rounded-lg border border-slate-200 bg-white p-6 print:border-0 print:p-0 ${
              pageIdx < chunks.length - 1 ? 'print-page-break' : ''
            }`}
          >
            <div className={perPage === 2 ? 'space-y-6' : ''}>
              {group.map((cls) => (
                <div key={cls.id} className="print-avoid-break">
                  <OfficialPrintHeader
                    state={state}
                    documentTitle={`خشتەی هەفتانەی ${cls.name}`}
                    compact={perPage === 2}
                  />
                  <table className="w-full border-collapse text-center">
                    <thead>
                      <tr className="bg-[#1e3a8a] text-white">
                        <th className="border border-slate-300 px-2 py-2 text-right text-xs font-bold">
                          ڕۆژ / وانە
                        </th>
                        {timeStructure.periodTimings.slice(0, timeStructure.periodsPerDay).map((pt) => (
                          <th key={pt.period} className="border border-slate-300 px-1.5 py-1.5 text-xs font-bold">
                            <div>{getPeriodShortLabel(pt.period)}</div>
                            <div className="text-[10px] font-normal text-blue-100 tabular-nums" dir="ltr">
                              {pt.startTime}-{pt.endTime}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {timeStructure.activeDays.map((dayId) => (
                        <tr key={dayId}>
                          <td className="border border-slate-300 bg-slate-50 px-2.5 py-2 text-right text-xs font-bold text-slate-900">
                            {getDayName(dayId)}
                          </td>
                          {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                            const blocked = !!cls.blockedSlots[slotKey(dayId, p)];
                            const entry = classEntryMap.get(`${cls.id}|${dayId}|${p}`);
                            const subj = entry ? subjectMap.get(entry.subjectId) : undefined;
                            const teacher = entry ? teacherMap.get(entry.teacherId) : undefined;
                            return (
                              <td
                                key={p}
                                className="border border-slate-300 px-1.5 py-2 align-middle"
                                style={entry ? { backgroundColor: subj?.color ?? '#ffffff' } : undefined}
                              >
                                {blocked ? (
                                  <span className="text-[10px] text-slate-400">داخراو</span>
                                ) : entry ? (
                                  <div>
                                    <div
                                      className="text-xs font-bold"
                                      style={{ color: subj?.textColor ?? '#0f172a' }}
                                    >
                                      {subj?.name ?? '—'}
                                    </div>
                                    <div className="mt-0.5 text-[10px] text-slate-700">
                                      {teacher?.name ?? '—'}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <OfficialPrintFooter
                    principalName={state.branding.principalName}
                    compact={perPage === 2}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (layout === 'teacher-slips') {
    const chunks: typeof teachers[] = [];
    for (let i = 0; i < teachers.length; i += 2) {
      chunks.push(teachers.slice(i, i + 2));
    }

    return (
      <div className="space-y-8">
        {chunks.map((pair, idx) => (
          <div
            key={idx}
            className={`space-y-6 rounded-lg border border-slate-200 bg-white p-6 print:border-0 print:p-0 ${
              idx < chunks.length - 1 ? 'print-page-break' : ''
            }`}
          >
            {pair.map((teacher, tIdx) => {
              const totalLessons = entries.filter((e) => e.teacherId === teacher.id).length;
              return (
                <div
                  key={teacher.id}
                  className={`print-avoid-break rounded-lg border border-dashed border-slate-400 p-4 ${
                    tIdx === 0 && pair.length > 1 ? 'mb-6' : ''
                  }`}
                >
                  <OfficialPrintHeader
                    state={state}
                    documentTitle={`کارتۆنی خشتەی ${teacher.name}`}
                    compact
                  />
                  <div className="mb-2 flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                    <span>
                      جۆر: {teacher.type === 'permanent' ? 'مامۆستای میلاک' : 'مامۆستای میوان / وانەبێژ'}
                    </span>
                    <span>کۆی بەشەوانەی هەفتانە: {toKurdishDigits(totalLessons)} وانە</span>
                  </div>

                  <table className="w-full border-collapse text-center text-[11px]">
                    <thead>
                      <tr className="bg-[#1e3a8a] text-white">
                        <th className="border border-slate-300 px-2 py-1.5 text-right font-bold">ڕۆژ</th>
                        {timeStructure.periodTimings.slice(0, timeStructure.periodsPerDay).map((pt) => (
                          <th key={pt.period} className="border border-slate-300 px-1 py-1.5 font-bold">
                            {getPeriodShortLabel(pt.period)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {timeStructure.activeDays.map((dayId) => (
                        <tr key={dayId}>
                          <td className="border border-slate-300 bg-slate-50 px-2 py-1.5 text-right font-bold">
                            {getDayName(dayId)}
                          </td>
                          {Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                            const entry = teacherEntryMap.get(`${teacher.id}|${dayId}|${p}`);
                            const cls = entry ? classMap.get(entry.classId) : undefined;
                            const subj = entry ? subjectMap.get(entry.subjectId) : undefined;
                            return (
                              <td
                                key={p}
                                className="border border-slate-300 px-1 py-1.5"
                                style={entry ? { backgroundColor: subj?.color ?? '#ffffff' } : undefined}
                              >
                                {entry ? (
                                  <div>
                                    <div className="font-bold text-slate-900">{cls?.name ?? '—'}</div>
                                    <div className="text-[10px] text-slate-700">{subj?.shortName ?? subj?.name}</div>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <OfficialPrintFooter principalName={state.branding.principalName} compact />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  if (layout === 'master-wall') {
    return (
      <div className="print-landscape rounded-lg border border-slate-200 bg-white p-5 print:border-0 print:p-0">
        <OfficialPrintHeader
          state={state}
          documentTitle="خشتەی گشتی وانەکانی خوێندنگا (دیوار)"
          compact
        />
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse text-center text-[10px]">
            <thead>
              <tr className="bg-[#1e3a8a] text-white">
                <th rowSpan={2} className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                  پۆل
                </th>
                {timeStructure.activeDays.map((dayId) => (
                  <th
                    key={dayId}
                    colSpan={timeStructure.periodsPerDay}
                    className="border border-slate-300 px-1 py-1 font-bold"
                  >
                    {getDayName(dayId)}
                  </th>
                ))}
              </tr>
              <tr className="bg-blue-950 text-blue-100">
                {timeStructure.activeDays.map((dayId) =>
                  Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => (
                    <th key={`${dayId}-${p}`} className="border border-slate-300 px-0.5 py-1 tabular-nums">
                      {toKurdishDigits(p)}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {classes.map((cls) => (
                <tr key={cls.id}>
                  <td className="border border-slate-300 bg-slate-50 px-2 py-1.5 text-right font-bold whitespace-nowrap">
                    {cls.name}
                  </td>
                  {timeStructure.activeDays.map((dayId) =>
                    Array.from({ length: timeStructure.periodsPerDay }, (_, i) => i + 1).map((p) => {
                      const entry = classEntryMap.get(`${cls.id}|${dayId}|${p}`);
                      const subj = entry ? subjectMap.get(entry.subjectId) : undefined;
                      const teacher = entry ? teacherMap.get(entry.teacherId) : undefined;
                      return (
                        <td
                          key={`${cls.id}-${dayId}-${p}`}
                          className="border border-slate-300 px-0.5 py-1 align-middle"
                          style={entry ? { backgroundColor: subj?.color ?? '#ffffff' } : undefined}
                        >
                          {entry ? (
                            <div className="leading-tight">
                              <div className="font-bold text-slate-900">
                                {subj?.shortName ?? subj?.name ?? ''}
                              </div>
                              <div className="text-[9px] text-slate-700">
                                {teacher?.name.replace(/^م\.\s*/, '').split(' ')[0] ?? ''}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <OfficialPrintFooter principalName={state.branding.principalName} compact />
      </div>
    );
  }

  // Substitutions Print Layout
  const absentSet = new Set(substitutionPlan.absentTeacherIds);
  const affected = entries
    .filter((e) => e.dayId === substitutionPlan.dayId && absentSet.has(e.teacherId))
    .sort((a, b) => a.period - b.period);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6 print:border-0 print:p-0">
      <OfficialPrintHeader
        state={state}
        documentTitle={`خشتەی جێگرەوەی ڕۆژانە — ${getDayName(substitutionPlan.dayId)} (${substitutionPlan.dateLabel})`}
      />
      {affected.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          هیچ وانەیەکی غایب بۆ ئەم ڕۆژە تۆمار نەکراوە.
        </div>
      ) : (
        <table className="w-full border-collapse text-right text-xs">
          <thead>
            <tr className="bg-[#1e3a8a] text-white">
              <th className="border border-slate-300 px-3 py-2.5">وانە</th>
              <th className="border border-slate-300 px-3 py-2.5">کات</th>
              <th className="border border-slate-300 px-3 py-2.5">پۆل / هۆبە</th>
              <th className="border border-slate-300 px-3 py-2.5">بابەت</th>
              <th className="border border-slate-300 px-3 py-2.5">مامۆستای غایب</th>
              <th className="border border-slate-300 px-3 py-2.5">مامۆستای جێگرەوە</th>
              <th className="border border-slate-300 px-3 py-2.5">واژۆی جێگرەوە</th>
            </tr>
          </thead>
          <tbody>
            {affected.map((e) => {
              const cls = classMap.get(e.classId);
              const subj = subjectMap.get(e.subjectId);
              const absT = teacherMap.get(e.teacherId);
              const subId = substitutionPlan.substitutes[e.id];
              const subT = subId ? teacherMap.get(subId) : undefined;
              const timing = timeStructure.periodTimings.find((pt) => pt.period === e.period);

              return (
                <tr key={e.id}>
                  <td className="border border-slate-300 px-3 py-2.5 font-bold">
                    {getPeriodLabel(e.period)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 tabular-nums" dir="ltr">
                    {timing ? `${timing.startTime} - ${timing.endTime}` : '—'}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 font-semibold">{cls?.name ?? '—'}</td>
                  <td className="border border-slate-300 px-3 py-2.5">{subj?.name ?? '—'}</td>
                  <td className="border border-slate-300 px-3 py-2.5 text-red-700">{absT?.name ?? '—'}</td>
                  <td className="border border-slate-300 px-3 py-2.5 font-bold text-emerald-800">
                    {subT?.name ?? 'دیارینەکراوە'}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5" />
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <OfficialPrintFooter principalName={state.branding.principalName} />
    </div>
  );
};

export const PrintCenterTab: React.FC<PrintCenterTabProps> = ({
  state,
  printLayout,
  onChangePrintLayout,
  onTriggerPrint,
  onExportJson,
  onExportCsv,
}) => {
  const layoutCards: Array<{
    id: PrintLayoutMode;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'classes-one',
      title: 'خشتەی پۆلەکان (١ لە لاپەڕەیەک)',
      desc: 'هەر پۆلێک لەسەر لاپەڕەیەکی تەواوی A4 بە گەورەیی و ڕوونی',
      icon: LayoutGrid,
    },
    {
      id: 'classes-two',
      title: 'خشتەی پۆلەکان (٢ لە لاپەڕەیەک)',
      desc: 'دوو پۆل لە هەر لاپەڕەیەکی A4 بۆ کەمکردنەوەی کاغەز',
      icon: LayoutGrid,
    },
    {
      id: 'teacher-slips',
      title: 'کارتۆنی خشتەی مامۆستایان',
      desc: 'خشتەی تایبەتی هەر مامۆستایەک بۆ بڕین و دابەشکردن بەسەر مامۆستایاندا',
      icon: Scissors,
    },
    {
      id: 'master-wall',
      title: 'خشتەی گشتی دیوار (Landscape)',
      desc: 'هەموو پۆلەکان و ڕۆژەکان لەسەر لاپەڕەیەکی پان (A4/A3 ئاسۆیی)',
      icon: Grid3X3,
    },
    {
      id: 'substitutions',
      title: 'خشتەی مۆڵەت و جێگرەوەی ڕۆژانە',
      desc: 'فۆرمی فەرمی جێگرەوەی ڕۆژانە لەگەڵ خانەی واژۆی مامۆستایان',
      icon: UserCheck,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">ناوەندی چاپکردنی پێشکەوتوو و هەناردەکردن</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              شێوازی چاپکردن هەڵبژێرە، پێشبینینەکە بببینە و ڕاستەوخۆ چاپی بکە (بۆ خشتەی دیوار، ئاڕاستەی Landscape هەڵبژێرە لە کاتی چاپدا)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onTriggerPrint}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#172e6e] whitespace-nowrap"
            >
              <Printer className="h-4 w-4 text-[#f59e0b]" />
              چاپکردن / پاشەکەوت وەک PDF
            </button>

            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" />
              داگرتن وەک Excel / CSV
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#1e3a8a]" />
              هەناردەکردنی JSON
            </button>
          </div>
        </div>

        {/* Layout Selector Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {layoutCards.map((card) => {
            const Icon = card.icon;
            const active = printLayout === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onChangePrintLayout(card.id)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-right transition-colors ${
                  active
                    ? 'border-[#1e3a8a] bg-blue-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className={`mb-2 h-5 w-5 ${active ? 'text-[#1e3a8a]' : 'text-slate-400'}`} />
                <div className={`text-xs font-bold ${active ? 'text-[#1e3a8a]' : 'text-slate-900'}`}>
                  {card.title}
                </div>
                <div className="mt-1 text-[11px] leading-relaxed text-slate-500">{card.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Print Preview Canvas */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">پێشبینینی لاپەڕەی چاپکردن</h3>
          <span className="text-xs text-slate-500">
            سەردێڕی فەرمی خوێندنگا و واژۆی بەڕێوەبەر لەخۆدەگرێت
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-4 sm:p-6">
          <PrintableDocument state={state} layout={printLayout} />
        </div>
      </section>
    </div>
  );
};
