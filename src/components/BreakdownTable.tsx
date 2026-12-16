import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { formatDisplayDate } from '../core/dateUtils';
import type { BreakdownItem, CalculationResult, DateDisplayMode } from '../types/calendar';

interface BreakdownTableProps {
  result: CalculationResult;
  dateDisplayMode: DateDisplayMode;
  variant: 'dark' | 'light' | 'print';
  forceShowAll?: boolean;
}

function getCategoryBadge(item: BreakdownItem, isDark: boolean) {
  const map: Record<BreakdownItem['category'], { text: string; darkCls: string; lightCls: string }> = {
    workday: { text: '一般工作日', darkCls: 'bg-blue-950/70 text-blue-300 border-blue-800', lightCls: 'bg-blue-50 text-blue-800 border-blue-300' },
    weekend: { text: '週末例假', darkCls: 'bg-rose-950/70 text-rose-300 border-rose-800', lightCls: 'bg-rose-50 text-rose-800 border-rose-300' },
    national_holiday: { text: '國定／彈假', darkCls: 'bg-rose-950/70 text-rose-300 border-rose-700', lightCls: 'bg-rose-50 text-rose-800 border-rose-300' },
    makeup_workday: { text: '補行上班', darkCls: 'bg-cyan-950/70 text-cyan-300 border-cyan-700', lightCls: 'bg-teal-50 text-teal-800 border-teal-300' },
    typhoon_full: { text: '颱風停班', darkCls: 'bg-amber-950/70 text-amber-300 border-amber-700', lightCls: 'bg-amber-50 text-amber-800 border-amber-300' },
    typhoon_half: { text: '半天停班', darkCls: 'bg-amber-950/70 text-amber-300 border-amber-700', lightCls: 'bg-amber-50 text-amber-800 border-amber-300' },
    custom_holiday: { text: '自訂放假', darkCls: 'bg-violet-950/70 text-violet-300 border-violet-700', lightCls: 'bg-violet-50 text-violet-800 border-violet-300' },
    custom_workday: { text: '自訂上班', darkCls: 'bg-violet-950/70 text-violet-300 border-violet-700', lightCls: 'bg-violet-50 text-violet-800 border-violet-300' },
  };
  const cfg = map[item.category];
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${isDark ? cfg.darkCls : cfg.lightCls}`}>
      {cfg.text}
    </span>
  );
}

export const BreakdownTable: React.FC<BreakdownTableProps> = ({
  result,
  dateDisplayMode,
  variant,
  forceShowAll = false,
}) => {
  const [showAll, setShowAll] = useState(false);
  const isDark = variant === 'dark';
  const isPrint = variant === 'print';

  if (!result.valid) return null;

  const effectiveShowAll = forceShowAll || showAll;
  const rows = effectiveShowAll ? result.allBreakdown : result.specialBreakdown;

  return (
    <div
      className={`rounded-2xl border overflow-hidden ${
        isDark
          ? 'bg-[#17171a] border-zinc-800 text-zinc-200'
          : 'bg-white border-slate-300 text-slate-800'
      } ${isPrint ? 'rounded-lg' : ''}`}
    >
      <div
        className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${
          isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-slate-200 bg-slate-50'
        } ${isPrint ? 'px-3 py-2' : ''}`}
      >
        <div className={`font-semibold ${isPrint ? 'text-xs' : 'text-sm'}`}>
          {effectiveShowAll
            ? `完整逐日明細（共 ${result.allBreakdown.length} 日）`
            : `特殊日期異動明細（國定假日、補班日、颱風假、自訂調整，共 ${result.specialBreakdown.length} 筆）`}
        </div>
        {!isPrint && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors ${
              isDark
                ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-300'
                : 'border-slate-300 hover:bg-slate-100 text-slate-700'
            }`}
          >
            {effectiveShowAll ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                僅看特殊日期
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                展開全部逐日 ({result.allBreakdown.length})
              </>
            )}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className={`px-4 py-6 text-center text-xs ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
          此區間內無國定假日、補班日、颱風假或自訂調整項目。
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className={`w-full text-left border-collapse ${isPrint ? 'text-[11px]' : 'text-xs sm:text-sm'}`}>
            <thead>
              <tr
                className={`border-b ${
                  isDark ? 'border-zinc-800 text-zinc-400' : 'border-slate-200 text-slate-600'
                }`}
              >
                <th className="py-2 px-3 font-medium">日期</th>
                <th className="py-2 px-2 font-medium text-center">星期</th>
                <th className="py-2 px-3 font-medium">類別</th>
                <th className="py-2 px-3 font-medium">事由／節日說明</th>
                <th className="py-2 px-3 font-medium">計算判定</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-zinc-800/70' : 'divide-y divide-slate-200'}>
              {rows.map((item) => (
                <tr
                  key={item.date}
                  className={`break-inside-avoid ${
                    isDark ? 'hover:bg-zinc-900/40' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-2 px-3 whitespace-nowrap font-mono text-xs">
                    {formatDisplayDate(item.date, dateDisplayMode)}
                  </td>
                  <td className="py-2 px-2 text-center whitespace-nowrap">{item.weekdayLabel}</td>
                  <td className="py-2 px-3 whitespace-nowrap">{getCategoryBadge(item, isDark)}</td>
                  <td className="py-2 px-3">
                    <div>{item.reason}</div>
                    {item.typhoonNote && item.typhoonNote !== item.reason && (
                      <div className={`text-[11px] mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                        {item.typhoonNote}
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap font-medium">{item.judgmentText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
