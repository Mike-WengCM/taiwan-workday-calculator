import type { DateDisplayMode } from '../types/calendar';

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function parseDate(dateStr: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function isValidDate(dateStr: string): boolean {
  return parseDate(dateStr) !== null;
}

export function formatDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toSerialDay(dateStr: string): number {
  const parsed = parseDate(dateStr);
  if (!parsed) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return Math.floor(Date.UTC(parsed.year, parsed.month - 1, parsed.day) / 86_400_000);
}

export function fromSerialDay(serial: number): string {
  const d = new Date(serial * 86_400_000);
  return formatDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(dateStr: string, delta: number): string {
  return fromSerialDay(toSerialDay(dateStr) + delta);
}

export function diffDays(startStr: string, endStr: string): number {
  return toSerialDay(endStr) - toSerialDay(startStr);
}

export function getWeekday(dateStr: string): number {
  const parsed = parseDate(dateStr);
  if (!parsed) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
}

export function getWeekdayLabel(dateStr: string): string {
  return WEEKDAY_LABELS[getWeekday(dateStr)];
}

export function toRocYear(year: number): number {
  return year - 1911;
}

export function formatRocDate(dateStr: string): string {
  const parsed = parseDate(dateStr);
  if (!parsed) return dateStr;
  const roc = toRocYear(parsed.year);
  const m = String(parsed.month).padStart(2, '0');
  const d = String(parsed.day).padStart(2, '0');
  return `${roc}/${m}/${d}`;
}

export function formatAdDate(dateStr: string): string {
  return dateStr.replace(/-/g, '/');
}

export function formatDisplayDate(dateStr: string, mode: DateDisplayMode): string {
  if (mode === 'roc') return formatRocDate(dateStr);
  if (mode === 'ad') return formatAdDate(dateStr);
  return `${formatRocDate(dateStr)} (${formatAdDate(dateStr)})`;
}

/**
 * 支援輸入格式：
 * - 西元：2026-12-16、2026/12/16、20261216
 * - 民國：115-12-16、115/12/16、1151216、99/01/05、0990105
 */
export function parseRocOrAdInput(raw: string): string | null {
  const cleaned = raw.trim().replace(/[年.]/g, '/').replace(/[月日]/g, '/').replace(/\/+$/, '');
  if (!cleaned) return null;

  // Compact digits: 7 digits (ROC YYYMMDD) or 8 digits (AD YYYYMMDD)
  if (/^\d{7}$/.test(cleaned)) {
    const rocY = Number(cleaned.slice(0, 3));
    const m = Number(cleaned.slice(3, 5));
    const d = Number(cleaned.slice(5, 7));
    const candidate = formatDate(rocY + 1911, m, d);
    return isValidDate(candidate) ? candidate : null;
  }
  if (/^\d{8}$/.test(cleaned)) {
    const y = Number(cleaned.slice(0, 4));
    const m = Number(cleaned.slice(4, 6));
    const d = Number(cleaned.slice(6, 8));
    const candidate = formatDate(y, m, d);
    return isValidDate(candidate) ? candidate : null;
  }

  const parts = cleaned.split(/[-/]/).filter(Boolean);
  if (parts.length !== 3 || !parts.every((p) => /^\d+$/.test(p))) {
    return null;
  }

  const yNum = Number(parts[0]);
  const mNum = Number(parts[1]);
  const dNum = Number(parts[2]);

  // 1..999 treated as ROC year; >= 1912 treated as AD year
  const fullYear = yNum < 1000 ? yNum + 1911 : yNum;
  if (fullYear < 1912 || fullYear > 2100) return null;

  const candidate = formatDate(fullYear, mNum, dNum);
  return isValidDate(candidate) ? candidate : null;
}

export function getMonthsInRange(
  startStr: string,
  endStr: string,
): Array<{ year: number; month: number }> {
  const s = parseDate(startStr);
  const e = parseDate(endStr);
  if (!s || !e) return [];

  const startIdx = s.year * 12 + (s.month - 1);
  const endIdx = e.year * 12 + (e.month - 1);
  const lo = Math.min(startIdx, endIdx);
  const hi = Math.max(startIdx, endIdx);

  const months: Array<{ year: number; month: number }> = [];
  for (let idx = lo; idx <= hi; idx++) {
    months.push({
      year: Math.floor(idx / 12),
      month: (idx % 12) + 1,
    });
  }
  return months;
}

export function getCalendarWeeks(year: number, month: number): Array<Array<string | null>> {
  const firstDayStr = formatDate(year, month, 1);
  const startOffset = getWeekday(firstDayStr); // 0 = Sun
  const totalDays = daysInMonth(year, month);

  const cells: Array<string | null> = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= totalDays; d++) {
    cells.push(formatDate(year, month, d));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const weeks: Array<Array<string | null>> = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

export function getTodayTaipei(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(now);
}
