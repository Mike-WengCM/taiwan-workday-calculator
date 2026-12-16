import type { HolidayYearFile, TyphoonYearFile } from '../src/types/calendar';

export function validateHolidayYear(file: HolidayYearFile): { ok: boolean; reason?: string } {
  if (!Number.isInteger(file.year) || file.year < 2015 || file.year > 2100) {
    return { ok: false, reason: `Invalid year: ${file.year}` };
  }
  const entries = Object.entries(file.days ?? {});
  if (entries.length < 8) {
    return { ok: false, reason: `Too few holiday entries (${entries.length}) for year ${file.year}` };
  }
  for (const [dateStr, entry] of entries) {
    if (!dateStr.startsWith(`${file.year}-`) || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return { ok: false, reason: `Invalid date key ${dateStr}` };
    }
    if (typeof entry.isHoliday !== 'boolean') {
      return { ok: false, reason: `Missing isHoliday on ${dateStr}` };
    }
  }
  return { ok: true };
}

export function validateTyphoonYear(file: TyphoonYearFile): { ok: boolean; reason?: string } {
  if (!Number.isInteger(file.year) || file.year < 2015 || file.year > 2100) {
    return { ok: false, reason: `Invalid typhoon year: ${file.year}` };
  }
  if (!Array.isArray(file.records)) {
    return { ok: false, reason: `records is not an array for ${file.year}` };
  }
  for (const rec of file.records) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.date)) {
      return { ok: false, reason: `Invalid typhoon date: ${rec.date}` };
    }
    if (!rec.city) {
      return { ok: false, reason: `Empty city on ${rec.date}` };
    }
  }
  return { ok: true };
}
