import React from 'react';
import { FileDown, Loader2, Printer } from 'lucide-react';
import type { ExportOptions } from './ReportTemplate';

interface ExportToolbarProps {
  options: ExportOptions;
  onChange: (updater: (prev: ExportOptions) => ExportOptions) => void;
  onDownloadPdf: () => void;
  onPrint: () => void;
  exporting: boolean;
  disabled: boolean;
  monthCount: number;
  isDark: boolean;
}

export const ExportToolbar: React.FC<ExportToolbarProps> = ({
  options,
  onChange,
  onDownloadPdf,
  onPrint,
  exporting,
  disabled,
  monthCount,
  isDark,
}) => {
  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 print:hidden ${
        isDark
          ? 'bg-[#17171a] border-zinc-800 text-zinc-100'
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <label
            htmlFor="report-title-input"
            className={`block text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}
          >
            PDF／列印報表案名或備註（選填，留空則顯示預設標題）
          </label>
          <input
            id="report-title-input"
            type="text"
            value={options.reportTitle}
            onChange={(e) => onChange((p) => ({ ...p, reportTitle: e.target.value }))}
            placeholder="例：115年度○○採購案第2期履約期限計算表"
            className={`w-full rounded-lg border px-3 py-1.5 text-sm outline-none ${
              isDark
                ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus:border-blue-500'
                : 'bg-white border-slate-300 text-slate-900 focus:border-blue-600'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 lg:pt-5">
          {/* Color vs Grayscale Switch */}
          <div
            className={`inline-flex p-0.5 rounded-xl border text-xs ${
              isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-slate-100 border-slate-300'
            }`}
          >
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, colorMode: 'color' }))}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                options.colorMode === 'color'
                  ? 'bg-blue-600 text-white'
                  : isDark
                    ? 'text-zinc-400 hover:text-zinc-200'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              彩色
            </button>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, colorMode: 'grayscale' }))}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                options.colorMode === 'grayscale'
                  ? 'bg-zinc-600 text-white'
                  : isDark
                    ? 'text-zinc-400 hover:text-zinc-200'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              黑白
            </button>
          </div>

          <button
            type="button"
            disabled={disabled || exporting}
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-sm font-medium transition-colors shadow-sm"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            {exporting ? '產生 PDF 中…' : '直接下載 PDF'}
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onPrint}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-sm font-medium disabled:opacity-45 transition-colors ${
              isDark
                ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-100'
                : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800'
            }`}
          >
            <Printer className="w-4 h-4" />
            列印 / 另存 PDF
          </button>
        </div>
      </div>

      {/* Include toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className={isDark ? 'text-zinc-400' : 'text-slate-500'}>報表包含內容：</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.includeCalendar}
              onChange={(e) => onChange((p) => ({ ...p, includeCalendar: e.target.checked }))}
              className="rounded border-zinc-600 text-blue-600"
            />
            月曆視覺化計數圖
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.includeSpecialTable}
              onChange={(e) => onChange((p) => ({ ...p, includeSpecialTable: e.target.checked }))}
              className="rounded border-zinc-600 text-blue-600"
            />
            特殊日期異動明細
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.includeFullDailyTable}
              onChange={(e) => onChange((p) => ({ ...p, includeFullDailyTable: e.target.checked }))}
              className="rounded border-zinc-600 text-blue-600"
            />
            附加完整逐日清單
          </label>

          {monthCount > 2 && options.includeCalendar && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.compactCalendar}
                onChange={(e) => onChange((p) => ({ ...p, compactCalendar: e.target.checked }))}
                className="rounded border-zinc-600 text-blue-600"
              />
              精簡排版（一排 3 個月省頁數）
            </label>
          )}
        </div>

        <div className={`text-[11px] ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
          提示：若瀏覽器預設印表機為黑白事務機，點「列印」時將目的地改選「另存為 PDF」即為彩色。
        </div>
      </div>
    </div>
  );
};
