import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Laptop,
  Share,
  Smartphone,
  Tablet,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'navy';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Suppress install UI if already running in standalone installed app mode
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  const buttonLabel = isInstallable
    ? 'دابەزاندنی ئەپ'
    : isIOS
      ? 'دابەزاندن لەسەر ئایفۆن / ئایپاد'
      : 'دابەزاندن وەک ئەپ';

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#d97706] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#b45309] whitespace-nowrap"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{buttonLabel}</span>
        </button>
      ) : variant === 'navy' ? (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#f59e0b]" />
          <span className="hidden sm:inline">{buttonLabel}</span>
          <span className="sm:hidden">دابەزاندن</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 text-[#d97706]" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-right shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  دابەزاندنی «خشتەساز» وەک ئەپ (بەبێ ئینتەرنێت)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  دوای دابەزاندن، هەموو خشتە و زانیارییەکان بەبێ ئینتەرنێت لەسەر ئامێرەکەت کار دەکەن
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="داخستن"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs leading-relaxed text-slate-700">
              {/* iPhone / iPad Safari Guide */}
              <div className={`rounded-lg border p-3.5 ${isIOS ? 'border-[#1e3a8a] bg-blue-50/70' : 'border-slate-200 bg-slate-50/60'}`}>
                <div className="flex items-center gap-2 font-bold text-[#1e3a8a]">
                  <Tablet className="h-4 w-4" />
                  <span>ئایفۆن و ئایپاد (Safari)</span>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pr-5">
                  <li>
                    لە وێبگەڕی <strong>Safari</strong> کلیک لە دوگمەی <strong>بەشکردن (Share <Share className="inline h-3.5 w-3.5" />)</strong> بکە.
                  </li>
                  <li>
                    بڕۆ خوارەوە و هەڵبژێرە: <strong>Add to Home Screen</strong> (زیادکردن بۆ شاشەی سەرەکی).
                  </li>
                  <li>
                    کلیک لە <strong>Add</strong> بکە تا ئایکۆنی خشتەساز بچێتە سەر شاشەکەت.
                  </li>
                </ol>
              </div>

              {/* Android Chrome Guide */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Smartphone className="h-4 w-4 text-[#1e3a8a]" />
                  <span>مۆبایلی ئەندرۆید (Chrome / Edge)</span>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pr-5">
                  <li>لینکەکە لە وێبگەڕی <strong>Chrome</strong> بکەرەوە.</li>
                  <li>کلیک لە سێ خاڵەکەی سەرەوە (⋮) بکە و هەڵبژێرە: <strong>Install App</strong> یان <strong>Add to Home screen</strong>.</li>
                </ol>
              </div>

              {/* Desktop Windows / Mac Guide */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Laptop className="h-4 w-4 text-[#1e3a8a]" />
                  <span>کۆمپیوتەر (Windows / Mac — Chrome / Edge)</span>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pr-5">
                  <li>لینکەکە ڕاستەوخۆ لە <strong>Chrome</strong> یان <strong>Edge</strong> بکەرەوە.</li>
                  <li>لە لای چەپی/ڕاستی شریتی ناونیشان کلیک لە ئایکۆنی <strong>Install (دابەزاندن)</strong> بکە بۆ ئەوەی وەک بەرنامەیەکی سەربەخۆ لەسەر کۆمپیوتەرەکەت دابەزێت.</li>
                </ol>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>دوای کردنەوەی یەکەم جار، هەموو فایلەکان پاشەکەوت دەبن و بەبێ ئینتەرنێت کار دەکات.</span>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg bg-[#1e3a8a] px-5 py-2 text-xs font-bold text-white hover:bg-[#172e6e]"
              >
                تێگەیشتم
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950 shadow-md"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
      <span>دۆخی بێ ئینتەرنێت (Offline) — هەموو گۆڕانکارییەکان لەسەر ئامێرەکەت پاشەکەوت دەبن</span>
    </div>
  );
};
