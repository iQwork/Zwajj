import React, { useState } from 'react';
import { COVENANT_TEXT_PARAGRAPHS, QURAN_REMINDER } from '../../shared/constants.ts';
import { BrandLogo } from './Avatars.tsx';

interface Props {
  logoUrl?: string;
  onAccept: () => Promise<void>;
  onLogout: () => void;
}

export const CovenantPage: React.FC<Props> = ({ logoUrl, onAccept, onLogout }) => {
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setError('');
    setLoading(true);
    try {
      await onAccept();
    } catch (err: any) {
      setError(err.message || 'تعذر حفظ الموافقة.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_50%_0%,#14296b,#050b1f_65%)] text-white flex items-center justify-center p-5">
      <div className="mithaq-enter max-w-2xl w-full rounded-[34px] bg-[#0b1a45]/90 border border-[#d8b25a]/45 p-8 md:p-12 text-center shadow-2xl">
        <div className="flex justify-center mb-5">
          <BrandLogo logoUrl={logoUrl} size={64} light />
        </div>

        <p className="text-sm text-[#f4d58a] font-medium mb-2">
          {QURAN_REMINDER.verse} — {QURAN_REMINDER.source}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold mb-8">ميثاق الجدية والمسؤولية</h1>

        <div className="space-y-4 text-right bg-white/5 border border-white/10 rounded-[24px] p-6 md:p-8 text-[#e4e9f7] leading-9 text-base">
          {COVENANT_TEXT_PARAGRAPHS.map((paragraph, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full border border-[#d8b25a]/60 text-[#f4d58a] text-xs font-bold grid place-items-center shrink-0 mt-1 tabular-nums">
                {i + 1}
              </span>
              <p>{paragraph}</p>
            </div>
          ))}
        </div>

        {error && (
          <div className="mt-5 p-3 rounded-2xl bg-red-500/15 border border-red-400/40 text-red-100 text-sm">
            {error}
          </div>
        )}

        <label className="mt-7 flex items-center justify-center gap-3 text-sm md:text-base text-white cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="w-5 h-5 accent-[#d8b25a]"
          />
          <span>قرأت جميع بنود الميثاق وأتعهد بالالتزام بها</span>
        </label>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            disabled={!checked || loading}
            onClick={handleConfirm}
            className="w-full sm:w-auto px-10 py-3.5 rounded-full bg-[#f4d58a] text-[#0b1a45] font-bold text-base disabled:opacity-35 hover:bg-[#ffe19c] transition-colors cursor-pointer"
          >
            {loading ? 'جاري التوثيق...' : 'أوافق على الميثاق'}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-6 py-3 rounded-full text-sm text-[#c4cdea] hover:text-white transition-colors cursor-pointer"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    </div>
  );
};
