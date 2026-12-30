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
    <div className="min-h-[100dvh] bg-[radial-gradient(circle_at_50%_0%,#14296b,#050b1f_65%)] text-white flex flex-col items-center justify-start px-4 py-6 sm:py-10 overflow-y-auto">
      <div className="mithaq-enter max-w-2xl w-full rounded-[30px] sm:rounded-[34px] bg-[#0b1a45]/92 border border-[#d8b25a]/45 p-5 sm:p-8 md:p-10 text-center shadow-2xl my-auto">
        <div className="flex justify-center mb-3 sm:mb-4">
          <BrandLogo logoUrl={logoUrl} size={52} light />
        </div>

        <p className="text-xs sm:text-sm text-[#f4d58a] font-medium mb-1.5">
          {QURAN_REMINDER.verse} — {QURAN_REMINDER.source}
        </p>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-5 sm:mb-7">
          ميثاق الجدية والمسؤولية
        </h1>

        <div className="space-y-3 sm:space-y-4 text-right bg-white/5 border border-white/10 rounded-[22px] p-4 sm:p-6 md:p-7 text-[#e4e9f7] leading-7 sm:leading-8 text-sm sm:text-base">
          {COVENANT_TEXT_PARAGRAPHS.map((paragraph, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full border border-[#d8b25a]/60 text-[#f4d58a] text-xs font-bold grid place-items-center shrink-0 mt-0.5 tabular-nums">
                {i + 1}
              </span>
              <p className="flex-1">{paragraph}</p>
            </div>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-2xl bg-red-500/15 border border-red-400/40 text-red-100 text-sm">
            {error}
          </div>
        )}

        <label className="mt-5 sm:mt-6 flex items-center justify-center gap-3 text-sm sm:text-base text-white cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="w-5 h-5 accent-[#d8b25a] shrink-0"
          />
          <span>قرأت جميع بنود الميثاق وأتعهد بالالتزام بها</span>
        </label>

        <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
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
