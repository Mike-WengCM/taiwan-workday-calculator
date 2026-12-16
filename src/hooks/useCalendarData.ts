import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DataManifest, HolidayYearFile, TyphoonRecord, TyphoonYearFile } from '../types/calendar';

const DEFAULT_MANIFEST: DataManifest = {
  schemaVersion: 1,
  lastSyncedAt: '',
  holidayYears: [],
  typhoonYears: [],
  sources: {
    holidays: '行政院人事行政總處 政府行政機關辦公日曆表',
    typhoon: '行政院人事行政總處 天然災害停止上班及上課公告',
  },
};

export function useCalendarData() {
  const [manifest, setManifest] = useState<DataManifest>(DEFAULT_MANIFEST);
  const [holidaysByYear, setHolidaysByYear] = useState<Record<number, HolidayYearFile>>({});
  const [typhoonsByYear, setTyphoonsByYear] = useState<Record<number, TyphoonYearFile>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [syncingLive, setSyncingLive] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const loadedYearsRef = useRef<Set<number>>(new Set());

  const loadYears = useCallback(async (years: number[], targetManifest?: DataManifest) => {
    const activeManifest = targetManifest ?? manifest;
    const toFetch = years.filter((y) => !loadedYearsRef.current.has(y));
    if (toFetch.length === 0) return;

    for (const y of toFetch) {
      loadedYearsRef.current.add(y);
    }

    const holidayResults: Array<[number, HolidayYearFile]> = [];
    const typhoonResults: Array<[number, TyphoonYearFile]> = [];

    await Promise.all(
      toFetch.map(async (year) => {
        if (activeManifest.holidayYears.includes(year)) {
          try {
            const res = await fetch(`./data/holidays/${year}.json`);
            if (res.ok) {
              const json = (await res.json()) as HolidayYearFile;
              holidayResults.push([year, json]);
            }
          } catch {
            // Keep graceful fallback
          }
        }
        if (activeManifest.typhoonYears.includes(year)) {
          try {
            const res = await fetch(`./data/typhoon/${year}.json`);
            if (res.ok) {
              const json = (await res.json()) as TyphoonYearFile;
              typhoonResults.push([year, json]);
            }
          } catch {
            // Keep graceful fallback
          }
        }
      }),
    );

    if (holidayResults.length > 0) {
      setHolidaysByYear((prev) => {
        const next = { ...prev };
        for (const [y, data] of holidayResults) next[y] = data;
        return next;
      });
    }
    if (typhoonResults.length > 0) {
      setTyphoonsByYear((prev) => {
        const next = { ...prev };
        for (const [y, data] of typhoonResults) next[y] = data;
        return next;
      });
    }
  }, [manifest]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoading(true);
      try {
        const res = await fetch('./data/manifest.json');
        if (!res.ok) throw new Error(`無法載入日曆索引 (HTTP ${res.status})`);
        const m = (await res.json()) as DataManifest;
        if (cancelled) return;
        setManifest(m);

        const currentYear = new Date().getFullYear();
        const initialYears = Array.from(
          new Set([currentYear - 1, currentYear, currentYear + 1, ...m.holidayYears.slice(-2)]),
        );
        await loadYears(initialYears, m);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '載入日曆資料失敗');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * 線上即時補充檢查（直接比對開源 CDN 最新當年與明年資料，避免排程時間差）
   */
  const refreshFromRemote = useCallback(async (yearsToCheck: number[]) => {
    setSyncingLive(true);
    try {
      const uniqueYears = Array.from(new Set(yearsToCheck));
      for (const year of uniqueYears) {
        // Holiday check
        try {
          const res = await fetch(`https://cdn.jsdelivr.net/gh/ruyut/TaiwanCalendar/data/${year}.json`, {
            cache: 'no-store',
          });
          if (res.ok) {
            const raw = (await res.json()) as Array<{
              date: string;
              isHoliday: boolean;
              description: string;
            }>;
            if (Array.isArray(raw) && raw.length >= 360) {
              const days: HolidayYearFile['days'] = {};
              for (const item of raw) {
                if (!/^\d{8}$/.test(item.date)) continue;
                const iso = `${item.date.slice(0, 4)}-${item.date.slice(4, 6)}-${item.date.slice(6, 8)}`;
                const [yy, mm, dd] = iso.split('-').map(Number);
                const wd = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
                const isWk = wd === 0 || wd === 6;
                const desc = (item.description ?? '').trim();
                if (item.isHoliday && desc) {
                  days[iso] = { isHoliday: true, type: 'national', name: desc };
                } else if (item.isHoliday && !isWk) {
                  days[iso] = { isHoliday: true, type: 'national', name: '調整放假' };
                } else if (!item.isHoliday && isWk) {
                  days[iso] = { isHoliday: false, type: 'makeup', name: desc || '補行上班' };
                }
              }
              setHolidaysByYear((prev) => ({
                ...prev,
                [year]: { year, updatedAt: new Date().toISOString().slice(0, 10), days },
              }));
              setManifest((prev) =>
                prev.holidayYears.includes(year)
                  ? prev
                  : { ...prev, holidayYears: [...prev.holidayYears, year].sort((a, b) => a - b) },
              );
            }
          }
        } catch {
          // ignore network error per year
        }

        // Typhoon check
        try {
          const res = await fetch(`https://cdn.jsdelivr.net/gh/lis186/TaiwanTyphoonDays/data/${year}.json`, {
            cache: 'no-store',
          });
          if (res.ok) {
            const rawEvents = (await res.json()) as Array<{
              date: string;
              sourceUrl?: string;
              areas?: Array<{
                city: string;
                scope?: string;
                forDate?: string;
                work?: string;
                period?: string;
                from?: string;
                raw?: string;
              }>;
            }>;
            if (Array.isArray(rawEvents)) {
              const records: TyphoonRecord[] = [];
              const seen = new Set<string>();
              for (const ev of rawEvents) {
                for (const a of ev.areas ?? []) {
                  if (a.work !== 'stop') continue;
                  const d = a.forDate ?? ev.date;
                  if (!/^\d{8}$/.test(d)) continue;
                  const iso = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
                  if (!iso.startsWith(`${year}-`)) continue;
                  const city = a.city.replace(/^台/, '臺').trim();
                  const scope = (a.scope ?? '').trim();
                  const scopeType = !scope || ['全區', '全部', '全縣', '全市'].includes(scope) ? 'all' : 'partial';
                  const rawTxt = (a.raw ?? '').trim();
                  const isHalf =
                    a.period === 'morning' ||
                    a.period === 'afternoon' ||
                    a.period === 'evening' ||
                    /下午|上午|中午|12:00起|13:00起|14:00起|15:00起|16:00起|18:00起/.test(rawTxt);
                  const key = `${iso}__${city}__${scope}`;
                  if (!seen.has(key)) {
                    seen.add(key);
                    records.push({
                      date: iso,
                      city,
                      scopeType,
                      scope: scopeType === 'all' ? '' : scope,
                      duration: isHalf ? 'half' : 'full',
                      raw: rawTxt,
                      sourceUrl: ev.sourceUrl,
                    });
                  }
                }
              }
              setTyphoonsByYear((prev) => ({
                ...prev,
                [year]: { year, updatedAt: new Date().toISOString(), records },
              }));
            }
          }
        } catch {
          // ignore
        }
      }
      const nowStr =
        new Intl.DateTimeFormat('sv-SE', {
          timeZone: 'Asia/Taipei',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
          .format(new Date())
          .replace(' ', 'T') + '+08:00';
      setManifest((prev) => ({ ...prev, lastSyncedAt: nowStr }));
    } finally {
      setSyncingLive(false);
    }
  }, []);

  const announcedHolidayYears = useMemo(
    () => new Set(manifest.holidayYears),
    [manifest.holidayYears],
  );

  return {
    manifest,
    holidaysByYear,
    typhoonsByYear,
    announcedHolidayYears,
    loading,
    syncingLive,
    error,
    loadYears,
    refreshFromRemote,
  };
}
