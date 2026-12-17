import React, { useRef, useState } from 'react';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { formatDisplayDate, getTodayTaipei, parseRocOrAdInput } from '../core/dateUtils';
import type { CustomOverride, DateDisplayMode, OverrideKind } from '../types/calendar';

interface CustomOverrideModalProps {
  open: boolean;
  onClose: () => void;
  overrides: CustomOverride[];
  onUpsert: (item: CustomOverride) => void;
  onRemove: (date: string) => void;
  onClear: () => void;
  onImport: (items: CustomOverride[]) => void;
  dateDisplayMode: DateDisplayMode;
  prefillDate?: string | null;
  isDark: boolean;
}

const KIND_LABELS: Record<OverrideKind, string> = {
  holiday: '強制放假（計 0 日）',
  workday: '強制上班／補班（計 1 日）',
  half_typhoon: '半天停班（依半天規則）',
};

export const CustomOverrideModal: React.FC<CustomOverrideModalProps> = ({
  open,
  onClose,
  overrides,
  onUpsert,
  onRemove,
  onClear,
  onImport,
  dateDisplayMode,
  prefillDate,
  isDark,
}) => {
  const [dateInput, setDateInput] = useState(prefillDate ?? getTodayTaipei());
  const [kind, setKind] = useState<OverrideKind>('holiday');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (prefillDate) {
      setDateInput(prefillDate);
    }
  }, [prefillDate]);

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const iso = parseRocOrAdInput(dateInput);
    if (!iso) {
      setFormError('請輸入有效日期（例：2026-07-24 或 115/07/24）');
      return;
    }
    setFormError('');
    onUpsert({
      date: iso,
      kind,
      note: note.trim() || KIND_LABELS[kind].split('（')[0],
    });
    setNote('');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(overrides, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `自訂假日設定_${getTodayTaipei().replace(/-/g, '')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        onImport(parsed as CustomOverride[]);
        setFormError('');
      } else {
        setFormError('匯入檔案格式不正確');
      }
    } catch {
      setFormError('無法解析 JSON 檔案');
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:hidden">
      <div
        className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-[#17171a] border-zinc-700 text-zinc-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`px-5 py-4 border-b flex items-center justify-between ${
            isDark ? 'border-zinc-800' : 'border-slate-200'
          }`}
        >
          <div>
            <h2 className="text-base font-bold">自訂例外假日／補班管理</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
              最高優先順序覆寫：可即時補登剛發布之颱風假、機關特休日或補班日（儲存於瀏覽器，可匯出分享給同事）。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-zinc-800' : 'hover:bg-slate-100'}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs font-medium">日期（西元或民國）</label>
              <input
                type="text"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                placeholder="115/12/16"
                className={`w-full rounded-lg border px-2.5 py-2 text-sm outline-none ${
                  isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-slate-300'
                }`}
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label className="text-xs font-medium">覆寫類型</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as OverrideKind)}
                className={`w-full rounded-lg border px-2.5 py-2 text-sm outline-none ${
                  isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-slate-300'
                }`}
              >
                {Object.entries(KIND_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs font-medium">事由備註</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例：颱風假補登"
                className={`w-full rounded-lg border px-2.5 py-2 text-sm outline-none ${
                  isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-slate-300'
                }`}
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white py-2 px-3 text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                新增
              </button>
            </div>
          </form>

          {formError && <div className="text-xs text-rose-400">{formError}</div>}

          {/* List */}
          <div className={`rounded-xl border divide-y ${isDark ? 'border-zinc-800 divide-zinc-800' : 'border-slate-200 divide-slate-200'}`}>
            {overrides.length === 0 ? (
              <div className={`p-6 text-center text-xs ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
                目前沒有自訂例外日期。提示：在查詢結果的月曆上直接點擊任何一天，也能快速帶入該日期！
              </div>
            ) : (
              overrides.map((item) => (
                <div key={item.date} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold">
                      {formatDisplayDate(item.date, dateDisplayMode)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        isDark ? 'bg-violet-950/70 text-violet-300' : 'bg-violet-50 text-violet-800'
                      }`}
                    >
                      {KIND_LABELS[item.kind]}
                    </span>
                    <span className={isDark ? 'text-zinc-300' : 'text-slate-700'}>{item.note}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(item.date)}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                    title="移除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div
          className={`px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={overrides.length === 0}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-40 ${
                isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-slate-300 hover:bg-white'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              匯出設定 JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-slate-300 hover:bg-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              匯入設定
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {overrides.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="text-xs text-rose-400 hover:underline"
            >
              全部清空
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
