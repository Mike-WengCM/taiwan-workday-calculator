export type QueryMode = 'interval' | 'offset';
export type DayBasis = 'workday' | 'calendar';
export type StartAnchor = 'inclusive' | 'exclusive'; // 當日起算 | 次日起算
export type OffsetDirection = 'forward' | 'backward';
export type HalfDayRule = 'half' | 'off' | 'work'; // 計0.5日 | 視同放假(0) | 視同上班(1)
export type DateDisplayMode = 'roc' | 'ad' | 'both';

export interface OfficialDayEntry {
  isHoliday: boolean;
  type: 'national' | 'makeup' | 'weekend';
  name: string;
}

export interface HolidayYearFile {
  year: number;
  updatedAt: string;
  source?: string;
  days: Record<string, OfficialDayEntry>;
}

export interface TyphoonRecord {
  date: string; // YYYY-MM-DD
  city: string;
  scopeType: 'all' | 'partial';
  scope: string;
  duration: 'full' | 'half';
  raw: string;
  sourceUrl?: string;
}

export interface TyphoonYearFile {
  year: number;
  updatedAt: string;
  records: TyphoonRecord[];
}

export interface DataManifest {
  schemaVersion: number;
  lastSyncedAt: string;
  lastDataChangedAt?: string;
  holidayYears: number[];
  typhoonYears: number[];
  sources: {
    holidays: string;
    typhoon: string;
  };
}

export type OverrideKind = 'holiday' | 'workday' | 'half_typhoon';

export interface CustomOverride {
  date: string; // YYYY-MM-DD
  kind: OverrideKind;
  note: string;
}

export type ResolvedDayCategory =
  | 'workday'
  | 'weekend'
  | 'national_holiday'
  | 'makeup_workday'
  | 'typhoon_full'
  | 'typhoon_half'
  | 'custom_holiday'
  | 'custom_workday';

export interface ResolvedDayInfo {
  date: string; // YYYY-MM-DD
  weekday: number; // 0 (Sun) .. 6 (Sat)
  weekdayLabel: string; // 日..六
  isWorkday: boolean; // false only if completely non-working (weight === 0)
  weight: number; // 0 | 0.5 | 1
  category: ResolvedDayCategory;
  reason: string;
  isUnannouncedYear: boolean;
  hasCustomOverride: boolean;
  typhoonNote?: string;
  partialTyphoonAlerts: TyphoonRecord[];
}

export interface CalendarCellMeta {
  date: string;
  dayInfo: ResolvedDayInfo;
  role: 'outside' | 'anchor_excluded' | 'counted' | 'holiday_in_range' | 'deferred_origin';
  cumulativeCount?: number; // 1, 2, ... or 4.5
  isRangeStart?: boolean;
  isRangeEnd?: boolean;
  isTarget?: boolean;
  isOriginalDueDate?: boolean;
}

export interface BreakdownItem {
  date: string;
  weekdayLabel: string;
  category: ResolvedDayCategory;
  reason: string;
  weight: number;
  judgmentText: string;
  typhoonNote?: string;
  hasCustomOverride: boolean;
}

export interface QueryConfig {
  mode: QueryMode;
  basis: DayBasis;
  startAnchor: StartAnchor;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (used in interval)
  offsetDays: number; // used in offset
  offsetDirection: OffsetDirection;
  deferIfHoliday: boolean; // 日曆日推算末日遇假日順延/提前
  city: string;
  halfDayRule: HalfDayRule;
}

export interface CalculationResult {
  valid: boolean;
  error?: string;
  config: QueryConfig;
  effectiveStartDate: string;
  effectiveEndDate: string;
  totalCount: number; // Total days or counted workdays
  calendarTotalDays: number; // Span days included
  targetDate?: string;
  originalTargetDate?: string; // When deferred
  deferReason?: string;
  halfDayOverflowNote?: string;
  stats: {
    workdays: number;
    weekends: number;
    nationalHolidays: number;
    makeupWorkdays: number;
    typhoonFullDays: number;
    typhoonHalfDays: number;
    customAdjustments: number;
  };
  unannouncedYears: number[];
  partialTyphoonInRange: TyphoonRecord[];
  daysInRange: CalendarCellMeta[];
  specialBreakdown: BreakdownItem[];
  allBreakdown: BreakdownItem[];
}

export const TAIWAN_CITIES = [
  '臺北市',
  '新北市',
  '桃園市',
  '臺中市',
  '臺南市',
  '高雄市',
  '基隆市',
  '新竹市',
  '嘉義市',
  '新竹縣',
  '苗栗縣',
  '彰化縣',
  '南投縣',
  '雲林縣',
  '嘉義縣',
  '屏東縣',
  '宜蘭縣',
  '花蓮縣',
  '臺東縣',
  '澎湖縣',
  '金門縣',
  '連江縣',
] as const;
