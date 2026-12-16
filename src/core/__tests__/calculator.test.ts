import { describe, expect, it } from 'vitest';
import type { HolidayYearFile, QueryConfig, TyphoonYearFile } from '../../types/calendar';
import { calculate } from '../calculator';
import type { ResolverContext } from '../dayResolver';

function createFixtureContext(overrides: Partial<ResolverContext> = {}): ResolverContext {
  const holidays2024: HolidayYearFile = {
    year: 2024,
    updatedAt: '2024-01-01',
    days: {
      '2024-02-17': { isHoliday: false, type: 'makeup', name: '補行上班' },
      '2024-02-28': { isHoliday: true, type: 'national', name: '和平紀念日' },
    },
  };

  const holidays2025: HolidayYearFile = {
    year: 2025,
    updatedAt: '2025-01-01',
    days: {
      '2025-05-01': { isHoliday: false, type: 'makeup', name: '' }, // 公務機關2025年勞動節照常上班
    },
  };

  const holidays2026: HolidayYearFile = {
    year: 2026,
    updatedAt: '2026-06-01',
    days: {
      '2026-05-01': { isHoliday: true, type: 'national', name: '勞動節' },
      '2026-12-25': { isHoliday: true, type: 'national', name: '行憲紀念日' },
    },
  };

  const holidays2027: HolidayYearFile = {
    year: 2027,
    updatedAt: '2026-06-01',
    days: {
      '2027-01-01': { isHoliday: true, type: 'national', name: '開國紀念日' },
    },
  };

  const typhoons2026: TyphoonYearFile = {
    year: 2026,
    updatedAt: '2026-10-01',
    records: [
      {
        date: '2026-07-24', // Friday
        city: '臺北市',
        scopeType: 'all',
        scope: '',
        duration: 'full',
        raw: '臺北市今天停止上班、停止上課。',
      },
      {
        date: '2026-07-25', // Saturday (overlaps weekend - R10)
        city: '臺北市',
        scopeType: 'all',
        scope: '',
        duration: 'full',
        raw: '臺北市今天停止上班、停止上課。',
      },
      {
        date: '2026-08-05', // Wednesday (half day)
        city: '臺北市',
        scopeType: 'all',
        scope: '',
        duration: 'half',
        raw: '臺北市今天下午14:00起停止上班、停止上課。',
      },
      {
        date: '2026-06-25', // Thursday (partial district only)
        city: '高雄市',
        scopeType: 'partial',
        scope: '旗山區',
        duration: 'half',
        raw: '旗山區:今天中午12:00起停止上班、停止上課。',
      },
    ],
  };

  return {
    city: '臺北市',
    halfDayRule: 'half',
    holidaysByYear: {
      2024: holidays2024,
      2025: holidays2025,
      2026: holidays2026,
      2027: holidays2027,
    },
    typhoonsByYear: {
      2026: typhoons2026,
    },
    announcedHolidayYears: new Set([2024, 2025, 2026, 2027]),
    customOverrides: [],
    ...overrides,
  };
}

function baseConfig(partial: Partial<QueryConfig>): QueryConfig {
  return {
    mode: 'interval',
    basis: 'workday',
    startAnchor: 'exclusive',
    startDate: '2026-12-16',
    endDate: '2027-01-08',
    offsetDays: 15,
    offsetDirection: 'forward',
    deferIfHoliday: false,
    city: '臺北市',
    halfDayRule: 'half',
    ...partial,
  };
}

