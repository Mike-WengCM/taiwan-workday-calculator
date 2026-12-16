import React, { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import {
  formatDisplayDate,
  getCalendarWeeks,
  getMonthsInRange,
  toRocYear,
  WEEKDAY_LABELS,
} from '../core/dateUtils';
import type { CalculationResult, CalendarCellMeta, DateDisplayMode } from '../types/calendar';

interface CalendarGridProps {
  result: CalculationResult;
  dateDisplayMode: DateDisplayMode;
  variant: 'dark' | 'light' | 'print';
  columns?: 2 | 3;
  onSelectDay?: (dateStr: string) => void;
}

function getReadableHolidayLabel(name: string): string {
  if (!name || name === '星期六' || name === '星期日') return '';
  if (name === '開國紀念日') return '元旦';
  if (name === '臺灣光復暨金門古寧頭大捷紀念日') return '光復節';
  if (name === '孔子誕辰紀念日/教師節') return '教師節';
  if (name === '和平紀念日') return '228紀念日';
  return name;
}

function formatMonthTitle(year: number, month: number, mode: DateDisplayMode): string {
  const roc = toRocYear(year);
  if (mode === 'roc') return `民國 ${roc}年 ${month}月`;
  if (mode === 'ad') return `${year}年 ${month}月`;
  return `${year}年 ${month}月（民國 ${roc}年）`;
}

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  result,
  dateDisplayMode,
  variant,
  columns = 2,
  onSelectDay,
}) => {
  const isDark = variant === 'dark';
  const isPrint = variant === 'print';
  const [hoveredCell, setHoveredCell] = useState<CalendarCellMeta | null>(null);

  const cellMap = useMemo(() => {
    const map = new Map<string, CalendarCellMeta>();
    for (const cell of result.daysInRange) {
      map.set(cell.date, cell);
    }
    return map;
  }, [result.daysInRange]);

  const months = useMemo(() => {
    if (!result.valid || result.daysInRange.length === 0) return [];
    return getMonthsInRange(result.effectiveStartDate, result.effectiveEndDate);
  }, [result.valid, result.daysInRange.length, result.effectiveStartDate, result.effectiveEndDate]);

  // Pre-compute per-month counted & off-day totals
  const monthStatsMap = useMemo(() => {
    const map = new Map<string, { counted: number; offDays: number; typhoonDays: number; makeupDays: number }>();
    for (const cell of result.daysInRange) {
      const ym = cell.date.slice(0, 7);
      const cur = map.get(ym) ?? { counted: 0, offDays: 0, typhoonDays: 0, makeupDays: 0 };
      if (cell.role !== 'anchor_excluded') {
        if (result.config.basis === 'calendar') {
          cur.counted += 1;
        } else {
          cur.counted += cell.dayInfo.weight;
        }
        if (cell.dayInfo.weight === 0) cur.offDays += 1;
        if (cell.dayInfo.category === 'typhoon_full') cur.typhoonDays += 1;
        if (cell.dayInfo.category === 'typhoon_half') cur.typhoonDays += 0.5;
        if (cell.dayInfo.category === 'makeup_workday') cur.makeupDays += 1;
      }
      map.set(ym, cur);
    }
    return map;
  }, [result.daysInRange, result.config.basis]);

  if (!result.valid || months.length === 0) return null;

  const gridClass =
    columns === 3
      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-3 print:gap-2.5'
      : 'grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3';

  return (
    <div className="space-y-3">
      {/* Compact Visual Legend */}
      <div
        className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs px-3.5 py-2.5 rounded-xl border ${
          isDark
            ? 'bg-zinc-900/80 border-zinc-800 text-zinc-300'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}
      >
        <span className="font-semibold">圖例：</span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded border border-dashed ${
              isDark ? 'border-zinc-500 bg-zinc-800/60' : 'border-slate-500 bg-white'
            }`}
          />
          起算基準(不計)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded border ${
              isDark ? 'border-blue-500 bg-blue-950/80' : 'border-blue-600 bg-blue-50'
            }`}
          />
          計入日(附累計數)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-blue-600 border border-blue-400" />
          終點 / 到期日
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded border ${
              isDark ? 'border-rose-900/60 bg-rose-950/25' : 'border-rose-200 bg-rose-50/60'
            }`}
          />
          週末例假
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded border ${
              isDark ? 'border-rose-500 bg-rose-950/75' : 'border-rose-500 bg-rose-100'
            }`}
          />
          國定／彈假
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded border ${
              isDark ? 'border-cyan-500 bg-cyan-950/70' : 'border-teal-600 bg-teal-50'
            }`}
          />
          補班日
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3.5 h-3.5 rounded border ${
              isDark ? 'border-amber-500 bg-amber-950/70' : 'border-amber-600 bg-amber-50'
            }`}
          />
          颱風／半天停班
        </span>
      </div>

      {/* Month Cards */}
      <div className={gridClass}>
        {months.map(({ year, month }) => {
          const weeks = getCalendarWeeks(year, month);
          const ymKey = `${year}-${String(month).padStart(2, '0')}`;
          const mStats = monthStatsMap.get(ymKey);

          return (
            <div
              key={ymKey}
              data-pdf-month-card="true"
              className={`rounded-2xl border p-3.5 sm:p-4 break-inside-avoid ${
                isDark
                  ? 'bg-[#17171a] border-zinc-800 text-zinc-100'
                  : 'bg-white border-slate-200 text-slate-900 shadow-sm'
              }`}
            >
              {/* Month Header + Per-Month Mini Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-dashed border-zinc-700/40">
                <div className={`font-bold tracking-wide text-sm ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                  {formatMonthTitle(year, month, dateDisplayMode)}
                </div>

                {mStats && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        isDark ? 'bg-blue-950/80 text-blue-300 border border-blue-800/70' : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      計 {mStats.counted} 日
                    </span>
                    {mStats.offDays > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          isDark ? 'bg-zinc-800/90 text-zinc-300' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        休 {mStats.offDays}
                      </span>
                    )}
                    {mStats.makeupDays > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          isDark ? 'bg-cyan-950/80 text-cyan-300' : 'bg-teal-50 text-teal-700'
                        }`}
                      >
                        補班 {mStats.makeupDays}
                      </span>
                    )}
                    {mStats.typhoonDays > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          isDark ? 'bg-amber-950/80 text-amber-300' : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        颱風 {mStats.typhoonDays}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Weekday Labels */}
              <div className="grid grid-cols-7 gap-1.5 mb-1.5">
                {WEEKDAY_LABELS.map((wd, idx) => {
                  const isWknd = idx === 0 || idx === 6;
                  return (
                    <div
                      key={wd}
                      className={`text-center text-xs font-semibold ${
                        isWknd
                          ? isDark
                            ? 'text-rose-400/80'
                            : 'text-rose-600/80'
                          : isDark
                            ? 'text-zinc-400'
                            : 'text-slate-600'
                      }`}
                    >
                      {wd}
                    </div>
                  );
                })}
              </div>

              {/* Calendar Weeks */}
              <div className="space-y-1.5">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-cols-7 gap-1.5">
                    {week.map((dateStr, dIdx) => {
                      if (!dateStr) {
                        return <div key={dIdx} className={isPrint ? 'h-11' : 'h-13 sm:h-14'} />;
                      }

                      const dayNum = Number(dateStr.slice(8, 10));
                      const cell = cellMap.get(dateStr);
                      const isWkndCol = dIdx === 0 || dIdx === 6;

                      if (!cell) {
                        return (
                          <div
                            key={dateStr}
                            onClick={onSelectDay ? () => onSelectDay(dateStr) : undefined}
                            title={`${formatDisplayDate(dateStr, dateDisplayMode)}（區間外，點擊可設定自訂假日/補班）`}
                            className={`${isPrint ? 'h-11' : 'h-13 sm:h-14'} flex items-center justify-center rounded-lg text-xs select-none transition-colors ${
                              onSelectDay ? 'cursor-pointer hover:bg-zinc-800/30' : ''
                            } ${
                              isWkndCol
                                ? isDark
                                  ? 'text-zinc-700'
                                  : 'text-slate-300'
                                : isDark
                                  ? 'text-zinc-600'
                                  : 'text-slate-400'
                            }`}
                          >
                            {dayNum}
                          </div>
                        );
                      }

                      const { dayInfo, role, cumulativeCount, isTarget, isRangeEnd, isOriginalDueDate } = cell;
                      const cat = dayInfo.category;
                      const isEndpoint = Boolean(isTarget || (result.config.mode === 'interval' && isRangeEnd));

                      let boxStyle = '';
                      let dayTextStyle = '';
                      let label = '';
                      let labelStyle = '';
                      let countBadgeStyle = '';

                      if (role === 'anchor_excluded') {
                        boxStyle = isDark
                          ? 'border border-dashed border-zinc-500 bg-zinc-900/70'
                          : 'border border-dashed border-slate-500 bg-slate-50';
                        dayTextStyle = isDark ? 'text-zinc-200 font-semibold' : 'text-slate-700 font-semibold';
                        label = '起算';
                        labelStyle = isDark ? 'text-zinc-400' : 'text-slate-500';
                      } else if (isEndpoint && role === 'counted') {
                        // Standout solid highlight for target / final end date
                        boxStyle = isDark
                          ? 'border border-blue-400 bg-blue-600 shadow-md shadow-blue-900/40'
                          : 'border border-blue-700 bg-blue-600 shadow-sm';
                        dayTextStyle = 'text-white font-bold';
                        label = result.config.mode === 'offset' ? '到期' : '迄';
                        labelStyle = 'text-blue-100 font-semibold';
                        countBadgeStyle = 'bg-amber-400 text-zinc-950 font-bold';
                      } else if (cat === 'typhoon_full' || cat === 'typhoon_half') {
                        boxStyle = isDark
                          ? 'border border-amber-500/80 bg-amber-950/50'
                          : 'border border-amber-500 bg-amber-50';
                        dayTextStyle = isDark ? 'text-amber-200 font-semibold' : 'text-amber-950 font-semibold';
                        label = cat === 'typhoon_half' ? '半天停班' : '颱風停班';
                        labelStyle = isDark ? 'text-amber-300' : 'text-amber-800';
                        countBadgeStyle = isDark ? 'text-amber-300 font-bold' : 'text-amber-900 font-bold';
                      } else if (cat === 'makeup_workday') {
                        boxStyle = isDark
                          ? 'border border-cyan-500/80 bg-cyan-950/50'
                          : 'border border-teal-600 bg-teal-50';
                        dayTextStyle = isDark ? 'text-cyan-100 font-semibold' : 'text-teal-950 font-semibold';
                        label = '補班';
                        labelStyle = isDark ? 'text-cyan-300' : 'text-teal-800';
                        countBadgeStyle = isDark ? 'text-amber-300 font-bold' : 'text-teal-900 font-bold';
                      } else if (cat === 'national_holiday' || cat === 'custom_holiday') {
                        boxStyle = isDark
                          ? 'border border-rose-500/80 bg-rose-950/60'
                          : 'border border-rose-500 bg-rose-100/80';
                        dayTextStyle = isDark ? 'text-rose-100 font-semibold' : 'text-rose-950 font-semibold';
                        label =
                          cat === 'custom_holiday'
                            ? getReadableHolidayLabel(dayInfo.reason) || '自訂休'
                            : getReadableHolidayLabel(dayInfo.reason);
                        labelStyle = isDark ? 'text-rose-200' : 'text-rose-800';
                        countBadgeStyle = isDark ? 'text-amber-300 font-bold' : 'text-blue-800 font-bold';
                      } else if (cat === 'weekend') {
                        // Recessed softer weekend style so real holidays & workdays stand out cleanly
                        boxStyle = isDark
                          ? 'border border-rose-900/45 bg-rose-950/20'
                          : 'border border-rose-200/90 bg-rose-50/45';
                        dayTextStyle = isDark ? 'text-rose-300/75' : 'text-rose-700/80';
                        label = '休';
                        labelStyle = isDark ? 'text-rose-400/55' : 'text-rose-500/75';
                        countBadgeStyle = isDark ? 'text-amber-300 font-bold' : 'text-blue-800 font-bold';
                      } else {
                        // Normal workday or custom workday counted
                        boxStyle = isDark
                          ? 'border border-blue-500/65 bg-blue-950/40'
                          : 'border border-blue-500/80 bg-blue-50/90';
                        dayTextStyle = isDark ? 'text-zinc-100 font-semibold' : 'text-slate-900 font-semibold';
                        if (cat === 'custom_workday') {
                          label = '自訂班';
                          labelStyle = isDark ? 'text-violet-300' : 'text-violet-700';
                        }
                        countBadgeStyle = isDark
                          ? 'text-amber-300 font-bold'
                          : 'text-blue-700 font-bold';
                      }

                      if (isOriginalDueDate && !isEndpoint) {
                        boxStyle += isDark ? ' ring-1 ring-amber-400' : ' ring-1 ring-amber-600';
                      }

                      return (
                        <div
                          key={dateStr}
                          onMouseEnter={() => setHoveredCell(cell)}
                          onMouseLeave={() => setHoveredCell((cur) => (cur?.date === cell.date ? null : cur))}
                          onClick={onSelectDay ? () => onSelectDay(dateStr) : undefined}
                          title={`${formatDisplayDate(dateStr, 'both')} (${dayInfo.weekdayLabel}) - ${dayInfo.reason}`}
                          className={`relative ${
                            isPrint ? 'h-11' : 'h-13 sm:h-14'
                          } rounded-lg px-1 py-1 flex flex-col justify-between select-none ${boxStyle} ${
                            onSelectDay ? 'cursor-pointer hover:brightness-110' : ''
                          }`}
                        >
                          {/* Top Row: Day number + override / original mark */}
                          <div className="flex items-start justify-between leading-none">
                            <span className={`text-xs sm:text-[13px] leading-none pl-0.5 pt-0.5 ${dayTextStyle}`}>
                              {dayNum}
                            </span>

                            <div className="flex items-center gap-0.5">
                              {dayInfo.hasCustomOverride && (
                                <span
                                  className={`text-[9px] font-bold leading-none ${
                                    isEndpoint ? 'text-amber-200' : isDark ? 'text-violet-300' : 'text-violet-700'
                                  }`}
                                >
                                  *
                                </span>
                              )}
                              {!isEndpoint && isOriginalDueDate && (
                                <span
                                  className={`px-1 py-0.2 rounded text-[8px] font-bold leading-tight ${
                                    isDark ? 'bg-amber-500 text-zinc-950' : 'bg-amber-600 text-white'
                                  }`}
                                >
                                  原訂
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Bottom Row: Reason Label + Cumulative Count */}
                          <div className="flex items-end justify-between gap-0.5 leading-none">
                            {label ? (
                              <span
                                className={`text-[9px] sm:text-[10px] leading-[1.1] line-clamp-2 ${labelStyle}`}
                              >
                                {label}
                              </span>
                            ) : (
                              <span />
                            )}

                            {cumulativeCount !== undefined && (
                              <span
                                className={`text-[10px] sm:text-[11px] leading-none shrink-0 ${
                                  isEndpoint
                                    ? `px-1 py-0.5 rounded ${countBadgeStyle}`
                                    : countBadgeStyle
                                }`}
                              >
                                {cumulativeCount}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Day Inspector Strip (shows full un-truncated info on hover) */}
      {!isPrint && (
        <div
          className={`min-h-9 rounded-xl border px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
            isDark
              ? 'bg-zinc-900/60 border-zinc-800 text-zinc-300'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {hoveredCell ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold">
                  {formatDisplayDate(hoveredCell.date, 'both')}（星期{hoveredCell.dayInfo.weekdayLabel}）
                </span>
                <span className="opacity-50">|</span>
                <span className="font-medium">{hoveredCell.dayInfo.reason}</span>
                {hoveredCell.cumulativeCount !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      isDark ? 'bg-blue-950 text-blue-300' : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    累計第 {hoveredCell.cumulativeCount} 日
                  </span>
                )}
                {hoveredCell.role === 'anchor_excluded' && (
                  <span className="opacity-75">起算基準日（不計入）</span>
                )}
                {hoveredCell.dayInfo.typhoonNote && (
                  <span className={isDark ? 'text-amber-300' : 'text-amber-700'}>
                    ・{hoveredCell.dayInfo.typhoonNote}
                  </span>
                )}
              </div>
              {onSelectDay && (
                <span className="inline-flex items-center gap-1 opacity-75">
                  <SlidersHorizontal className="w-3 h-3" />
                  點擊該格可自訂放假／補班
                </span>
              )}
            </>
          ) : (
            <span className={isDark ? 'text-zinc-500' : 'text-slate-500'}>
              提示：將游標移至上方任一日期格即可檢視完整節日與累計說明；點擊日期格可快速新增自訂假日或補班。
            </span>
          )}
        </div>
      )}
    </div>
  );
};
