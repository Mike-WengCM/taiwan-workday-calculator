import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Calendar, CalendarDays, Compass, SlidersHorizontal } from 'lucide-react';
import {
  formatRocDate,
  getTodayTaipei,
  parseRocOrAdInput,
} from '../core/dateUtils';
import {
  TAIWAN_CITIES,
  type DateDisplayMode,
  type QueryConfig,
} from '../types/calendar';

interface DateInputFieldProps {
  label: string;
  value: string;
  onChange: (isoDate: string) => void;
  dateDisplayMode: DateDisplayMode;
  isDark: boolean;
}

const DateInputField: React.FC<DateInputFieldProps> = ({
  label,
  value,
  onChange,
  dateDisplayMode,
  isDark,
}) => {
  const [textInput, setTextInput] = useState(
    dateDisplayMode === 'roc' ? formatRocDate(value) : value,
  );
  const [invalidText, setInvalidText] = useState(false);
  const nativePickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTextInput(dateDisplayMode === 'roc' ? formatRocDate(value) : value);
    setInvalidText(false);
  }, [value, dateDisplayMode]);

  const handleTextCommit = (raw: string) => {
    setTextInput(raw);
    const parsed = parseRocOrAdInput(raw);
    if (parsed) {
      setInvalidText(false);
      onChange(parsed);
    } else {
      setInvalidText(true);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
          {label}
        </label>
        <button
          type="button"
          onClick={() => onChange(getTodayTaipei())}
          className={`text-[11px] px-1.5 py-0.5 rounded transition-colors ${
            isDark
              ? 'text-blue-400 hover:bg-zinc-800'
              : 'text-blue-600 hover:bg-slate-100'
          }`}
        >
          帶入今日
        </button>
      </div>

      <div className="flex gap-2 relative">
        <input
          type="text"
          value={textInput}
          onChange={(e) => handleTextCommit(e.target.value)}
          placeholder={dateDisplayMode === 'roc' ? '115/12/16' : '2026-12-16'}
          title="可直接輸入西元(2026/12/16)或民國(115/12/16、1151216)"
          className={`flex-1 min-w-0 rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
            invalidText
              ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/30'
              : isDark
                ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus:border-blue-500'
                : 'bg-white border-slate-300 text-slate-900 focus:border-blue-600'
          }`}
        />
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              const el = nativePickerRef.current;
              if (!el) return;
              if (typeof el.showPicker === 'function') {
                el.showPicker();
              } else {
                el.focus();
                el.click();
              }
            }}
            aria-label={`${label} 日曆選擇器`}
            title="開啟月曆挑選日期"
            className={`h-full px-2.5 rounded-lg border flex items-center justify-center transition-colors ${
              isDark
                ? 'bg-zinc-900 border-zinc-700 hover:bg-zinc-800 text-zinc-200'
                : 'bg-white border-slate-300 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <Calendar className="w-4 h-4" />
          </button>
          <input
            ref={nativePickerRef}
            type="date"
            value={value}
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value);
            }}
            className={`absolute inset-0 opacity-0 pointer-events-none w-full h-full ${
              isDark ? '[color-scheme:dark]' : ''
            }`}
          />
        </div>
      </div>
      <div className={`text-[11px] ${invalidText ? 'text-rose-400' : isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
        {invalidText
          ? '格式無效（支援 115/12/16 或 2026-12-16）'
          : `西元 ${value} ／ 民國 ${formatRocDate(value)}`}
      </div>
    </div>
  );
};

interface QueryFormProps {
  config: QueryConfig;
  onChange: (updater: (prev: QueryConfig) => QueryConfig) => void;
  dateDisplayMode: DateDisplayMode;
  overrideCount: number;
  onOpenOverrides: () => void;
  isDark: boolean;
}

