import React from 'react';
import { SKIN_TONES } from '../../shared/constants.ts';

interface Props {
  value: number;
  onChange: (idx: number) => void;
  label?: string;
  helper?: string;
}

export const SkinToneSlider: React.FC<Props> = ({ value, onChange, label, helper }) => {
  const safeIdx = Math.max(0, Math.min(SKIN_TONES.length - 1, value));
  const tone = SKIN_TONES[safeIdx];
  const gradient = `linear-gradient(to left, ${SKIN_TONES.map((t) => t.hex).join(', ')})`;

  return (
    <div className="space-y-4">
      {label && <div className="font-semibold text-sm text-[#111318]">{label}</div>}
      <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]">
        <div
          className="w-16 h-16 rounded-2xl border border-black/10 shrink-0 transition-colors duration-200 grid place-items-center"
          style={{ backgroundColor: tone.hex }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 40 40" className="w-9 h-9 opacity-30" fill="none" stroke="#111318" strokeWidth="2.2">
            <circle cx="20" cy="15" r="7" />
            <path d="M8 34 C10 26 14 23 20 23 C26 23 30 26 32 34" />
          </svg>
        </div>
        <div className="flex-1 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5f6470]">الدرجة المختارة</span>
            <span className="font-semibold text-[#111318] tabular-nums">{tone.label}</span>
          </div>
          <div className="relative flex items-center">
            <div className="w-full h-3.5 rounded-full border border-black/10" style={{ background: gradient }} />
            <input
              type="range"
              min={0}
              max={SKIN_TONES.length - 1}
              step={1}
              value={safeIdx}
              onChange={(e) => onChange(Number(e.target.value))}
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
              aria-label="مقياس درجة لون البشرة الاختياري"
            />
            <div
              className="w-6 h-6 rounded-full bg-white border-2 border-[#0a63e0] shadow-md pointer-events-none absolute transition-all duration-150"
              style={{
                right: `calc(${(safeIdx / (SKIN_TONES.length - 1)) * 100}% - 12px)`,
              }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[#5f6470]">
            <span>سمراء داكنة جداً</span>
            <span>بيضاء جداً</span>
          </div>
        </div>
      </div>
      <p className="text-xs text-[#5f6470] leading-6">
        {helper || 'هذا الخيار اختياري تماماً، ولا يُعبّر أي لون عن تفضيل أو أفضلية جمالية على غيره.'}
      </p>
    </div>
  );
};
