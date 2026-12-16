import React from 'react';
import { AlertTriangle, CloudRain, Info } from 'lucide-react';
import { formatDisplayDate, getWeekdayLabel } from '../core/dateUtils';
import type { CalculationResult, DateDisplayMode, TyphoonRecord } from '../types/calendar';

interface ResultSummaryProps {
  result: CalculationResult;
  dateDisplayMode: DateDisplayMode;
  onApplyPartialTyphoon: (record: TyphoonRecord) => void;
  isDark: boolean;
}

export const ResultSummary: React.FC<ResultSummaryProps> = ({
  result,
  dateDisplayMode,
  onApplyPartialTyphoon,
  isDark,
}) => {
  if (!result.valid) {
    return (
      <div className="rounded-2xl border border-rose-500/50 bg-rose-950/30 p-4 text-rose-200 flex items-center gap-2.5 text-sm">
        <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
        <span>{result.error}</span>
      </div>
    );
  }

  const { config, stats } = result;
  const basisLabel = config.basis === 'workday' ? '工作日' : '日曆日';
  const anchorLabel = config.startAnchor === 'inclusive' ? '當日起算' : '次日起算';

  return (
    <div className="space-y-3">
      {/* Unannounced year warning */}
      {result.unannouncedYears.length > 0 && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5 ${
            isDark
              ? 'bg-amber-950/40 border-amber-600/50 text-amber-200'
              : 'bg-amber-50 border-amber-400 text-amber-900'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <div>
            <strong>年度尚未公告提醒：</strong>
            {result.unannouncedYears.join('、')} 年行政院人事行政總處辦公日曆表尚未發布，該年度區間暫以「週六、週日」作為例假日估算。
          </div>
        </div>
      )}

      {/* Partial typhoon alerts */}
      {result.partialTyphoonInRange.length > 0 && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm space-y-2 ${
            isDark
              ? 'bg-sky-950/40 border-sky-600/50 text-sky-100'
              : 'bg-sky-50 border-sky-400 text-sky-950'
          }`}
        >
          <div className="flex items-start gap-2">
            <CloudRain className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
            <div>
              <strong>偵測到 {config.city} 局部鄉鎮／區域停班紀錄：</strong>
              預設不計為全縣市停班，若您位於以下區域可一鍵套用為自訂例外：
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pl-6">
            {result.partialTyphoonInRange.map((rec) => (
              <div
                key={`${rec.date}-${rec.scope}`}
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs ${
                  isDark ? 'bg-zinc-900/80 border-zinc-700' : 'bg-white border-sky-300'
                }`}
              >
                <span>
                  {formatDisplayDate(rec.date, dateDisplayMode)} [{rec.scope}] (
                  {rec.duration === 'half' ? '半天' : '全天'})
                </span>
                <button
                  type="button"
                  onClick={() => onApplyPartialTyphoon(rec)}
                  className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-medium"
                >
                  一鍵套用
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Summary Card */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 ${
          isDark
            ? 'bg-[#17171a] border-zinc-800 text-zinc-100'
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className={`text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
              {config.mode === 'interval'
                ? `區間查詢結果（${basisLabel}・${anchorLabel}・${config.city}）`
                : `推算日期結果（${config.offsetDirection === 'forward' ? '往後' : '往前'} ${config.offsetDays} ${basisLabel}・${anchorLabel}・${config.city}）`}
            </div>

            {config.mode === 'interval' ? (
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-bold tracking-tight text-blue-500">
                  {result.totalCount}
                </span>
                <span className="text-base font-medium">
                  個{basisLabel}
                </span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-bold tracking-tight text-blue-500">
                    {result.targetDate ? formatDisplayDate(result.targetDate, dateDisplayMode) : '-'}
                  </span>
                  {result.targetDate && (
                    <span className={`text-base font-medium ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                      （星期{getWeekdayLabel(result.targetDate)}）
                    </span>
                  )}
                </div>

                {result.originalTargetDate && result.targetDate !== result.originalTargetDate && (
                  <div className={`text-xs flex items-center gap-1.5 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    原訂 {formatDisplayDate(result.originalTargetDate, dateDisplayMode)}（
                    {result.deferReason}），已自動調整至最近工作日
                  </div>
                )}

                {result.halfDayOverflowNote && (
                  <div className={`text-xs flex items-center gap-1.5 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    {result.halfDayOverflowNote}
                  </div>
                )}
              </div>
            )}

            <div className={`text-xs pt-1 ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
              計算涵蓋區間：{formatDisplayDate(result.effectiveStartDate, dateDisplayMode)} ～{' '}
              {formatDisplayDate(result.effectiveEndDate, dateDisplayMode)}
            </div>
          </div>

          {/* Stat Pills */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
            {[
              { label: '區間日曆', val: result.calendarTotalDays, tone: 'neutral' },
              { label: '週末例假', val: stats.weekends, tone: 'rose' },
              { label: '國定假日', val: stats.nationalHolidays, tone: 'rose' },
              { label: '補班日', val: stats.makeupWorkdays, tone: 'cyan' },
              {
                label: '颱風停班',
                val: stats.typhoonFullDays + (stats.typhoonHalfDays > 0 ? stats.typhoonHalfDays * 0.5 : 0),
                sub: stats.typhoonHalfDays > 0 ? `(含${stats.typhoonHalfDays}半天)` : undefined,
                tone: 'amber',
              },
              { label: '自訂調整', val: stats.customAdjustments, tone: 'violet' },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border px-2.5 py-2 ${
                  isDark ? 'bg-zinc-900/70 border-zinc-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  {item.label}
                </div>
                <div
                  className={`text-base font-bold mt-0.5 ${
                    item.tone === 'rose' && item.val > 0
                      ? isDark
                        ? 'text-rose-400'
                        : 'text-rose-600'
                      : item.tone === 'cyan' && item.val > 0
                        ? isDark
                          ? 'text-cyan-400'
                          : 'text-teal-700'
                        : item.tone === 'amber' && item.val > 0
                          ? isDark
                            ? 'text-amber-400'
                            : 'text-amber-700'
                          : item.tone === 'violet' && item.val > 0
                            ? isDark
                              ? 'text-violet-400'
                              : 'text-violet-700'
                            : isDark
                              ? 'text-zinc-100'
                              : 'text-slate-800'
                  }`}
                >
                  {item.val}
                </div>
                {item.sub && (
                  <div className={`text-[9px] ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
                    {item.sub}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
