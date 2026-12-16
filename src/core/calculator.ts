import type {
  BreakdownItem,
  CalculationResult,
  CalendarCellMeta,
  QueryConfig,
  ResolvedDayInfo,
  TyphoonRecord,
} from '../types/calendar';
import { addDays, diffDays, isValidDate, parseDate } from './dateUtils';
import { makePartialTyphoonKey, resolveDay, type ResolverContext } from './dayResolver';

const MAX_OFFSET_DAYS = 3660;
const MAX_LOOP_ITERATIONS = 6000;

function formatJudgment(
  info: ResolvedDayInfo,
  basis: QueryConfig['basis'],
  role: CalendarCellMeta['role'],
): string {
  if (role === 'anchor_excluded') {
    return '起算基準日（不計入）';
  }
  if (basis === 'calendar') {
    if (info.category === 'national_holiday' || info.category === 'weekend') {
      return '計入 1 日曆日（適逢假日）';
    }
    return '計入 1 日曆日';
  }
  if (info.weight === 1) return '計入 1 工作日';
  if (info.weight === 0.5) return '計入 0.5 工作日';
  return '排除（不計入）';
}

function isSpecialDay(info: ResolvedDayInfo, role: CalendarCellMeta['role'], isDeferredOrigin?: boolean): boolean {
  if (isDeferredOrigin || role === 'anchor_excluded') return true;
  if (info.category !== 'workday' && info.category !== 'weekend') return true;
  if (info.typhoonNote) return true;
  if (info.hasCustomOverride) return true;
  return false;
}

function emptyStats() {
  return {
    workdays: 0,
    weekends: 0,
    nationalHolidays: 0,
    makeupWorkdays: 0,
    typhoonFullDays: 0,
    typhoonHalfDays: 0,
    customAdjustments: 0,
  };
}

function accumulateStats(stats: ReturnType<typeof emptyStats>, info: ResolvedDayInfo) {
  if (info.hasCustomOverride) stats.customAdjustments += 1;
  switch (info.category) {
    case 'workday':
      stats.workdays += 1;
      break;
    case 'weekend':
      stats.weekends += 1;
      break;
    case 'national_holiday':
      stats.nationalHolidays += 1;
      break;
    case 'makeup_workday':
      stats.makeupWorkdays += 1;
      break;
    case 'typhoon_full':
      stats.typhoonFullDays += 1;
      break;
    case 'typhoon_half':
      stats.typhoonHalfDays += 1;
      break;
    case 'custom_holiday':
    case 'custom_workday':
      if (info.weight > 0) stats.workdays += 1;
      break;
  }
}

function finalizeResult(
  config: QueryConfig,
  cells: CalendarCellMeta[],
  totalCount: number,
  extra: Partial<CalculationResult> = {},
): CalculationResult {
  const sorted = [...cells].sort((a, b) => a.date.localeCompare(b.date));
  const stats = emptyStats();
  const unannouncedYearSet = new Set<number>();
  const partialMap = new Map<string, TyphoonRecord>();
  const specialBreakdown: BreakdownItem[] = [];
  const allBreakdown: BreakdownItem[] = [];

  for (const cell of sorted) {
    const { dayInfo, role, isOriginalDueDate } = cell;
    const parsed = parseDate(cell.date);
    if (dayInfo.isUnannouncedYear && parsed) {
      unannouncedYearSet.add(parsed.year);
    }
    for (const alert of dayInfo.partialTyphoonAlerts) {
      partialMap.set(makePartialTyphoonKey(alert), alert);
    }
    if (role !== 'anchor_excluded') {
      accumulateStats(stats, dayInfo);
    }

    const judgmentText =
      isOriginalDueDate && extra.originalTargetDate && extra.targetDate && extra.originalTargetDate !== extra.targetDate
        ? `原訂到期日（因${dayInfo.reason}調整）`
        : formatJudgment(dayInfo, config.basis, role);

    const item: BreakdownItem = {
      date: cell.date,
      weekdayLabel: dayInfo.weekdayLabel,
      category: dayInfo.category,
      reason: dayInfo.reason,
      weight: role === 'anchor_excluded' ? 0 : config.basis === 'calendar' ? 1 : dayInfo.weight,
      judgmentText,
      typhoonNote: dayInfo.typhoonNote,
      hasCustomOverride: dayInfo.hasCustomOverride,
    };

    allBreakdown.push(item);
    if (isSpecialDay(dayInfo, role, isOriginalDueDate)) {
      specialBreakdown.push(item);
    }
  }

  const effectiveStartDate = sorted[0]?.date ?? config.startDate;
  const effectiveEndDate = sorted[sorted.length - 1]?.date ?? config.endDate;
  const countedCalendarDays = sorted.filter((c) => c.role !== 'anchor_excluded').length;

  return {
    valid: true,
    config,
    effectiveStartDate,
    effectiveEndDate,
    totalCount,
    calendarTotalDays: countedCalendarDays,
    stats,
    unannouncedYears: [...unannouncedYearSet].sort((a, b) => a - b),
    partialTyphoonInRange: [...partialMap.values()],
    daysInRange: sorted,
    specialBreakdown,
    allBreakdown,
    ...extra,
  };
}

