import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { PriorityItem } from '../../shared/types.ts';

interface Props {
  items: PriorityItem[];
  onChange: (next: PriorityItem[]) => void;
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

  const toggleMandatory = (index: number) => {
    const copy = items.map((item, idx) =>
      idx === index ? { ...item, mandatory: !item.mandatory } : { ...item }
    );
    onChange(copy);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-[#5f6470] pb-1">
        <span>رتّب الأولويات من الأهم إلى الأقل أهمية باستخدام الأسهم.</span>
        <span>يمكن تحديد الشرط كإلزامي أو تفضيلي</span>
      </div>
      {items.map((item, idx) => (
        <div
          key={item.key}
          className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] transition-colors"
        >
          <span className="w-7 h-7 rounded-full bg-white border border-[#e7e9ee] grid place-items-center text-xs font-bold text-[#0a63e0] tabular-nums shrink-0">
            {idx + 1}
          </span>
          <span className="flex-1 text-sm font-medium text-[#111318] truncate">{item.label}</span>
          <button
            type="button"
            onClick={() => toggleMandatory(idx)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              item.mandatory
                ? 'bg-[#0b1a45] text-white'
                : 'bg-white border border-[#d5d9e2] text-[#5f6470] hover:text-[#111318]'
            }`}
          >
            {item.mandatory ? 'شرط أساسي' : 'تفضيلي'}
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => move(idx, -1)}
              disabled={idx === 0}
              className="w-8 h-8 rounded-full bg-white border border-[#e7e9ee] grid place-items-center text-[#111318] disabled:opacity-30 hover:bg-[#eef4fd] hover:text-[#0a63e0] transition-colors cursor-pointer"
              aria-label={`رفع أولوية ${item.label}`}
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => move(idx, 1)}
              disabled={idx === items.length - 1}
              className="w-8 h-8 rounded-full bg-white border border-[#e7e9ee] grid place-items-center text-[#111318] disabled:opacity-30 hover:bg-[#eef4fd] hover:text-[#0a63e0] transition-colors cursor-pointer"
              aria-label={`خفض أولوية ${item.label}`}
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