export const QueryForm: React.FC<QueryFormProps> = ({
  config,
  onChange,
  dateDisplayMode,
  overrideCount,
  onOpenOverrides,
  isDark,
}) => {
  const cardCls = isDark
    ? 'bg-[#17171a] border-zinc-800 text-zinc-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';

  const segBg = isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-slate-100 border-slate-200';
  const segActive = isDark
    ? 'bg-blue-600 text-white shadow-sm'
    : 'bg-blue-600 text-white shadow-sm';
  const segIdle = isDark
    ? 'text-zinc-400 hover:text-zinc-200'
    : 'text-slate-600 hover:text-slate-900';

  const swapDates = () => {
    onChange((prev) => ({
      ...prev,
      startDate: prev.endDate,
      endDate: prev.startDate,
    }));
  };

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardCls}`}>
      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`inline-flex p-1 rounded-xl border ${segBg}`}>
          <button
            type="button"
            onClick={() => onChange((p) => ({ ...p, mode: 'offset' }))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              config.mode === 'offset' ? segActive : segIdle
            }`}
          >
            <Compass className="w-4 h-4" />
            推算日期
          </button>
          <button
            type="button"
            onClick={() => onChange((p) => ({ ...p, mode: 'interval' }))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              config.mode === 'interval' ? segActive : segIdle
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            區間查詢
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenOverrides}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
            isDark
              ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
              : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          自訂假日／補班
          {overrideCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-violet-600 text-white text-[10px]">
              {overrideCount}
            </span>
          )}
        </button>
      </div>

      {/* Basis & Anchor */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <div className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
            計算基準
          </div>
          <div className={`grid grid-cols-2 p-1 rounded-xl border ${segBg}`}>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, basis: 'workday' }))}
              className={`py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                config.basis === 'workday' ? segActive : segIdle
              }`}
            >
              工作日（排除假日）
            </button>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, basis: 'calendar' }))}
              className={`py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                config.basis === 'calendar' ? segActive : segIdle
              }`}
            >
              日曆日（逐日計算）
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
            起算方式
          </div>
          <div className={`grid grid-cols-2 p-1 rounded-xl border ${segBg}`}>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, startAnchor: 'exclusive' }))}
              className={`py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                config.startAnchor === 'exclusive' ? segActive : segIdle
              }`}
            >
              次日起算（不含當日）
            </button>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, startAnchor: 'inclusive' }))}
              className={`py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                config.startAnchor === 'inclusive' ? segActive : segIdle
              }`}
            >
              當日起算（含當日）
            </button>
          </div>
        </div>
      </div>

      {/* Main Inputs */}
      {config.mode === 'interval' ? (
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-start">
          <DateInputField
            label="起始日期"
            value={config.startDate}
            onChange={(d) => onChange((p) => ({ ...p, startDate: d }))}
            dateDisplayMode={dateDisplayMode}
            isDark={isDark}
          />
          <div className="flex sm:pt-7 justify-center">
            <button
              type="button"
              onClick={swapDates}
              title="對調起訖日期"
              className={`p-2 rounded-lg border transition-colors ${
                isDark
                  ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
                  : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>
          <DateInputField
            label="結束日期"
            value={config.endDate}
            onChange={(d) => onChange((p) => ({ ...p, endDate: d }))}
            dateDisplayMode={dateDisplayMode}
            isDark={isDark}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
          <DateInputField
            label="起算基準日"
            value={config.startDate}
            onChange={(d) => onChange((p) => ({ ...p, startDate: d }))}
            dateDisplayMode={dateDisplayMode}
            isDark={isDark}
          />

          <div className="space-y-1.5">
            <label className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
              推算方向
            </label>
            <div className={`grid grid-cols-2 p-1 rounded-xl border ${segBg}`}>
              <button
                type="button"
                onClick={() => onChange((p) => ({ ...p, offsetDirection: 'forward' }))}
                className={`py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  config.offsetDirection === 'forward' ? segActive : segIdle
                }`}
              >
                往後推算
              </button>
              <button
                type="button"
                onClick={() => onChange((p) => ({ ...p, offsetDirection: 'backward' }))}
                className={`py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  config.offsetDirection === 'backward' ? segActive : segIdle
                }`}
              >
                往前倒推
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="offset-days-input"
              className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}
            >
              {config.basis === 'workday' ? '推算工作日數' : '推算日曆天數'}
            </label>
            <input
              id="offset-days-input"
              type="number"
              min={0}
              max={3660}
              step={config.basis === 'workday' && config.halfDayRule === 'half' ? 0.5 : 1}
              value={config.offsetDays}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange((p) => ({ ...p, offsetDays: Number.isFinite(v) && v >= 0 ? v : 0 }));
              }}
              className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${
                isDark
                  ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus:border-blue-500'
                  : 'bg-white border-slate-300 text-slate-900 focus:border-blue-600'
              }`}
            />
            {config.basis === 'calendar' && (
              <label className="flex items-center gap-2 pt-1 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.deferIfHoliday}
                  onChange={(e) =>
                    onChange((p) => ({ ...p, deferIfHoliday: e.target.checked }))
                  }
                  className="rounded border-zinc-600 text-blue-600 focus:ring-blue-500"
                />
                <span className={isDark ? 'text-zinc-300' : 'text-slate-700'}>
                  {config.offsetDirection === 'forward'
                    ? '末日遇假日順延至次一工作日'
                    : '末日遇假日提前至前一工作日'}
                </span>
              </label>
            )}
          </div>
        </div>
      )}

      {/* Region & Half-day settings */}
      <div
        className={`pt-3 border-t grid grid-cols-1 sm:grid-cols-2 gap-3 ${
          isDark ? 'border-zinc-800' : 'border-slate-200'
        }`}
      >
        <div className="space-y-1">
          <label
            htmlFor="city-select"
            className={`text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}
          >
            適用縣市（颱風／天然災害停班課依據）
          </label>
          <select
            id="city-select"
            value={config.city}
            onChange={(e) => onChange((p) => ({ ...p, city: e.target.value }))}
            className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${
              isDark
                ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus:border-blue-500'
                : 'bg-white border-slate-300 text-slate-900 focus:border-blue-600'
            }`}
          >
            {TAIWAN_CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <div className={`text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
            半天停班（上午／下午停班）計數方式
          </div>
          <div className={`grid grid-cols-3 p-1 rounded-xl border ${segBg}`}>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, halfDayRule: 'half' }))}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                config.halfDayRule === 'half' ? segActive : segIdle
              }`}
            >
              計 0.5 日
            </button>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, halfDayRule: 'off' }))}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                config.halfDayRule === 'off' ? segActive : segIdle
              }`}
            >
              視同放假 (0)
            </button>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, halfDayRule: 'work' }))}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                config.halfDayRule === 'work' ? segActive : segIdle
              }`}
            >
              視同上班 (1)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
