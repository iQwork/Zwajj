import React, { useEffect, useState } from 'react';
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

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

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
    <div className="min-h-[100dvh] bg-[radial-gradient(circle_at_50%_0%,#14296b,#050b1f_65%)] text-white flex flex-col items-center justify-start px-3.5 py-5 overflow-y-auto">
      <div className="mithaq-enter w-full rounded-[26px] bg-[#0b1a45]/92 border border-[#d8b25a]/45 p-4 text-center shadow-2xl my-auto">
        <div className="flex justify-center mb-3">
          <BrandLogo logoUrl={logoUrl} size={46} light />
        </div>

        <p className="text-[11px] text-[#f4d58a] font-medium mb-1">
          {QURAN_REMINDER.verse} — {QURAN_REMINDER.source}
        </p>
        <h1 className="text-xl font-bold mb-4">
          ميثاق الجدية والمسؤولية
        </h1>

        <div className="space-y-3 text-right bg-white/5 border border-white/10 rounded-[20px] p-3.5 text-[#e4e9f7] leading-7 text-xs sm:text-sm">
          {COVENANT_TEXT_PARAGRAPHS.map((paragraph, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full border border-[#d8b25a]/60 text-[#f4d58a] text-[11px] font-bold grid place-items-center shrink-0 mt-0.5 tabular-nums">
                {i + 1}
              </span>
              <p className="flex-1">{paragraph}</p>
            </div>
          ))}
        </div>

        {error && (
          <div className="mt-3.5 p-3 rounded-2xl bg-red-500/15 border border-red-400/40 text-red-100 text-xs">
            {error}
          </div>
        )}

        <label className="mt-4 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-white cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="w-5 h-5 accent-[#d8b25a] shrink-0"
          />
          <span>قرأت جميع بنود الميثاق وأتعهد بالالتزام بها</span>
        </label>

        <div className="mt-4 flex flex-col items-center justify-center gap-2">
          <button
            type="button"
            disabled={!checked || loading}
            onClick={handleConfirm}
            className="w-full py-3.5 rounded-full bg-[#f4d58a] text-[#0b1a45] font-bold text-sm disabled:opacity-35 hover:bg-[#ffe19c] transition-colors cursor-pointer"
          >
            {loading ? 'جاري التوثيق...' : 'أوافق على الميثاق'}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-6 py-2.5 rounded-full text-xs text-[#c4cdea] hover:text-white transition-colors cursor-pointer"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    </div>
  );
};
