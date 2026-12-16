import type {
  CustomOverride,
  HalfDayRule,
  HolidayYearFile,
  ResolvedDayCategory,
  ResolvedDayInfo,
  TyphoonRecord,
  TyphoonYearFile,
} from '../types/calendar';
import { getWeekday, getWeekdayLabel, parseDate } from './dateUtils';

export interface ResolverContext {
  city: string;
  halfDayRule: HalfDayRule;
  holidaysByYear: Record<number, HolidayYearFile>;
  typhoonsByYear: Record<number, TyphoonYearFile>;
  announcedHolidayYears: Set<number>;
  customOverrides: CustomOverride[];
  appliedPartialKeys?: Set<string>;
}

export function makePartialTyphoonKey(record: TyphoonRecord): string {
  return `${record.date}__${record.city}__${record.scope}`;
}

function resolveHalfDayWeight(rule: HalfDayRule): number {
  switch (rule) {
    case 'half':
      return 0.5;
    case 'off':
      return 0;
    case 'work':
      return 1;
  }
}

export function resolveDay(dateStr: string, ctx: ResolverContext): ResolvedDayInfo {
  const parsed = parseDate(dateStr);
  if (!parsed) {
    throw new Error(`Invalid date in resolveDay: ${dateStr}`);
  }

  const weekday = getWeekday(dateStr);
  const weekdayLabel = getWeekdayLabel(dateStr);
  const isUnannouncedYear = !ctx.announcedHolidayYears.has(parsed.year);

  // Layer 3 & 4: Official calendar or unannounced weekend fallback
  const officialEntry = ctx.holidaysByYear[parsed.year]?.days[dateStr];
  let category: ResolvedDayCategory;
  let weight: number;
  let reason: string;

  if (officialEntry) {
    if (officialEntry.type === 'makeup' || !officialEntry.isHoliday) {
      category = 'makeup_workday';
      weight = 1;
      reason = officialEntry.name || '補行上班';
    } else if (officialEntry.type === 'weekend' && !officialEntry.name) {
      category = 'weekend';
      weight = 0;
      reason = weekday === 0 ? '星期日' : '星期六';
    } else {
      category = officialEntry.type === 'weekend' ? 'weekend' : 'national_holiday';
      weight = 0;
      reason = officialEntry.name || (weekday === 0 || weekday === 6 ? '例假日' : '國定假日');
    }
  } else if (weekday === 0 || weekday === 6) {
    category = 'weekend';
    weight = 0;
    reason = weekday === 0 ? '星期日' : '星期六';
  } else {
    category = 'workday';
    weight = 1;
    reason = '一般工作日';
  }

  // Layer 2: Typhoon / Natural disaster suspension for selected city
  const yearTyphoons = ctx.typhoonsByYear[parsed.year]?.records ?? [];
  const cityRecords = yearTyphoons.filter((r) => r.date === dateStr && r.city === ctx.city);

  const partialTyphoonAlerts = cityRecords.filter((r) => r.scopeType === 'partial');
  const activeTyphoonRecords = cityRecords.filter(
    (r) =>
      r.scopeType === 'all' ||
      (r.scopeType === 'partial' && ctx.appliedPartialKeys?.has(makePartialTyphoonKey(r))),
  );

  let typhoonNote: string | undefined;
  if (activeTyphoonRecords.length > 0) {
    const hasFull = activeTyphoonRecords.some((r) => r.duration === 'full');
    const primary = activeTyphoonRecords.find((r) => r.duration === 'full') ?? activeTyphoonRecords[0];
    const scopePrefix = primary.scope ? `[${primary.scope}] ` : '';

    if (weight === 0) {
      // R10: Already non-working (weekend or national holiday) — do not double count
      typhoonNote = `同日有停班公告：${scopePrefix}${primary.raw}`;
    } else if (hasFull) {
      category = 'typhoon_full';
      weight = 0;
      reason = primary.scope ? `天然災害停班（${primary.scope}）` : '天然災害停班';
      typhoonNote = primary.raw;
    } else {
      category = 'typhoon_half';
      weight = resolveHalfDayWeight(ctx.halfDayRule);
      reason = primary.scope ? `天然災害半天停班（${primary.scope}）` : '天然災害半天停班';
      typhoonNote = primary.raw;
    }
  }

  // Layer 1: User custom override (highest priority)
  const override = ctx.customOverrides.find((o) => o.date === dateStr);
  let hasCustomOverride = false;
  if (override) {
    hasCustomOverride = true;
    if (override.kind === 'holiday') {
      category = 'custom_holiday';
      weight = 0;
      reason = override.note.trim() || '自訂放假';
    } else if (override.kind === 'workday') {
      category = 'custom_workday';
      weight = 1;
      reason = override.note.trim() || '自訂上班／補班';
    } else {
      category = 'typhoon_half';
      weight = resolveHalfDayWeight(ctx.halfDayRule);
      reason = override.note.trim() || '自訂半天停班';
    }
  }

  return {
    date: dateStr,
    weekday,
    weekdayLabel,
    isWorkday: weight > 0,
    weight,
    category,
    reason,
    isUnannouncedYear,
    hasCustomOverride,
    typhoonNote,
    partialTyphoonAlerts,
  };
}
