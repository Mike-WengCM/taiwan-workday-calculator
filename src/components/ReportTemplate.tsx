import React, { useMemo } from 'react';
import {
  formatDisplayDate,
  getCalendarWeeks,
  getMonthsInRange,
  getTodayTaipei,
  getWeekdayLabel,
  toRocYear,
  WEEKDAY_LABELS,
} from '../core/dateUtils';
import type {
  CalculationResult,
  CalendarCellMeta,
  DataManifest,
  DateDisplayMode,
} from '../types/calendar';

export type PrintColorMode = 'color' | 'grayscale';

export interface ExportOptions {
  reportTitle: string;
  includeCalendar: boolean;
  includeSpecialTable: boolean;
  includeFullDailyTable: boolean;
  compactCalendar: boolean;
  colorMode: PrintColorMode;
}

interface ReportTemplateProps {
  result: CalculationResult;
  manifest: DataManifest;
  dateDisplayMode: DateDisplayMode;
  options: ExportOptions;
}

function getReadableLabel(name: string): string {
  if (!name || name === '星期六' || name === '星期日') return '';
  if (name === '開國紀念日') return '元旦';
  if (name === '臺灣光復暨金門古寧頭大捷紀念日') return '光復節';
  if (name === '孔子誕辰紀念日/教師節') return '教師節';
  if (name === '和平紀念日') return '228紀念日';
  return name;
}

function halfDayRuleLabel(rule: CalculationResult['config']['halfDayRule']): string {
  if (rule === 'half') return '計 0.5 日';
  if (rule === 'off') return '視同放假 (0 日)';
  return '視同上班 (1 日)';
}

function formatMonthTitle(year: number, month: number, mode: DateDisplayMode): string {
  const roc = toRocYear(year);
  if (mode === 'roc') return `民國 ${roc}年 ${month}月`;
  if (mode === 'ad') return `${year}年 ${month}月`;
  return `${year}年 ${month}月（民國 ${roc}年）`;
}

