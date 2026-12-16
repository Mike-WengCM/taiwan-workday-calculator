import { useCallback, useEffect, useState } from 'react';
import type { CustomOverride } from '../types/calendar';

const STORAGE_KEY = 'tw_workday_custom_overrides_v1';

function loadInitial(): CustomOverride[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useCustomOverrides() {
  const [overrides, setOverrides] = useState<CustomOverride[]>(loadInitial);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
    } catch {
      // ignore quota errors
    }
  }, [overrides]);

  const upsertOverride = useCallback((item: CustomOverride) => {
    setOverrides((prev) => {
      const filtered = prev.filter((o) => o.date !== item.date);
      return [...filtered, item].sort((a, b) => a.date.localeCompare(b.date));
    });
  }, []);

  const removeOverride = useCallback((date: string) => {
    setOverrides((prev) => prev.filter((o) => o.date !== date));
  }, []);

  const clearOverrides = useCallback(() => {
    setOverrides([]);
  }, []);

  const importOverrides = useCallback((items: CustomOverride[]) => {
    setOverrides((prev) => {
      const map = new Map<string, CustomOverride>();
      for (const p of prev) map.set(p.date, p);
      for (const n of items) {
        if (n && /^\d{4}-\d{2}-\d{2}$/.test(n.date) && ['holiday', 'workday', 'half_typhoon'].includes(n.kind)) {
          map.set(n.date, { date: n.date, kind: n.kind, note: String(n.note ?? '') });
        }
      }
      return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
    });
  }, []);

  return {
    overrides,
    upsertOverride,
    removeOverride,
    clearOverrides,
    importOverrides,
  };
}
