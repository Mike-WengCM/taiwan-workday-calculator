import type { TyphoonRecord, TyphoonYearFile } from '../src/types/calendar';

interface RawTyphoonArea {
  city: string;
  scope?: string;
  forDate?: string;
  work?: string;
  school?: string;
  period?: string;
  from?: string;
  raw?: string;
}

interface RawTyphoonEvent {
  date: string;
  publishedAt?: string;
  updatedAt?: string;
  sourceUrl?: string;
  parsed?: boolean;
  areas?: RawTyphoonArea[];
}

const TAIWAN_TYPHOON_CDN = 'https://cdn.jsdelivr.net/gh/lis186/TaiwanTyphoonDays/data';
const DGPA_LIVE_URL = 'https://www.dgpa.gov.tw/typh/daily/nds.html';

const CITY_ALIAS: Record<string, string> = {
  台北市: '臺北市',
  新北市: '新北市',
  台北縣: '新北市',
  臺北縣: '新北市',
  桃園縣: '桃園市',
  台中市: '臺中市',
  台中縣: '臺中市',
  臺中縣: '臺中市',
  台南市: '臺南市',
  台南縣: '臺南市',
  臺南縣: '臺南市',
  高雄縣: '高雄市',
  台東縣: '臺東縣',
  屏東市: '屏東縣',
};

function normalizeCity(city: string): string {
  const c = city.trim();
  return CITY_ALIAS[c] ?? c;
}

function toIsoDate(yyyymmdd: string): string | null {
  if (!/^\d{8}$/.test(yyyymmdd)) return null;
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

function inferDuration(area: RawTyphoonArea): 'full' | 'half' {
  const period = (area.period ?? '').toLowerCase();
  const raw = area.raw ?? '';
  const from = (area.from ?? '').trim();

  if (period === 'morning' || period === 'afternoon' || period === 'evening') {
    return 'half';
  }
  if (period === 'from' && from && !['00:00', '06:00', '07:00', '08:00', '08:30', '09:00'].includes(from)) {
    return 'half';
  }
  if (/下午|上午|中午|12:00起|13:00起|14:00起|15:00起|16:00起|17:00起|18:00起|晚間/.test(raw)) {
    return 'half';
  }
  return 'full';
}

function inferScopeType(scope: string): 'all' | 'partial' {
  const s = scope.trim();
  if (!s || s === '全區' || s === '全部' || s === '全縣' || s === '全市') {
    return 'all';
  }
  return 'partial';
}

export async function fetchTyphoonYear(year: number): Promise<TyphoonYearFile | null> {
  const url = `${TAIWAN_TYPHOON_CDN}/${year}.json`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    const events = (await res.json()) as unknown;
    if (!Array.isArray(events)) return null;

    const dedup = new Map<string, TyphoonRecord>();

    for (const ev of events as RawTyphoonEvent[]) {
      for (const area of ev.areas ?? []) {
        // 僅計「停止上班」，忽略「僅停課不停班」
        if (area.work !== 'stop') continue;
        const isoDate = toIsoDate(area.forDate ?? ev.date);
        if (!isoDate || !isoDate.startsWith(`${year}-`)) continue;

        const city = normalizeCity(area.city ?? '');
        if (!city) continue;
        const scope = (area.scope ?? '').trim();
        const scopeType = inferScopeType(scope);
        const duration = inferDuration(area);
        const key = `${isoDate}__${city}__${scope}`;

        const existing = dedup.get(key);
        // If duplicate same day+city+scope, prefer full-day over half-day
        if (!existing || (existing.duration === 'half' && duration === 'full')) {
          dedup.set(key, {
            date: isoDate,
            city,
            scopeType,
            scope: scopeType === 'all' ? '' : scope,
            duration,
            raw: (area.raw ?? '').trim(),
            sourceUrl: ev.sourceUrl,
          });
        }
      }
    }

    const records = [...dedup.values()].sort((a, b) => a.date.localeCompare(b.date));
    return {
      year,
      updatedAt: new Date().toISOString(),
      records,
    };
  } catch (err) {
    console.warn(`[fetch-typhoon] Warn year ${year}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * 嘗試抓取行政院人事行政總處即時公告頁 (nds.html)，
 * 在沒有重大停班課時會靜默回傳空陣列；若有即時停班公告可補足歷史倉時間差。
 */
export async function fetchLiveDgpaTyphoon(): Promise<TyphoonRecord[]> {
  try {
    const res = await fetch(DGPA_LIVE_URL, {
      headers: { 'User-Agent': 'TaiwanWorkdayCalculator/1.0' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    if (/無停班停課訊息|尚未發布|未達停止上班及上課標準/.test(html) && !/停止上班/.test(html)) {
      return [];
    }

    // Parse ROC header date e.g. 115年 12月 16日
    const dateMatch = /(\d{2,3})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(html);
    if (!dateMatch) return [];
    const year = Number(dateMatch[1]) + 1911;
    const month = String(Number(dateMatch[2])).padStart(2, '0');
    const day = String(Number(dateMatch[3])).padStart(2, '0');
    const isoDate = `${year}-${month}-${day}`;

    // Parse table rows when active alert table is rendered
    const records: TyphoonRecord[] = [];
    const trMatches = html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi);
    for (const tr of trMatches) {
      const cells = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
        m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      );
      if (cells.length >= 2) {
        const cityCandidate = normalizeCity(cells[0]);
        const statusText = cells.slice(1).join(' ');
        if (/(?:市|縣)$/.test(cityCandidate) && /停止上班/.test(statusText) && !/照常上班/.test(statusText)) {
          const isHalf = /下午|上午|中午|12:00起|13:00起|14:00起|15:00起|16:00起|18:00起/.test(statusText);
          records.push({
            date: isoDate,
            city: cityCandidate,
            scopeType: 'all',
            scope: '',
            duration: isHalf ? 'half' : 'full',
            raw: statusText,
            sourceUrl: DGPA_LIVE_URL,
          });
        }
      }
    }
    return records;
  } catch {
    return [];
  }
}
