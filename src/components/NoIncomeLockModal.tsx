import React from 'react';
import { CalendarClock, ShieldAlert, X } from 'lucide-react';
import { getRemainingNoIncomeLockDays } from '../lib/incomeLock.ts';

interface Props {
  lockUntil: number;
  onClose: () => void;
}

export const NoIncomeLockModal: React.FC<Props> = ({ lockUntil, onClose }) => {
  const remainingDays = getRemainingNoIncomeLockDays(lockUntil);
  const unlockDate = new Date(lockUntil).toLocaleDateString('ar-IQ', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="no-income-lock-title"
      className="fixed inset-0 z-[100] bg-[#0b1a45]/65 backdrop-blur-md flex items-center justify-center p-3"
    >
      <div className="mithaq-pop-in w-full max-w-[440px] rounded-[28px] bg-white border border-[#e7e9ee] p-5 text-center space-y-4 shadow-[0_28px_70px_-24px_rgba(11,26,69,0.55)] relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="mithaq-icon-btn absolute top-4 left-4 w-9 h-9 rounded-full bg-[#f6f7f9] hover:bg-[#ebedf2] grid place-items-center text-[#5f6470] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-16 h-16 rounded-2xl bg-[#fff7ed] border border-[#fed7aa] grid place-items-center mx-auto text-[#c2410c]">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h2 id="no-income-lock-title" className="text-2xl font-bold text-[#111318]">
            ارجع من يكون عندك دخل
          </h2>
          <p className="text-base font-semibold text-[#b45309]">
            تم قفل التقديم ١٥ أيام على جهازك
          </p>
        </div>

        <div className="rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] px-4 py-3.5 text-xs text-[#4b5563] leading-6 space-y-1">
          <div className="flex items-center justify-center gap-1.5 font-semibold text-[#0b1a45]">
            <CalendarClock className="w-4 h-4 text-[#0a63e0]" />
            <span>المدة المتبقية: {remainingDays} {remainingDays === 1 ? 'يوم' : 'أيام'}</span>
          </div>
          <div>تاريخ إتاحة التقديم مجدداً: {unlockDate}</div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mithaq-btn-primary w-full py-3.5 rounded-full bg-[#0b1a45] text-white text-sm font-semibold hover:bg-[#132a6e] cursor-pointer"
        >
          فهمت
        </button>
      </div>
    </div>
  );
};
