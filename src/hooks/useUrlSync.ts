import { TAIWAN_CITIES, type QueryConfig } from '../types/calendar';
import { getTodayTaipei, isValidDate } from '../core/dateUtils';

const CITY_STORAGE_KEY = 'tw_workday_preferred_city_v1';

export function getSavedCity(): string {
  try {
    const saved = localStorage.getItem(CITY_STORAGE_KEY);
    if (saved && (TAIWAN_CITIES as readonly string[]).includes(saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return '臺北市';
}

export function savePreferredCity(city: string): void {
  try {
    localStorage.setItem(CITY_STORAGE_KEY, city);
  } catch {
    // ignore
  }
}

export function getInitialQueryConfig(): QueryConfig {
  const today = getTodayTaipei();
  const params = new URLSearchParams(window.location.search);

  const mode = params.get('mode') === 'interval' ? 'interval' : params.get('mode') === 'offset' ? 'offset' : 'offset';
  const basis = params.get('basis') === 'calendar' ? 'calendar' : 'workday';
  const startAnchor = params.get('anchor') === 'inclusive' ? 'inclusive' : 'exclusive';
  const startParam = params.get('start') ?? '';
  const endParam = params.get('end') ?? '';
  const startDate = isValidDate(startParam) ? startParam : today;
  const endDate = isValidDate(endParam) ? endParam : '2027-01-08';
  const rawDays = params.get('days');
  const daysNum = rawDays !== null && rawDays.trim() !== '' ? Number(rawDays) : NaN;
  const offsetDays = Number.isFinite(daysNum) && daysNum >= 0 ? daysNum : 15;
  const offsetDirection = params.get('dir') === 'backward' ? 'backward' : 'forward';
  const deferIfHoliday = params.get('defer') === '1';
  const cityParam = params.get('city') ?? '';
  const city = (TAIWAN_CITIES as readonly string[]).includes(cityParam) ? cityParam : getSavedCity();
  const halfParam = params.get('half');
  const halfDayRule = halfParam === 'off' || halfParam === 'work' ? halfParam : 'half';

  return {
    mode,
    basis,
    startAnchor,
    startDate,
    endDate,
    offsetDays,
    offsetDirection,
    deferIfHoliday,
    city,
    halfDayRule,
  };
}

export function buildShareUrl(config: QueryConfig): string {
  const url = new URL(window.location.href);
  const p = new URLSearchParams();
  p.set('mode', config.mode);
  p.set('basis', config.basis);
  p.set('anchor', config.startAnchor);
  p.set('start', config.startDate);
  if (config.mode === 'interval') {
    p.set('end', config.endDate);
  } else {
    p.set('days', String(config.offsetDays));
    p.set('dir', config.offsetDirection);
    if (config.deferIfHoliday) p.set('defer', '1');
  }
  p.set('city', config.city);
  p.set('half', config.halfDayRule);
  url.search = p.toString();
  return url.toString();
}
