import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck2, Check, Moon, RefreshCw, Share2, Sun } from 'lucide-react';
import { BreakdownTable } from './components/BreakdownTable';
import { CalendarGrid } from './components/CalendarGrid';
import { CustomOverrideModal } from './components/CustomOverrideModal';
import { ExportToolbar } from './components/ExportToolbar';
import { QueryForm } from './components/QueryForm';
import { ReportTemplate, type ExportOptions } from './components/ReportTemplate';
import { ResultSummary } from './components/ResultSummary';
import { calculate } from './core/calculator';
import { getMonthsInRange, getTodayTaipei } from './core/dateUtils';
import { useCalendarData } from './hooks/useCalendarData';
import { useCustomOverrides } from './hooks/useCustomOverrides';
import {
  buildShareUrl,
  getInitialQueryConfig,
  savePreferredCity,
} from './hooks/useUrlSync';
import type { DateDisplayMode, QueryConfig, TyphoonRecord } from './types/calendar';
import { exportReportToPdf } from './utils/pdfExporter';

export function App() {
  const [config, setConfig] = useState<QueryConfig>(getInitialQueryConfig);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [dateDisplayMode, setDateDisplayMode] = useState<DateDisplayMode>('both');
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [prefillOverrideDate, setPrefillOverrideDate] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    reportTitle: '',
    includeCalendar: true,
    includeSpecialTable: true,
    includeFullDailyTable: false,
    compactCalendar: false,
    colorMode: 'color',
  });

  const pdfCaptureRef = useRef<HTMLDivElement>(null);
  const isDark = theme === 'dark';

  const {
    manifest,
    holidaysByYear,
    typhoonsByYear,
    announcedHolidayYears,
    loading,
    syncingLive,
    error: dataError,
    loadYears,
    refreshFromRemote,
  } = useCalendarData();

  const {
    overrides,
    upsertOverride,
    removeOverride,
    clearOverrides,
    importOverrides,
  } = useCustomOverrides();

  // Persist city preference
  useEffect(() => {
    savePreferredCity(config.city);
  }, [config.city]);

  // Ensure any years touched by the current query are loaded
  useEffect(() => {
    const years = new Set<number>();
    const startYear = Number(config.startDate.slice(0, 4));
    if (Number.isFinite(startYear)) {
      years.add(startYear - 1);
      years.add(startYear);
      years.add(startYear + 1);
    }
    if (config.mode === 'interval') {
      const endYear = Number(config.endDate.slice(0, 4));
      if (Number.isFinite(endYear) && startYear <= endYear && endYear - startYear <= 15) {
        for (let y = startYear; y <= endYear; y++) years.add(y);
      }
    } else {
      const estSpanYears = Math.ceil(config.offsetDays / 200) + 1;
      for (let i = -estSpanYears; i <= estSpanYears; i++) {
        if (Number.isFinite(startYear)) years.add(startYear + i);
      }
    }
    if (years.size > 0 && manifest.holidayYears.length > 0) {
      void loadYears([...years]);
    }
  }, [config.startDate, config.endDate, config.mode, config.offsetDays, manifest.holidayYears, loadYears]);

  const result = useMemo(
    () =>
      calculate(config, {
        city: config.city,
        halfDayRule: config.halfDayRule,
        holidaysByYear,
        typhoonsByYear,
        announcedHolidayYears,
        customOverrides: overrides,
      }),
    [config, holidaysByYear, typhoonsByYear, announcedHolidayYears, overrides],
  );

  const monthCount = useMemo(() => {
    if (!result.valid || result.daysInRange.length === 0) return 0;
    return getMonthsInRange(result.effectiveStartDate, result.effectiveEndDate).length;
  }, [result]);

  const handleApplyPartialTyphoon = (rec: TyphoonRecord) => {
    upsertOverride({
      date: rec.date,
      kind: rec.duration === 'half' ? 'half_typhoon' : 'holiday',
      note: `[${rec.scope}] ${rec.raw || '局部區域停止上班'}`,
    });
  };

  const handleShare = async () => {
    const shareUrl = buildShareUrl(config);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      window.history.replaceState(null, '', shareUrl);
    }
  };

  const handleDownloadPdf = async () => {
    if (!pdfCaptureRef.current || !result.valid) return;
    setExportingPdf(true);
    try {
      // Wait a frame to ensure offscreen report DOM is settled
      await new Promise((r) => setTimeout(r, 60));
      const todayStamp = getTodayTaipei().replace(/-/g, '');
      const baseTitle = exportOptions.reportTitle.trim() || '工作日計算結果';
      const safeName = baseTitle.replace(/[\\/:*?"<>|]/g, '_');
      await exportReportToPdf(pdfCaptureRef.current, `${safeName}_${todayStamp}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSyncLatest = () => {
    const curYear = new Date().getFullYear();
    void refreshFromRemote([curYear - 1, curYear, curYear + 1]);
  };

  return (
    <div
      className={`min-h-screen print:min-h-0 print:bg-white print:text-slate-900 ${
        isDark ? 'bg-[#0e0e11] text-zinc-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Interactive Screen UI */}
      <div className="print:hidden max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-5">
        {/* Header Bar */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                台灣工作日與日曆日計算工具
              </h1>
              <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                基準：行政院人事行政總處辦公日曆表 ＋ 天然災害停班課紀錄
                {manifest.lastSyncedAt && (
                  <span
                    tabIndex={0}
                    className="relative group inline-block ml-2 cursor-help focus:outline-none"
                  >
                    <span className="opacity-80 underline decoration-dotted underline-offset-4 group-hover:opacity-100 group-focus:opacity-100 transition-opacity">
                      （最後檢查：{manifest.lastSyncedAt.slice(0, 16).replace('T', ' ')}）
                    </span>
                    <span
                      role="tooltip"
                      className={`pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus:opacity-100 group-focus:visible transition-opacity duration-150 absolute left-0 top-full mt-1.5 z-20 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-normal shadow-lg ${
                        isDark
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                          : 'bg-slate-800 border-slate-700 text-white'
                      }`}
                    >
                      最近一次資料異動：
                      {(manifest.lastDataChangedAt ?? manifest.lastSyncedAt).slice(0, 16).replace('T', ' ')}
                    </span>
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Date Display Mode */}
            <div
              className={`inline-flex p-0.5 rounded-xl border text-xs ${
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-300'
              }`}
            >
              {(
                [
                  { id: 'both', label: '民+西' },
                  { id: 'roc', label: '民國' },
                  { id: 'ad', label: '西元' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDateDisplayMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                    dateDisplayMode === m.id
                      ? 'bg-blue-600 text-white'
                      : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSyncLatest}
              disabled={syncingLive}
              title="即時從雲端檢查最新人事總處日曆與颱風停班課資料"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                isDark
                  ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingLive ? 'animate-spin' : ''}`} />
              {syncingLive ? '同步中…' : '檢查最新資料'}
            </button>

            <button
              type="button"
              onClick={handleShare}
              title="複製目前查詢條件的分享網址"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                isDark
                  ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  已複製連結
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  分享連結
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title="切換深色／淺色外觀"
              className={`p-2 rounded-xl border transition-colors ${
                isDark
                  ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-amber-300'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {dataError && (
          <div className="rounded-xl border border-amber-500/50 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
            載入預存日曆資料時發生問題（{dataError}），目前暫以週末估算，或可點擊「檢查最新資料」重新同步。
          </div>
        )}

        {/* Query Form */}
        <QueryForm
          config={config}
          onChange={setConfig}
          dateDisplayMode={dateDisplayMode}
          overrideCount={overrides.length}
          onOpenOverrides={() => {
            setPrefillOverrideDate(null);
            setOverrideModalOpen(true);
          }}
          isDark={isDark}
        />

        {/* Result Summary */}
        {loading ? (
          <div
            className={`rounded-2xl border p-8 text-center text-sm ${
              isDark ? 'bg-[#17171a] border-zinc-800 text-zinc-400' : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            正在載入行政院人事行政總處日曆資料…
          </div>
        ) : (
          <>
            <ResultSummary
              result={result}
              dateDisplayMode={dateDisplayMode}
              onApplyPartialTyphoon={handleApplyPartialTyphoon}
              isDark={isDark}
            />

            {result.valid && (
              <>
                <ExportToolbar
                  options={exportOptions}
                  onChange={setExportOptions}
                  onDownloadPdf={handleDownloadPdf}
                  onPrint={handlePrint}
                  exporting={exportingPdf}
                  disabled={!result.valid}
                  monthCount={monthCount}
                  isDark={isDark}
                />

                {/* Visual Calendar Grid */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">月曆計數檢視</h2>
                  </div>
                  <CalendarGrid
                    result={result}
                    dateDisplayMode={dateDisplayMode}
                    variant={isDark ? 'dark' : 'light'}
                    columns={2}
                    onSelectDay={(dateStr) => {
                      setPrefillOverrideDate(dateStr);
                      setOverrideModalOpen(true);
                    }}
                  />
                </section>

                {/* Breakdown Table */}
                <BreakdownTable
                  result={result}
                  dateDisplayMode={dateDisplayMode}
                  variant={isDark ? 'dark' : 'light'}
                />
              </>
            )}
          </>
        )}

        <footer className={`pt-4 pb-6 text-center text-xs space-y-1 ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
          <div>
            資料來源：{manifest.sources.holidays} ・ {manifest.sources.typhoon}
          </div>
          <div>
            涵蓋國定假日年度：{manifest.holidayYears.join('、') || '載入中'} ｜ 颱風停班紀錄年度：
            {manifest.typhoonYears.join('、') || '載入中'}
          </div>
        </footer>
      </div>

      {/* Native Print View (only visible when printing / browser Save as PDF) */}
      {result.valid && (
        <div className="hidden print:block bg-white text-slate-900">
          <ReportTemplate
            result={result}
            manifest={manifest}
            dateDisplayMode={dateDisplayMode}
            options={exportOptions}
          />
        </div>
      )}

      {/* Offscreen fixed-A4-width container for Direct Download .pdf capture */}
      {result.valid && (
        <div
          aria-hidden="true"
          className="fixed -left-[99999px] top-0 w-[794px] bg-white p-6 pointer-events-none select-none print:hidden"
        >
          <div ref={pdfCaptureRef}>
            <ReportTemplate
              result={result}
              manifest={manifest}
              dateDisplayMode={dateDisplayMode}
              options={exportOptions}
            />
          </div>
        </div>
      )}

      {/* Custom Override Modal */}
      <CustomOverrideModal
        open={overrideModalOpen}
        onClose={() => setOverrideModalOpen(false)}
        overrides={overrides}
        onUpsert={upsertOverride}
        onRemove={removeOverride}
        onClear={clearOverrides}
        onImport={importOverrides}
        dateDisplayMode={dateDisplayMode}
        prefillDate={prefillOverrideDate}
        isDark={isDark}
      />
    </div>
  );
}

export default App;