function invalidResult(config: QueryConfig, error: string): CalculationResult {
  return {
    valid: false,
    error,
    config,
    effectiveStartDate: config.startDate,
    effectiveEndDate: config.endDate,
    totalCount: 0,
    calendarTotalDays: 0,
    stats: emptyStats(),
    unannouncedYears: [],
    partialTyphoonInRange: [],
    daysInRange: [],
    specialBreakdown: [],
    allBreakdown: [],
  };
}

export function calculate(config: QueryConfig, ctx: ResolverContext): CalculationResult {
  if (!isValidDate(config.startDate)) {
    return invalidResult(config, '請輸入有效的起始日期');
  }

  if (config.mode === 'interval') {
    if (!isValidDate(config.endDate)) {
      return invalidResult(config, '請輸入有效的結束日期');
    }
    const span = diffDays(config.startDate, config.endDate);
    if (span < 0) {
      return invalidResult(config, '結束日期不可早於起始日期');
    }
    if (span > MAX_LOOP_ITERATIONS) {
      return invalidResult(config, `單次查詢區間請勿超過 ${MAX_LOOP_ITERATIONS} 天`);
    }

    const cells: CalendarCellMeta[] = [];
    let cumulative = 0;

    if (config.startAnchor === 'exclusive') {
      const anchorInfo = resolveDay(config.startDate, ctx);
      cells.push({
        date: config.startDate,
        dayInfo: anchorInfo,
        role: 'anchor_excluded',
        isRangeStart: true,
        isRangeEnd: span === 0,
      });
    }

    const startOffset = config.startAnchor === 'exclusive' ? 1 : 0;
    for (let i = startOffset; i <= span; i++) {
      const d = addDays(config.startDate, i);
      const info = resolveDay(d, ctx);
      const isStart = i === 0;
      const isEnd = i === span;

      if (config.basis === 'calendar') {
        cumulative += 1;
        cells.push({
          date: d,
          dayInfo: info,
          role: 'counted',
          cumulativeCount: cumulative,
          isRangeStart: isStart,
          isRangeEnd: isEnd,
        });
      } else {
        if (info.weight > 0) {
          cumulative += info.weight;
          cells.push({
            date: d,
            dayInfo: info,
            role: 'counted',
            cumulativeCount: cumulative,
            isRangeStart: isStart,
            isRangeEnd: isEnd,
          });
        } else {
          cells.push({
            date: d,
            dayInfo: info,
            role: 'holiday_in_range',
            isRangeStart: isStart,
            isRangeEnd: isEnd,
          });
        }
      }
    }

    return finalizeResult(config, cells, cumulative);
  }

  // Offset mode (推算日期)
  const n = config.offsetDays;
  if (!Number.isFinite(n) || n < 0 || n > MAX_OFFSET_DAYS) {
    return invalidResult(config, `推算天數需介於 0 至 ${MAX_OFFSET_DAYS} 之間`);
  }

  const step = config.offsetDirection === 'forward' ? 1 : -1;

  if (n === 0) {
    const info = resolveDay(config.startDate, ctx);
    const cell: CalendarCellMeta = {
      date: config.startDate,
      dayInfo: info,
      role: info.isWorkday || config.basis === 'calendar' ? 'counted' : 'holiday_in_range',
      isRangeStart: true,
      isRangeEnd: true,
      isTarget: true,
    };
    return finalizeResult(config, [cell], 0, {
      targetDate: config.startDate,
    });
  }

  // Calendar basis in offset mode
  if (config.basis === 'calendar') {
    const rawSpan = config.startAnchor === 'inclusive' ? Math.max(0, Math.ceil(n) - 1) : Math.ceil(n);
    const rawTarget = addDays(config.startDate, step * rawSpan);
    const rawTargetInfo = resolveDay(rawTarget, ctx);

    let finalTarget = rawTarget;
    let deferReason: string | undefined;

    if (config.deferIfHoliday && !rawTargetInfo.isWorkday) {
      let guard = 0;
      let cursor = rawTarget;
      while (guard < 60) {
        cursor = addDays(cursor, step);
        const info = resolveDay(cursor, ctx);
        if (info.isWorkday) {
          finalTarget = cursor;
          deferReason = rawTargetInfo.reason;
          break;
        }
        guard++;
      }
    }

    const totalSpanAbs = Math.abs(diffDays(config.startDate, finalTarget));
    const cells: CalendarCellMeta[] = [];

    if (config.startAnchor === 'exclusive') {
      cells.push({
        date: config.startDate,
        dayInfo: resolveDay(config.startDate, ctx),
        role: 'anchor_excluded',
        isRangeStart: step === 1,
        isRangeEnd: step === -1,
      });
    }

    const firstCountedStep = config.startAnchor === 'exclusive' ? 1 : 0;
    let countedNum = 0;
    for (let i = firstCountedStep; i <= totalSpanAbs; i++) {
      const d = addDays(config.startDate, step * i);
      const info = resolveDay(d, ctx);
      const isTarget = d === finalTarget;
      const isOriginalDueDate = deferReason !== undefined && d === rawTarget;
      const isPostDeferExtension = i > rawSpan;

      if (!isPostDeferExtension) {
        countedNum += 1;
        cells.push({
          date: d,
          dayInfo: info,
          role: 'counted',
          cumulativeCount: countedNum,
          isTarget,
          isOriginalDueDate,
          isRangeStart: i === 0,
          isRangeEnd: isTarget,
        });
      } else {
        cells.push({
          date: d,
          dayInfo: info,
          role: isTarget ? 'counted' : 'holiday_in_range',
          cumulativeCount: isTarget ? countedNum : undefined,
          isTarget,
          isOriginalDueDate,
          isRangeEnd: isTarget,
        });
      }
    }

    return finalizeResult(config, cells, countedNum, {
      targetDate: finalTarget,
      originalTargetDate: deferReason ? rawTarget : undefined,
      deferReason,
    });
  }

  // Workday basis in offset mode
  const cells: CalendarCellMeta[] = [];
  if (config.startAnchor === 'exclusive') {
    cells.push({
      date: config.startDate,
      dayInfo: resolveDay(config.startDate, ctx),
      role: 'anchor_excluded',
      isRangeStart: step === 1,
      isRangeEnd: step === -1,
    });
  }

  let cursor = config.startAnchor === 'exclusive' ? addDays(config.startDate, step) : config.startDate;
  let cumulative = 0;
  let targetDate = config.startDate;
  let guard = 0;

  while (guard < MAX_LOOP_ITERATIONS) {
    const info = resolveDay(cursor, ctx);
    const isStart = cursor === config.startDate;

    if (info.weight > 0) {
      cumulative += info.weight;
      const reached = cumulative >= n;
      cells.push({
        date: cursor,
        dayInfo: info,
        role: 'counted',
        cumulativeCount: cumulative,
        isRangeStart: isStart,
        isTarget: reached,
        isRangeEnd: reached,
      });
      if (reached) {
        targetDate = cursor;
        break;
      }
    } else {
      cells.push({
        date: cursor,
        dayInfo: info,
        role: 'holiday_in_range',
        isRangeStart: isStart,
      });
    }

    cursor = addDays(cursor, step);
    guard++;
  }

  let halfDayOverflowNote: string | undefined;
  if (cumulative > n) {
    halfDayOverflowNote = `因途中包含半天停班（計 0.5 日），第 ${Math.ceil(n)} 個工作天尚未滿 ${n} 日，已計入次一工作日完成（實際累計 ${cumulative} 日）。`;
  }

  return finalizeResult(config, cells, cumulative, {
    targetDate,
    halfDayOverflowNote,
  });
}
