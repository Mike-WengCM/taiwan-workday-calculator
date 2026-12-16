import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffDays,
  formatDisplayDate,
  formatRocDate,
  getCalendarWeeks,
  getMonthsInRange,
  getWeekday,
  isLeapYear,
  parseDate,
  parseRocOrAdInput,
} from '../dateUtils';

describe('dateUtils', () => {
  it('validates leap years and calendar dates strictly', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);

    expect(parseDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
    expect(parseDate('2026-02-29')).toBeNull();
    expect(parseDate('2026-13-01')).toBeNull();
  });

  it('performs timezone-safe date arithmetic across years and leap days', () => {
    expect(addDays('2024-02-28', 2)).toBe('2024-03-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(diffDays('2026-12-16', '2027-01-08')).toBe(23);
    expect(getWeekday('2026-12-16')).toBe(3); // Wednesday
  });

  it('converts and parses ROC and AD dates cleanly', () => {
    expect(formatRocDate('2026-12-16')).toBe('115/12/16');
    expect(formatDisplayDate('2026-12-16', 'both')).toBe('115/12/16 (2026/12/16)');

    expect(parseRocOrAdInput('115/12/16')).toBe('2026-12-16');
    expect(parseRocOrAdInput('115-12-16')).toBe('2026-12-16');
    expect(parseRocOrAdInput('1151216')).toBe('2026-12-16');
    expect(parseRocOrAdInput('2026/12/16')).toBe('2026-12-16');
    expect(parseRocOrAdInput('20261216')).toBe('2026-12-16');
    expect(parseRocOrAdInput('115年12月16日')).toBe('2026-12-16');
    expect(parseRocOrAdInput('115/02/29')).toBeNull();
  });

  it('generates month ranges and Sunday-first calendar grids', () => {
    expect(getMonthsInRange('2026-12-16', '2027-01-08')).toEqual([
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);

    const decWeeks = getCalendarWeeks(2026, 12);
    // Dec 1, 2026 is Tuesday (index 2)
    expect(decWeeks[0][0]).toBeNull();
    expect(decWeeks[0][1]).toBeNull();
    expect(decWeeks[0][2]).toBe('2026-12-01');
  });
});
