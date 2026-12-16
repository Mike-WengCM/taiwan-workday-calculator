import type { HolidayYearFile, OfficialDayEntry } from '../src/types/calendar';

interface TaiwanCalendarRawItem {
  date: string; // YYYYMMDD
  week: string;
  isHoliday: boolean;
  description: string;
}

const TAIWAN_CALENDAR_CDN = 'https://cdn.jsdelivr.net/gh/ruyut/TaiwanCalendar/data';

function toIsoDate(yyyymmdd: string): string {
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

function getWeekdayUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function normalizeHolidayYear(year: number, rawItems: TaiwanCalendarRawItem[]): HolidayYearFile {
  const days: Record<string, OfficialDayEntry> = {};

  for (const item of rawItems) {
    if (!/^\d{8}$/.test(item.date)) continue;
    const iso = toIsoDate(item.date);
    const weekday = getWeekdayUtc(iso);
    const isWeekend = weekday === 0 || weekday === 6;
    const desc = (item.description ?? '').trim();

    if (item.isHoliday) {
      if (desc) {
        days[iso] = {
          isHoliday: true,
          type: 'national',
          name: desc,
        };
      } else if (isWeekend) {
        // Store named holidays/adjustments; pure unnamed weekends can be omitted for compact files,
        // or keep weekend entries out to shrink file size cleanly.
        continue;
      } else {
        days[iso] = {
          isHoliday: true,
          type: 'national',
          name: '調整放假',
        };
      }
    } else if (isWeekend) {
      // Weekend marked as working day => 補行上班
      days[iso] = {
        isHoliday: false,
        type: 'makeup',
        name: desc || '補行上班',
      };
    }
  }

  return {
    year,
    updatedAt: new Date().toISOString().slice(0, 10),
    source: '行政院人事行政總處 政府行政機關辦公日曆表 (via TaiwanCalendar / data.gov.tw #14719)',
    days,
  };
}

export async function fetchHolidayYear(year: number): Promise<HolidayYearFile | null> {
  const url = `${TAIWAN_CALENDAR_CDN}/${year}.json`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || data.length < 360) {
      return null;
    }
    return normalizeHolidayYear(year, data as TaiwanCalendarRawItem[]);
  } catch (err) {
    console.warn(`[fetch-holidays] Skip/Warn year ${year}:`, err instanceof Error ? err.message : err);
    return null;
  }
}