describe('calculator edge-case rules R01-R12', () => {
  it('R01: interval calendar days inclusive vs exclusive and same-day behavior', () => {
    const ctx = createFixtureContext();

    const sameInclusive = calculate(
      baseConfig({ basis: 'calendar', startAnchor: 'inclusive', startDate: '2026-12-16', endDate: '2026-12-16' }),
      ctx,
    );
    expect(sameInclusive.valid).toBe(true);
    expect(sameInclusive.totalCount).toBe(1);

    const sameExclusive = calculate(
      baseConfig({ basis: 'calendar', startAnchor: 'exclusive', startDate: '2026-12-16', endDate: '2026-12-16' }),
      ctx,
    );
    expect(sameExclusive.valid).toBe(true);
    expect(sameExclusive.totalCount).toBe(0);
    expect(sameExclusive.daysInRange[0].role).toBe('anchor_excluded');
  });

  it('R02: rejects inverted start/end interval dates', () => {
    const ctx = createFixtureContext();
    const res = calculate(
      baseConfig({ startDate: '2026-12-20', endDate: '2026-12-16' }),
      ctx,
    );
    expect(res.valid).toBe(false);
    expect(res.error).toContain('不可早於');
  });

  it('R03 & R06: matches reference screenshot 2026-12-16 exclusive + 15 workdays => 2027-01-08', () => {
    const ctx = createFixtureContext();

    // Interval mode
    const intervalRes = calculate(
      baseConfig({ mode: 'interval', basis: 'workday', startAnchor: 'exclusive', startDate: '2026-12-16', endDate: '2027-01-08' }),
      ctx,
    );
    expect(intervalRes.totalCount).toBe(15);
    expect(intervalRes.stats.nationalHolidays).toBe(2); // 12/25 & 1/1
    expect(intervalRes.stats.weekends).toBe(6); // 12/19,20,26,27 + 1/2,3
    expect(intervalRes.daysInRange[0].role).toBe('anchor_excluded');

    // Offset mode forward
    const offsetRes = calculate(
      baseConfig({ mode: 'offset', basis: 'workday', startAnchor: 'exclusive', startDate: '2026-12-16', offsetDays: 15 }),
      ctx,
    );
    expect(offsetRes.targetDate).toBe('2027-01-08');
    expect(offsetRes.totalCount).toBe(15);

    // Inclusive starting on a holiday (2026-12-25) skips to next workday as day 1
    const holidayStartRes = calculate(
      baseConfig({ mode: 'offset', basis: 'workday', startAnchor: 'inclusive', startDate: '2026-12-25', offsetDays: 1 }),
      ctx,
    );
    expect(holidayStartRes.targetDate).toBe('2026-12-28');
  });

  it('R04 & R05: offset calendar days and deferIfHoliday forward/backward', () => {
    const ctx = createFixtureContext();

    // 2026-12-16 exclusive + 10 calendar days => 2026-12-26 (Saturday) => defers to 2026-12-28 (Monday)
    const deferred = calculate(
      baseConfig({
        mode: 'offset',
        basis: 'calendar',
        startAnchor: 'exclusive',
        startDate: '2026-12-16',
        offsetDays: 10,
        deferIfHoliday: true,
      }),
      ctx,
    );
    expect(deferred.originalTargetDate).toBe('2026-12-26');
    expect(deferred.targetDate).toBe('2026-12-28');
    expect(deferred.deferReason).toBe('星期六');

    // Backward defer: 2026-12-28 exclusive - 2 calendar days => 2026-12-26 (Sat) => moves to 2026-12-24 (since 12/25 is holiday!)
    const backwardDeferred = calculate(
      baseConfig({
        mode: 'offset',
        basis: 'calendar',
        startAnchor: 'exclusive',
        startDate: '2026-12-28',
        offsetDays: 2,
        offsetDirection: 'backward',
        deferIfHoliday: true,
      }),
      ctx,
    );
    expect(backwardDeferred.originalTargetDate).toBe('2026-12-26');
    expect(backwardDeferred.targetDate).toBe('2026-12-24');
  });

  it('R07: backward workday offset', () => {
    const ctx = createFixtureContext();
    const res = calculate(
      baseConfig({
        mode: 'offset',
        basis: 'workday',
        startAnchor: 'exclusive',
        startDate: '2027-01-08',
        offsetDays: 15,
        offsetDirection: 'backward',
      }),
      ctx,
    );
    expect(res.targetDate).toBe('2026-12-16');
  });

  it('R08: half-day typhoon rules (0.5 / off / work) in interval & offset', () => {
    // Week 2026-08-03 (Mon) to 2026-08-07 (Fri): Wed 08-05 is half-day typhoon in Taipei
    const ctxHalf = createFixtureContext({ halfDayRule: 'half' });
    const intervalHalf = calculate(
      baseConfig({
        mode: 'interval',
        startAnchor: 'inclusive',
        startDate: '2026-08-03',
        endDate: '2026-08-07',
        halfDayRule: 'half',
      }),
      ctxHalf,
    );
    expect(intervalHalf.totalCount).toBe(4.5);

    // Offset 5 workdays from Mon 08-03 inclusive: Fri hits 4.5, so finishes next Mon 08-10 at 5.5
    const offsetHalf = calculate(
      baseConfig({
        mode: 'offset',
        startAnchor: 'inclusive',
        startDate: '2026-08-03',
        offsetDays: 5,
        halfDayRule: 'half',
      }),
      ctxHalf,
    );
    expect(offsetHalf.targetDate).toBe('2026-08-10');
    expect(offsetHalf.totalCount).toBe(5.5);
    expect(offsetHalf.halfDayOverflowNote).toBeDefined();

    // Same range with halfDayRule = 'off' => 4 workdays
    const ctxOff = createFixtureContext({ halfDayRule: 'off' });
    const intervalOff = calculate(
      baseConfig({
        mode: 'interval',
        startAnchor: 'inclusive',
        startDate: '2026-08-03',
        endDate: '2026-08-07',
        halfDayRule: 'off',
      }),
      ctxOff,
    );
    expect(intervalOff.totalCount).toBe(4);

    // Same range with halfDayRule = 'work' => 5 workdays
    const ctxWork = createFixtureContext({ halfDayRule: 'work' });
    const intervalWork = calculate(
      baseConfig({
        mode: 'interval',
        startAnchor: 'inclusive',
        startDate: '2026-08-03',
        endDate: '2026-08-07',
        halfDayRule: 'work',
      }),
      ctxWork,
    );
    expect(intervalWork.totalCount).toBe(5);
  });

  it('R09: counts makeup workday on Saturday as workday', () => {
    const ctx = createFixtureContext();
    // 2024-02-17 is Saturday makeup workday
    const res = calculate(
      baseConfig({
        mode: 'interval',
        startAnchor: 'inclusive',
        startDate: '2024-02-17',
        endDate: '2024-02-18',
      }),
      ctx,
    );
    expect(res.totalCount).toBe(1);
    expect(res.stats.makeupWorkdays).toBe(1);
  });

  it('R10: typhoon overlapping weekend does not double-deduct or inflate typhoonFullDays', () => {
    const ctx = createFixtureContext();
    // 2026-07-24 (Fri full typhoon), 2026-07-25 (Sat weekend + typhoon notice), 2026-07-26 (Sun)
    const res = calculate(
      baseConfig({
        mode: 'interval',
        startAnchor: 'inclusive',
        startDate: '2026-07-24',
        endDate: '2026-07-26',
      }),
      ctx,
    );
    expect(res.totalCount).toBe(0);
    expect(res.stats.typhoonFullDays).toBe(1);
    expect(res.stats.weekends).toBe(2);
    expect(res.daysInRange[1].dayInfo.typhoonNote).toContain('同日有停班公告');
  });

  it('R11: handles leap day 2024-02-29 accurately across months', () => {
    const ctx = createFixtureContext();
    const res = calculate(
      baseConfig({
        mode: 'offset',
        basis: 'calendar',
        startAnchor: 'exclusive',
        startDate: '2024-02-28',
        offsetDays: 2,
      }),
      ctx,
    );
    expect(res.targetDate).toBe('2024-03-01');
  });

  it('R12: Labor Day 5/1 is holiday from 2026 onward, workday in 2025, and flags unannounced years', () => {
    const ctx = createFixtureContext();

    const labor2025 = calculate(
      baseConfig({ startAnchor: 'inclusive', startDate: '2025-05-01', endDate: '2025-05-01' }),
      ctx,
    );
    expect(labor2025.totalCount).toBe(1);

    const labor2026 = calculate(
      baseConfig({ startAnchor: 'inclusive', startDate: '2026-05-01', endDate: '2026-05-01' }),
      ctx,
    );
    expect(labor2026.totalCount).toBe(0);
    expect(labor2026.stats.nationalHolidays).toBe(1);

    const unannounced = calculate(
      baseConfig({ startAnchor: 'inclusive', startDate: '2029-01-01', endDate: '2029-01-03' }),
      ctx,
    );
    expect(unannounced.unannouncedYears).toEqual([2029]);
  });

  it('Custom override takes highest precedence and partial typhoon triggers alert unless applied', () => {
    const ctxPartial = createFixtureContext({ city: '高雄市' });
    const withoutApply = calculate(
      baseConfig({
        city: '高雄市',
        startAnchor: 'inclusive',
        startDate: '2026-06-25',
        endDate: '2026-06-25',
      }),
      ctxPartial,
    );
    expect(withoutApply.totalCount).toBe(1);
    expect(withoutApply.partialTyphoonInRange).toHaveLength(1);

    const withOverride = createFixtureContext({
      city: '高雄市',
      customOverrides: [{ date: '2026-06-25', kind: 'holiday', note: '旗山區專案視同放假' }],
    });
    const overridden = calculate(
      baseConfig({
        city: '高雄市',
        startAnchor: 'inclusive',
        startDate: '2026-06-25',
        endDate: '2026-06-25',
      }),
      withOverride,
    );
    expect(overridden.totalCount).toBe(0);
    expect(overridden.stats.customAdjustments).toBe(1);
  });
});
