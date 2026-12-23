import fs from 'node:fs/promises';
import path from 'node:path';
import type { DataManifest, HolidayYearFile, TyphoonYearFile } from '../src/types/calendar';
import { fetchHolidayYear } from './fetch-holidays';
import { fetchLiveDgpaTyphoon, fetchTyphoonYear } from './fetch-typhoon';
import { validateHolidayYear, validateTyphoonYear } from './validate-data';

const START_YEAR = 2020;
const OUT_DIR = path.resolve(process.cwd(), 'public', 'data');
const HOLIDAY_DIR = path.join(OUT_DIR, 'holidays');
const TYPHOON_DIR = path.join(OUT_DIR, 'typhoon');

async function readJsonSafe<T>(filePath: string): Promise<T | null> {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

async function main() {
  await fs.mkdir(HOLIDAY_DIR, { recursive: true });
  await fs.mkdir(TYPHOON_DIR, { recursive: true });

  const currentYear = new Date().getFullYear();
  const maxHolidayYear = currentYear + 2;
  const holidayYears: number[] = [];
  let anyDataChanged = false;
  let anyFetchSucceeded = false;

  console.log(`[sync-all] Syncing holidays (${START_YEAR}..${maxHolidayYear})...`);
  for (let year = START_YEAR; year <= maxHolidayYear; year++) {
    const targetPath = path.join(HOLIDAY_DIR, `${year}.json`);
    const existing = await readJsonSafe<HolidayYearFile>(targetPath);
    const fetched = await fetchHolidayYear(year);

    if (fetched) {
      const check = validateHolidayYear(fetched);
      if (check.ok) {
        anyFetchSucceeded = true;
        // Only rewrite if days content changed, avoiding noisy timestamp diffs
        const sameDays = existing && JSON.stringify(existing.days) === JSON.stringify(fetched.days);
        if (!sameDays) {
          await fs.writeFile(targetPath, JSON.stringify(fetched, null, 2) + '\n', 'utf-8');
          anyDataChanged = true;
          console.log(`  ✓ Updated holiday ${year}.json (${Object.keys(fetched.days).length} entries)`);
        } else {
          console.log(`  - Holiday ${year}.json unchanged`);
        }
        holidayYears.push(year);
        continue;
      }
      console.warn(`  ! Validation failed for holiday ${year}: ${check.reason}`);
    }

    if (existing && validateHolidayYear(existing).ok) {
      console.log(`  ↺ Kept existing holiday ${year}.json`);
      holidayYears.push(year);
    }
  }

  console.log(`[sync-all] Syncing typhoon records (${START_YEAR}..${currentYear})...`);
  const liveRecords = await fetchLiveDgpaTyphoon();
  if (liveRecords.length > 0) {
    console.log(`  ℹ Found ${liveRecords.length} live DGPA typhoon records`);
  }

  const typhoonYears: number[] = [];
  for (let year = START_YEAR; year <= currentYear; year++) {
    const targetPath = path.join(TYPHOON_DIR, `${year}.json`);
    const existing = await readJsonSafe<TyphoonYearFile>(targetPath);
    const fetched = await fetchTyphoonYear(year);

    if (fetched) {
      // Merge live DGPA announcements if they belong to this year
      for (const live of liveRecords) {
        if (live.date.startsWith(`${year}-`)) {
          const existsAlready = fetched.records.some(
            (r) => r.date === live.date && r.city === live.city && r.scope === live.scope,
          );
          if (!existsAlready) {
            fetched.records.push(live);
          }
        }
      }
      fetched.records.sort((a, b) => a.date.localeCompare(b.date));

      const check = validateTyphoonYear(fetched);
      if (check.ok) {
        anyFetchSucceeded = true;
        const sameRecords = existing && JSON.stringify(existing.records) === JSON.stringify(fetched.records);
        if (!sameRecords) {
          await fs.writeFile(targetPath, JSON.stringify(fetched, null, 2) + '\n', 'utf-8');
          anyDataChanged = true;
          console.log(`  ✓ Updated typhoon ${year}.json (${fetched.records.length} records)`);
        } else {
          console.log(`  - Typhoon ${year}.json unchanged`);
        }
        typhoonYears.push(year);
        continue;
      }
      console.warn(`  ! Validation failed for typhoon ${year}: ${check.reason}`);
    }

    if (existing && validateTyphoonYear(existing).ok) {
      console.log(`  ↺ Kept existing typhoon ${year}.json`);
      typhoonYears.push(year);
    }
  }

  // Format timestamp in Asia/Taipei ISO-like format
  const nowTaipei = new Intl.DateTimeFormat('sv-SE', {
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

  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  const prevManifest = await readJsonSafe<DataManifest>(manifestPath);

  const prevYearsSame =
    prevManifest &&
    JSON.stringify(prevManifest.holidayYears) === JSON.stringify(holidayYears) &&
    JSON.stringify(prevManifest.typhoonYears) === JSON.stringify(typhoonYears);
  const dataChanged = anyDataChanged || !prevYearsSame;

  const manifest: DataManifest = {
    schemaVersion: 1,
    // Always record the latest check time when remote sync succeeds,
    // while keeping lastDataChangedAt strictly for actual content changes.
    lastSyncedAt: anyFetchSucceeded || !prevManifest?.lastSyncedAt ? nowTaipei : prevManifest.lastSyncedAt,
    lastDataChangedAt: dataChanged
      ? nowTaipei
      : (prevManifest?.lastDataChangedAt ?? prevManifest?.lastSyncedAt ?? nowTaipei),
    holidayYears,
    typhoonYears,
    sources: {
      holidays: '行政院人事行政總處 政府行政機關辦公日曆表 (data.gov.tw #14719 / TaiwanCalendar)',
      typhoon: '行政院人事行政總處 天然災害停止上班及上課公告 (TaiwanTyphoonDays / DGPA)',
    },
  };

  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
  console.log(
    `[sync-all] Done! Holidays: ${holidayYears.join(', ')}; Typhoon: ${typhoonYears.join(', ')}; Changed: ${dataChanged}`,
  );
}

main().catch((err) => {
  console.error('[sync-all] Fatal error:', err);
  process.exit(1);
});