export const ReportTemplate: React.FC<ReportTemplateProps> = ({
  result,
  manifest,
  dateDisplayMode,
  options,
}) => {
  const { config, stats } = result;
  const isGray = options.colorMode === 'grayscale';
  const isCompact = options.compactCalendar;

  const cellMap = useMemo(() => {
    const map = new Map<string, CalendarCellMeta>();
    for (const cell of result.daysInRange) map.set(cell.date, cell);
    return map;
  }, [result.daysInRange]);

  const months = useMemo(() => {
    if (!result.valid || result.daysInRange.length === 0) return [];
    return getMonthsInRange(result.effectiveStartDate, result.effectiveEndDate);
  }, [result.valid, result.daysInRange.length, result.effectiveStartDate, result.effectiveEndDate]);

  const monthStatsMap = useMemo(() => {
    const map = new Map<string, { counted: number; offDays: number }>();
    for (const cell of result.daysInRange) {
      const ym = cell.date.slice(0, 7);
      const cur = map.get(ym) ?? { counted: 0, offDays: 0 };
      if (cell.role !== 'anchor_excluded') {
        cur.counted += result.config.basis === 'calendar' ? 1 : cell.dayInfo.weight;
        if (cell.dayInfo.weight === 0) cur.offDays += 1;
      }
      map.set(ym, cur);
    }
    return map;
  }, [result.daysInRange, result.config.basis]);

  const colsPerRow = isCompact ? 3 : 2;
  const monthRows = useMemo(() => {
    const rows: Array<Array<{ year: number; month: number }>> = [];
    for (let i = 0; i < months.length; i += colsPerRow) {
      rows.push(months.slice(i, i + colsPerRow));
    }
    return rows;
  }, [months, colsPerRow]);

  const tableRows = options.includeFullDailyTable
    ? result.allBreakdown
    : options.includeSpecialTable
      ? result.specialBreakdown
      : [];

  const tableChunks = useMemo(() => {
    const chunkSize = 20;
    const chunks: typeof tableRows[] = [];
    for (let i = 0; i < tableRows.length; i += chunkSize) {
      chunks.push(tableRows.slice(i, i + chunkSize));
    }
    return chunks;
  }, [tableRows]);

  if (!result.valid) return null;

  const basisLabel = config.basis === 'workday' ? '工作日' : '日曆日';
  const anchorLabel = config.startAnchor === 'inclusive' ? '當日起算（含當日）' : '次日起算（不含當日）';
  const generatedToday = getTodayTaipei();

  return (
    <div
      className={`bg-white text-slate-900 font-sans leading-normal space-y-4 ${
        isGray ? 'grayscale contrast-125' : ''
      }`}
    >
      {/* Block 1: Header + Query Summary + Result Box */}
      <div data-pdf-block="summary" className="space-y-3">
        <div className="border-b-2 border-slate-800 pb-2.5 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {options.reportTitle.trim() || '工作日／日曆日計算結果明細表'}
            </h1>
            {options.reportTitle.trim() && (
              <div className="text-xs text-slate-600 mt-0.5">工作日／日曆日計算結果明細表</div>
            )}
          </div>
          <div className="text-right text-[11px] text-slate-600 shrink-0">
            <div>產出日期：{formatDisplayDate(generatedToday, 'both')}</div>
            <div>適用地區：{config.city}</div>
          </div>
        </div>

        {/* Query Conditions */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5">
          <div>
            <span className="text-slate-500">查詢模式：</span>
            <span className="font-semibold">
              {config.mode === 'interval'
                ? '區間查詢'
                : `推算日期（${config.offsetDirection === 'forward' ? '往後推算' : '往前倒推'} ${config.offsetDays} ${basisLabel}）`}
            </span>
          </div>
          <div>
            <span className="text-slate-500">計算基準與起算：</span>
            <span className="font-semibold">
              {basisLabel}・{anchorLabel}
            </span>
          </div>
          <div>
            <span className="text-slate-500">起算基準日：</span>
            <span className="font-semibold">
              {formatDisplayDate(config.startDate, dateDisplayMode)}（星期{getWeekdayLabel(config.startDate)}）
            </span>
          </div>
          <div>
            <span className="text-slate-500">半天停班規則：</span>
            <span className="font-semibold">{halfDayRuleLabel(config.halfDayRule)}</span>
          </div>
          {config.mode === 'interval' ? (
            <div>
              <span className="text-slate-500">結束日期：</span>
              <span className="font-semibold">
                {formatDisplayDate(config.endDate, dateDisplayMode)}（星期{getWeekdayLabel(config.endDate)}）
              </span>
            </div>
          ) : (
            <div>
              <span className="text-slate-500">末日遇假日順延：</span>
              <span className="font-semibold">{config.deferIfHoliday ? '是（調整至最近工作日）' : '否'}</span>
            </div>
          )}
          <div>
            <span className="text-slate-500">計算涵蓋區間：</span>
            <span className="font-semibold">
              {formatDisplayDate(result.effectiveStartDate, dateDisplayMode)} ～{' '}
              {formatDisplayDate(result.effectiveEndDate, dateDisplayMode)}
            </span>
          </div>
        </div>

        {/* Result Hero Box */}
        <div
          className={`border-2 rounded-lg px-4 py-3 flex items-center justify-between gap-4 ${
            isGray ? 'border-slate-900 bg-slate-100' : 'border-blue-700 bg-blue-50/70'
          }`}
        >
          <div className="space-y-0.5">
            <div className={`text-xs font-medium ${isGray ? 'text-slate-700' : 'text-blue-900'}`}>
              {config.mode === 'interval' ? `計算總${basisLabel}數` : '推算目標日期'}
            </div>
            <div className={`text-xl font-bold ${isGray ? 'text-slate-950' : 'text-blue-950'}`}>
              {config.mode === 'interval' ? (
                <span>
                  {result.totalCount} 個{basisLabel}
                </span>
              ) : (
                <span>
                  {result.targetDate ? formatDisplayDate(result.targetDate, dateDisplayMode) : '-'}
                  {result.targetDate ? `（星期${getWeekdayLabel(result.targetDate)}）` : ''}
                </span>
              )}
            </div>
            {result.originalTargetDate && result.targetDate !== result.originalTargetDate && (
              <div className={`text-[11px] font-medium ${isGray ? 'text-slate-800' : 'text-amber-800'}`}>
                ※ 原訂到期日 {formatDisplayDate(result.originalTargetDate, dateDisplayMode)}（
                {result.deferReason}），已調整至最近工作日
              </div>
            )}
            {result.halfDayOverflowNote && (
              <div className={`text-[11px] font-medium ${isGray ? 'text-slate-800' : 'text-amber-800'}`}>
                ※ {result.halfDayOverflowNote}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[11px] shrink-0">
            <div className="bg-white border border-slate-300 rounded px-2.5 py-1">
              <div className="text-slate-500">區間日曆</div>
              <div className="font-bold text-slate-900">{result.calendarTotalDays}</div>
            </div>
            <div className="bg-white border border-slate-300 rounded px-2.5 py-1">
              <div className="text-slate-500">週末／國定</div>
              <div className={`font-bold ${isGray ? 'text-slate-900' : 'text-rose-700'}`}>
                {stats.weekends} / {stats.nationalHolidays}
              </div>
            </div>
            <div className="bg-white border border-slate-300 rounded px-2.5 py-1">
              <div className="text-slate-500">補班／颱風／自訂</div>
              <div className="font-bold text-slate-900">
                {stats.makeupWorkdays} / {stats.typhoonFullDays + stats.typhoonHalfDays * 0.5} /{' '}
                {stats.customAdjustments}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Calendar Visualization Section */}
      {options.includeCalendar && months.length > 0 && (
        <div className="space-y-2.5">
          <div
            data-pdf-block="calendar-legend"
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-slate-800"
          >
            <span className="font-bold">月曆圖例：</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded border border-dashed border-slate-600 bg-white inline-block" />
              起算基準(不計)
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-3 h-3 rounded border inline-block ${
                  isGray ? 'border-slate-700 bg-slate-100' : 'border-blue-600 bg-blue-50'
                }`}
              />
              計入日(附累計數)
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-3 h-3 rounded border inline-block ${
                  isGray ? 'bg-slate-900 border-slate-900' : 'bg-blue-700 border-blue-800'
                }`}
              />
              終點／到期日
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-3 h-3 rounded border inline-block ${
                  isGray ? 'border-slate-300 bg-white' : 'border-rose-200 bg-rose-50/60'
                }`}
              />
              週末例假
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-3 h-3 rounded border inline-block ${
                  isGray ? 'border-slate-700 bg-slate-200' : 'border-rose-500 bg-rose-100'
                }`}
              />
              國定假日
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-3 h-3 rounded border inline-block ${
                  isGray ? 'border-slate-700 bg-slate-100' : 'border-teal-600 bg-teal-50'
                }`}
              />
              補班日
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-3 h-3 rounded border inline-block ${
                  isGray ? 'border-slate-800 bg-slate-200' : 'border-amber-600 bg-amber-50'
                }`}
              />
              颱風／半天
            </span>
          </div>

          {monthRows.map((row, rowIdx) => (
            <div
              key={rowIdx}
              data-pdf-block={`calendar-row-${rowIdx}`}
              className={`grid break-inside-avoid ${
                isCompact ? 'grid-cols-3 gap-2' : 'grid-cols-2 gap-3'
              }`}
            >
              {row.map(({ year, month }) => {
                const weeks = getCalendarWeeks(year, month);
                const ymKey = `${year}-${String(month).padStart(2, '0')}`;
                const mStats = monthStatsMap.get(ymKey);

                return (
                  <div
                    key={ymKey}
                    className={`rounded-lg border border-slate-300 bg-white break-inside-avoid ${
                      isCompact ? 'p-1.5' : 'p-2.5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5 pb-1 border-b border-dashed border-slate-200">
                      <div className={`${isCompact ? 'text-[10.5px]' : 'text-xs'} font-bold text-slate-900 truncate`}>
                        {formatMonthTitle(year, month, dateDisplayMode)}
                      </div>
                      {mStats && (
                        <div className={`${isCompact ? 'text-[9px]' : 'text-[10px]'} text-slate-600 font-medium shrink-0`}>
                          計{mStats.counted}
                          {mStats.offDays > 0 ? `/休${mStats.offDays}` : ''}
                        </div>
                      )}
                    </div>

                    <div className={`grid grid-cols-7 mb-1 ${isCompact ? 'gap-0.5' : 'gap-1'}`}>
                      {WEEKDAY_LABELS.map((wd, idx) => (
                        <div
                          key={wd}
                          className={`text-center text-[10px] font-semibold ${
                            idx === 0 || idx === 6
                              ? isGray
                                ? 'text-slate-700'
                                : 'text-rose-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {wd}
                        </div>
                      ))}
                    </div>

                    <div className={isCompact ? 'space-y-0.5' : 'space-y-1'}>
                      {weeks.map((week, wIdx) => (
                        <div key={wIdx} className={`grid grid-cols-7 ${isCompact ? 'gap-0.5' : 'gap-1'}`}>
                          {week.map((dateStr, dIdx) => {
                            if (!dateStr) return <div key={dIdx} className={isCompact ? 'h-9' : 'h-9'} />;
                            const dayNum = Number(dateStr.slice(8, 10));
                            const cell = cellMap.get(dateStr);
                            if (!cell) {
                              return (
                                <div
                                  key={dateStr}
                                  className="h-9 flex items-center justify-center text-[10.5px] text-slate-300"
                                >
                                  {dayNum}
                                </div>
                              );
                            }

                            const { dayInfo, role, cumulativeCount, isTarget, isRangeEnd, isOriginalDueDate } = cell;
                            const cat = dayInfo.category;
                            const isEndpoint = Boolean(isTarget || (config.mode === 'interval' && isRangeEnd));

                            let boxCls = isGray
                              ? 'border border-slate-700 bg-slate-100 text-slate-950'
                              : 'border border-blue-600 bg-blue-50 text-slate-900';
                            let subLabel = '';
                            let subCls = isGray ? 'text-slate-700' : 'text-slate-700';
                            let countCls = isGray ? 'text-slate-950' : 'text-blue-800';

                            if (role === 'anchor_excluded') {
                              boxCls = 'border border-dashed border-slate-600 bg-white text-slate-700';
                              subLabel = '起算';
                              subCls = 'text-slate-600';
                            } else if (isEndpoint && role === 'counted') {
                              boxCls = isGray
                                ? 'border-2 border-slate-950 bg-slate-900 text-white'
                                : 'border border-blue-800 bg-blue-700 text-white';
                              subLabel = config.mode === 'offset' ? '到期' : '迄';
                              subCls = 'text-white font-semibold';
                              countCls = isGray ? 'text-white' : 'text-amber-200';
                            } else if (cat === 'typhoon_full' || cat === 'typhoon_half') {
                              boxCls = isGray
                                ? 'border border-slate-800 bg-slate-200 text-slate-950'
                                : 'border border-amber-600 bg-amber-50 text-amber-950';
                              subLabel = cat === 'typhoon_half' ? '半天' : '颱風';
                              subCls = isGray ? 'text-slate-800' : 'text-amber-800';
                            } else if (cat === 'makeup_workday') {
                              boxCls = isGray
                                ? 'border border-slate-700 bg-slate-100 text-slate-950'
                                : 'border border-teal-600 bg-teal-50 text-teal-950';
                              subLabel = '補班';
                              subCls = isGray ? 'text-slate-800' : 'text-teal-800';
                            } else if (cat === 'national_holiday' || cat === 'custom_holiday') {
                              boxCls = isGray
                                ? 'border border-slate-700 bg-slate-200 text-slate-950'
                                : 'border border-rose-500 bg-rose-100/80 text-rose-950';
                              subLabel =
                                cat === 'custom_holiday'
                                  ? getReadableLabel(dayInfo.reason) || '自訂休'
                                  : getReadableLabel(dayInfo.reason);
                              subCls = isGray ? 'text-slate-900' : 'text-rose-800';
                            } else if (cat === 'weekend') {
                              boxCls = isGray
                                ? 'border border-slate-300 bg-white text-slate-500'
                                : 'border border-rose-200 bg-rose-50/45 text-rose-700/80';
                              subLabel = '休';
                              subCls = isGray ? 'text-slate-500' : 'text-rose-500/80';
                            } else if (cat === 'custom_workday') {
                              subLabel = '自訂班';
                              subCls = isGray ? 'text-slate-800' : 'text-blue-800';
                            }

                            // Endpoint cell places "到期"/"迄" at top-right so it never wraps or collides with cumulativeCount!
                            if (isEndpoint && role === 'counted') {
                              return (
                                <div
                                  key={dateStr}
                                  className={`relative h-9 rounded px-0.5 py-0.5 flex flex-col justify-between ${boxCls}`}
                                >
                                  <div className="flex items-start justify-between leading-none">
                                    <span className="text-[10px] font-bold leading-none pl-0.5">{dayNum}</span>
                                    <span className={`text-[6.5px] leading-none whitespace-nowrap font-bold ${subCls}`}>
                                      {subLabel}
                                    </span>
                                  </div>
                                  <div className="flex items-end justify-end leading-none">
                                    {cumulativeCount !== undefined && (
                                      <span className={`text-[8.5px] font-bold leading-none pr-0.5 ${countCls}`}>
                                        {cumulativeCount}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={dateStr}
                                className={`relative h-9 rounded px-0.5 py-0.5 flex flex-col justify-between ${boxCls}`}
                              >
                                <div className="flex items-start justify-between leading-none">
                                  <span className={`${isCompact ? 'text-[10px]' : 'text-[10.5px]'} font-semibold leading-none pl-0.5`}>
                                    {dayNum}
                                  </span>
                                  {isOriginalDueDate && (
                                    <span className="px-0.5 rounded bg-amber-600 text-white text-[6.5px] font-bold leading-tight">
                                      原
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-end justify-between gap-0.5 leading-none">
                                  {subLabel ? (
                                    <span
                                      className={`${
                                        isCompact ? 'text-[6.5px] tracking-tighter' : 'text-[7.5px]'
                                      } leading-[1.05] break-all ${subCls}`}
                                    >
                                      {subLabel}
                                    </span>
                                  ) : (
                                    <span />
                                  )}
                                  {cumulativeCount !== undefined && (
                                    <span className={`text-[8px] font-bold leading-none shrink-0 ${countCls}`}>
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
          ))}
        </div>
      )}

      {/* Breakdown Table Chunks */}
      {tableChunks.map((chunk, idx) => (
        <div
          key={idx}
          data-pdf-block={`table-${idx}`}
          className="border border-slate-300 rounded-lg overflow-hidden break-inside-avoid"
        >
          {idx === 0 && (
            <div className="bg-slate-100 border-b border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-800">
              {options.includeFullDailyTable
                ? `完整逐日明細（共 ${tableRows.length} 日）`
                : `特殊日期異動明細（共 ${tableRows.length} 筆）`}
            </div>
          )}
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-50 text-slate-600">
                <th className="py-1.5 px-2.5 font-semibold">日期</th>
                <th className="py-1.5 px-1.5 font-semibold text-center">星期</th>
                <th className="py-1.5 px-2.5 font-semibold">事由／節日說明</th>
                <th className="py-1.5 px-2.5 font-semibold">計算判定</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {chunk.map((item) => (
                <tr key={item.date}>
                  <td className="py-1 px-2.5 font-mono whitespace-nowrap">
                    {formatDisplayDate(item.date, dateDisplayMode)}
                  </td>
                  <td className="py-1 px-1.5 text-center whitespace-nowrap">{item.weekdayLabel}</td>
                  <td className="py-1 px-2.5">
                    {item.reason}
                    {item.typhoonNote && item.typhoonNote !== item.reason ? `（${item.typhoonNote}）` : ''}
                  </td>
                  <td className="py-1 px-2.5 whitespace-nowrap font-medium">{item.judgmentText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {/* Footer & Disclaimer */}
      <div
        data-pdf-block="footer"
        className="border-t border-slate-300 pt-2.5 text-[10px] text-slate-600 space-y-1"
      >
        {result.unannouncedYears.length > 0 && (
          <div className="text-amber-800 font-semibold">
            ※ 註：{result.unannouncedYears.join('、')} 年度國定假日人事行政總處尚未公告，該區間僅以週六、日估算。
          </div>
        )}
        <div>資料來源：{manifest.sources.holidays}；{manifest.sources.typhoon}</div>
        <div>
          資料最後同步時間：{manifest.lastSyncedAt || '本機基準'}（涵蓋國定假日年度：{manifest.holidayYears.join('、')}）
        </div>
      </div>
    </div>
  );
};
