import React from 'react';
import { SKIN_TONES } from '../../shared/constants.ts';
import type { Gender, NoseShape } from '../../shared/types.ts';

export const BrandLogo: React.FC<{ logoUrl?: string; size?: number; light?: boolean }> = ({
  logoUrl,
  size = 38,
  light = false,
}) => {
  if (logoUrl && (logoUrl.startsWith('/') || logoUrl.startsWith('https://') || logoUrl.startsWith('http://'))) {
    return (
      <img
        src={logoUrl}
        alt="شعار ميثاق الرحمة"
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className="rounded-xl object-contain bg-white border border-[#e7e9ee]"
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-xl grid place-items-center shrink-0 ${
        light
          ? 'bg-gradient-to-br from-white to-[#f4d58a] text-[#0b1a45]'
          : 'bg-gradient-to-br from-[#0a63e0] to-[#0b1a45] text-white'
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-[62%] h-[62%]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6 L32 13 V24 C32 30 20 35 20 35 C20 35 8 30 8 24 V13 Z" />
        <path d="M15 21 C15 17.5 17.5 16 20 18.5 C22.5 16 25 17.5 25 21 C25 24 20 27 20 27 C20 27 15 24 15 21 Z" />
      </svg>
    </div>
  );
};

export const UnifiedAvatar: React.FC<{ gender: Gender; size?: number; className?: string }> = ({
  gender,
  size = 56,
  className = '',
}) => {
  const isMale = gender === 'male';
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full grid place-items-center shrink-0 border ${
        isMale
          ? 'bg-[#eef4fd] border-[#cfe0fa] text-[#0a63e0]'
          : 'bg-[#f4f6fb] border-[#dfe5f0] text-[#0b1a45]'
      } ${className}`}
      aria-label={isMale ? 'أيقونة رمزية موحدة للرجال' : 'أيقونة رمزية موحدة للنساء'}
    >
      {isMale ? (
        <svg viewBox="0 0 64 64" className="w-[68%] h-[68%]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="22" r="10" />
          <path d="M14 52 C16 39 23 34 32 34 C41 34 48 39 50 52" />
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" className="w-[68%] h-[68%]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="23" r="9.5" />
          <path d="M22 22 C22 14 26.5 10 32 10 C37.5 10 42 14 42 22 C43.5 31 46 37 48 41" />
          <path d="M22 22 C20.5 31 18 37 16 41" />
          <path d="M16 52 C18 41 24 36 32 36 C40 36 46 41 48 52" />
        </svg>
      )}
    </div>
  );
};

export const FeatureIllustration: React.FC<{
  type: 'eyes' | 'eyebrows' | 'density' | 'smile' | 'nose';
  value: string;
  noseShape?: NoseShape;
  skinToneIndex?: number;
}> = ({ type, value, noseShape, skinToneIndex = 5 }) => {
  const tone = SKIN_TONES[Math.max(0, Math.min(10, skinToneIndex))]?.hex || '#BA906F';

  if (type === 'nose') {
    return (
      <svg viewBox="0 0 100 100" className="w-16 h-16 mx-auto" fill="none" stroke="#0b1a45" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="6" width="88" height="88" rx="22" fill="#f6f7f9" stroke="#e7e9ee" strokeWidth="2" />
        <path d={noseShape?.svgPath || 'M50 18 L50 62 C50 68 44 70 38 68 M50 62 C50 68 56 70 62 68 M42 74 Q50 78 58 74'} />
      </svg>
    );
  }

  if (type === 'eyes') {
    const ry = value === 'كبيرة' ? 14 : value === 'صغيرة' ? 6 : 10;
    return (
      <svg viewBox="0 0 100 60" className="w-20 h-12 mx-auto" fill="none" stroke="#0b1a45" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M12 30 Q50 ${30 - ry * 2.1} 88 30 Q50 ${30 + ry * 2.1} 12 30 Z`} fill="#fff" />
        <circle cx="50" cy="30" r={Math.max(4, ry * 0.72)} fill="#0a63e0" stroke="none" />
        <circle cx="50" cy="30" r={Math.max(2, ry * 0.35)} fill="#0b1a45" stroke="none" />
      </svg>
    );
  }

  if (type === 'eyebrows') {
    const xPad = value === 'طويلة' ? 10 : value === 'قصيرة' ? 28 : 19;
    return (
      <svg viewBox="0 0 100 40" className="w-20 h-8 mx-auto" fill="none" stroke="#0b1a45" strokeWidth="4.5" strokeLinecap="round">
        <path d={`M${xPad} 26 Q50 10 ${100 - xPad} 22`} />
      </svg>
    );
  }

  if (type === 'density') {
    const sw = value === 'كثيفة' ? 7 : value === 'ناعمة' ? 2.2 : 4.2;
    return (
      <svg viewBox="0 0 100 40" className="w-20 h-8 mx-auto" fill="none" stroke="#0b1a45" strokeWidth={sw} strokeLinecap="round">
        <path d="M16 25 Q50 11 84 23" />
      </svg>
    );
  }

  // smile
  const isStraight = value.includes('مستقيمة');
  const isNeat = value.includes('مرتبة');
  return (
    <svg viewBox="0 0 100 60" className="w-20 h-12 mx-auto" fill="none" stroke="#0b1a45" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="50" cy="30" r="24" fill={tone} fillOpacity="0.18" stroke="#e7e9ee" strokeWidth="2" />
      {isStraight ? (
        <path d="M26 30 Q50 40 74 30" />
      ) : isNeat ? (
        <>
          <path d="M25 28 Q50 44 75 28 Q50 31 25 28 Z" fill="#fff" />
          <line x1="37" y1="29" x2="37" y2="35" strokeWidth="1.5" />
          <line x1="50" y1="30" x2="50" y2="36" strokeWidth="1.5" />
          <line x1="63" y1="29" x2="63" y2="35" strokeWidth="1.5" />
        </>
      ) : (
        <path d="M26 27 Q50 46 74 27" />
      )}
    </svg>
  );
};
