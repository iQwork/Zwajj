import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { PriorityItem, PriorityLevel } from '../../shared/types.ts';

interface Props {
  items: PriorityItem[];
  onChange: (next: PriorityItem[]) => void;
}

const LEVELS: Array<{ key: PriorityLevel; label: string; activeCls: string }> = [
  { key: 'essential', label: 'شرط أساسي', activeCls: 'bg-[#0b1a45] text-white border-[#0b1a45] shadow-sm' },
  { key: 'secondary', label: 'ثانوي', activeCls: 'bg-[#0a63e0] text-white border-[#0a63e0] shadow-sm' },
  { key: 'preferred', label: 'تفضيلي', activeCls: 'bg-[#e8edf5] text-[#0b1a45] border-[#c8d4e6] font-bold' },
];

function getLevel(item: PriorityItem): PriorityLevel {
  if (item.priorityLevel) return item.priorityLevel;
  return item.mandatory ? 'essential' : 'preferred';
}

export const PriorityRanker: React.FC<Props> = ({ items, onChange }) => {
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = items.map((item) => ({ ...item }));
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy.map((item, idx) => ({ ...item, rank: idx + 1 })));
  };

  const setLevel = (index: number, level: PriorityLevel) => {
    const copy = items.map((item, idx) =>
      idx === index
        ? { ...item, priorityLevel: level, mandatory: level === 'essential' }
        : { ...item }
    );
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5f6470] pb-1">
        <span>رتّب الأولويات من الأهم إلى الأقل أهمية باستخدام الأسهم.</span>
        <span className="font-medium text-[#0b1a45]">اختر لكل صفة: شرط أساسي · ثانوي · تفضيلي</span>
      </div>

      {items.map((item, idx) => {
        const level = getLevel(item);
        return (
          <div
            key={item.key}
            className="rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] p-3.5 sm:p-4 space-y-3 transition-all hover:border-[#cdd6e6]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-full bg-white border border-[#d6deec] grid place-items-center text-xs font-bold text-[#0a63e0] tabular-nums shrink-0 shadow-xs">
                  {idx + 1}
                </span>
                <span className="text-sm sm:text-[15px] font-bold text-[#111318] leading-6 break-words">
                  {item.label}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  className="mithaq-icon-btn w-8 h-8 rounded-full bg-white border border-[#dde4f0] grid place-items-center text-[#111318] disabled:opacity-30 hover:bg-[#eef4fd] hover:text-[#0a63e0] cursor-pointer"
                  aria-label={`رفع أولوية ${item.label}`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === items.length - 1}
                  className="mithaq-icon-btn w-8 h-8 rounded-full bg-white border border-[#dde4f0] grid place-items-center text-[#111318] disabled:opacity-30 hover:bg-[#eef4fd] hover:text-[#0a63e0] cursor-pointer"
                  aria-label={`خفض أولوية ${item.label}`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-white/90 p-1 rounded-xl border border-[#e3e7ef]">
              {LEVELS.map((opt) => {
                const active = level === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setLevel(idx, opt.key)}
                    aria-pressed={active}
                    className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold border transition-all duration-150 cursor-pointer active:scale-95 ${
                      active
                        ? opt.activeCls
                        : 'bg-transparent border-transparent text-[#5f6470] hover:text-[#111318] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
