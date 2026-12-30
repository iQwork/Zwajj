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

/** Build feathered individual brow hair strokes so density & length look genuinely anatomical */
function renderBrowHairs(xStart: number, xEnd: number, density: 'thick' | 'medium' | 'soft', baseY = 30) {
  const count = density === 'thick' ? 30 : density === 'soft' ? 14 : 21;
  const hairLen = density === 'thick' ? 9.5 : density === 'soft' ? 5.2 : 7.2;
  const strokeW = density === 'thick' ? 1.55 : density === 'soft' ? 0.95 : 1.2;
  const opacity = density === 'thick' ? 0.88 : density === 'soft' ? 0.56 : 0.72;
  const span = xEnd - xStart;

  return Array.from({ length: count }).map((_, i) => {
    const t = i / Math.max(1, count - 1);
    const x = xStart + t * span;
    const arch = Math.sin(Math.min(1, t * 1.12) * Math.PI) * 9.5;
    const taper = 1 - Math.abs(t - 0.38) * 0.65;
    const h = hairLen * Math.max(0.45, taper);
    const y0 = baseY - arch + h * 0.42;
    const lean = t < 0.25 ? 2.5 : t > 0.7 ? 7 : 5;
    const x1 = x + lean;
    const y1 = y0 - h;
    return (
      <path
        key={i}
        d={`M${x.toFixed(1)} ${y0.toFixed(1)} Q${(x + lean * 0.35).toFixed(1)} ${(y0 - h * 0.55).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`}
        stroke="#272c38"
        strokeWidth={strokeW}
        strokeOpacity={opacity}
        strokeLinecap="round"
        fill="none"
      />
    );
  });
}

/** Purpose-crafted dual front + side profile anatomical shaded nose plate */
const NosePlate: React.FC<{ noseId: string; customPath?: string; large?: boolean }> = ({
  noseId,
  customPath,
  large = false,
}) => {
  const presets: Record<
    string,
    {
      frontBridgeL: string;
      frontBridgeR: string;
      frontTip: string;
      wingL: string;
      wingR: string;
      nostrilL: string;
      nostrilR: string;
      shadeL: string;
      profile: string;
      profileWing: string;
    }
  > = {
    nose_straight: {
      frontBridgeL: 'M42 20 Q41 44 40 60',
      frontBridgeR: 'M58 20 Q59 44 60 60',
      frontTip: 'M36 69 Q50 75 64 69',
      wingL: 'M36 60 Q28 65 32 71 Q37 73 41 69',
      wingR: 'M64 60 Q72 65 68 71 Q63 73 59 69',
      nostrilL: 'M36 69 Q40 67 44 69',
      nostrilR: 'M56 69 Q60 67 64 69',
      shadeL: 'M38 22 Q36 46 33 64 Q39 67 42 58 Q43 40 42 22 Z',
      profile: 'M14 18 L18 28 L34 62 Q38 69 30 71 L18 71 Q14 71 14 76',
      profileWing: 'M21 65 Q27 62 29 69 Q24 72 20 69',
    },
    nose_subtle: {
      frontBridgeL: 'M44 28 Q43 46 43 58',
      frontBridgeR: 'M56 28 Q57 46 57 58',
      frontTip: 'M40 66 Q50 71 60 66',
      wingL: 'M40 59 Q34 63 36 68 Q40 70 43 66',
      wingR: 'M60 59 Q66 63 64 68 Q60 70 57 66',
      nostrilL: 'M40 66 Q43 64.5 46 66',
      nostrilR: 'M54 66 Q57 64.5 60 66',
      shadeL: 'M41 30 Q39 47 38 61 Q42 63 44 56 Q44 42 44 30 Z',
      profile: 'M16 26 Q18 38 28 60 Q32 65 25 68 L18 68 Q15 69 15 74',
      profileWing: 'M20 63 Q24 61 26 66 Q22 68 19 66',
    },
    nose_roman: {
      frontBridgeL: 'M40 16 Q36 39 39 61',
      frontBridgeR: 'M60 16 Q64 39 61 61',
      frontTip: 'M35 70 Q50 78 65 70',
      wingL: 'M35 61 Q27 65 31 72 Q36 74 41 69',
      wingR: 'M65 61 Q73 65 69 72 Q64 74 59 69',
      nostrilL: 'M35 69 Q40 66 44 69',
      nostrilR: 'M56 69 Q60 66 65 69',
      shadeL: 'M38 18 Q33 40 31 64 Q39 68 41 58 Q40 39 40 18 Z',
      profile: 'M14 16 Q26 28 30 43 Q34 55 39 65 Q41 72 31 72 L18 71 Q14 72 14 77',
      profileWing: 'M21 65 Q28 61 30 69 Q25 72 20 69',
    },
    nose_wide: {
      frontBridgeL: 'M39 21 Q36 44 33 58',
      frontBridgeR: 'M61 21 Q64 44 67 58',
      frontTip: 'M31 70 Q50 76 69 70',
      wingL: 'M31 58 Q20 63 24 72 Q30 75 37 70',
      wingR: 'M69 58 Q80 63 76 72 Q70 75 63 70',
      nostrilL: 'M30 69 Q37 66 43 70',
      nostrilR: 'M57 70 Q63 66 70 69',
      shadeL: 'M36 22 Q30 45 25 63 Q34 67 37 57 Q39 40 39 22 Z',
      profile: 'M14 19 L17 30 L32 61 Q39 68 29 72 L17 72 Q14 72 14 77',
      profileWing: 'M18 64 Q27 60 30 69 Q24 73 17 69',
    },
    nose_upturned: {
      frontBridgeL: 'M42 21 Q41 44 40 56',
      frontBridgeR: 'M58 21 Q59 44 60 56',
      frontTip: 'M36 62 Q50 67 64 62',
      wingL: 'M35 58 Q29 63 33 68 Q37 70 41 66',
      wingR: 'M65 58 Q71 63 67 68 Q63 70 59 66',
      nostrilL: 'M36 65 Q41 61 45 64',
      nostrilR: 'M55 64 Q59 61 64 65',
      shadeL: 'M39 22 Q36 44 34 60 Q39 62 42 54 Q43 38 42 22 Z',
      profile: 'M14 18 Q18 40 27 52 Q33 56 38 56 Q41 61 31 66 L19 67 Q14 68 14 74',
      profileWing: 'M20 62 Q26 59 29 64 Q24 67 19 64',
    },
  };

  const p = presets[noseId];
  if (!p) {
    return (
      <svg
        viewBox="0 0 100 100"
        className={`${large ? 'w-32 h-24' : 'w-24 h-18'} mx-auto rounded-2xl bg-[#f7f8fa] border border-[#dfe4ee]`}
        fill="none"
        stroke="#272c38"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={customPath || 'M50 18 L50 62 C50 68 44 70 38 68 M50 62 C50 68 56 70 62 68 M42 74 Q50 78 58 74'} />
      </svg>
    );
  }

  return (
    <div
      className={`${
        large ? 'w-full max-w-[172px] h-[94px]' : 'w-28 h-[70px]'
      } mx-auto rounded-2xl border border-[#dfe4ee] bg-gradient-to-b from-[#fafbfd] to-[#f1f3f8] p-1.5 flex items-center gap-1`}
    >
      {/* Front Anatomical View */}
      <svg viewBox="0 0 100 90" className="w-[56%] h-full" aria-hidden="true">
        <defs>
          <linearGradient id={`ns-${noseId}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#949dad" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#949dad" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={p.shadeL} fill={`url(#ns-${noseId})`} />
        <path d={p.frontBridgeL} stroke="#4e5668" strokeWidth="1.9" strokeOpacity="0.7" fill="none" strokeLinecap="round" />
        <path d={p.frontBridgeR} stroke="#4e5668" strokeWidth="1.4" strokeOpacity="0.42" fill="none" strokeLinecap="round" />
        <path d={p.wingL} stroke="#232834" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={p.wingR} stroke="#232834" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={p.frontTip} stroke="#232834" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d={p.nostrilL} stroke="#1f232c" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <path d={p.nostrilR} stroke="#1f232c" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <ellipse cx="50" cy="60" rx="4.5" ry="2.2" fill="#fff" fillOpacity="0.75" />
      </svg>

      {/* Hairline divider */}
      <div className="w-px h-[72%] bg-[#dde3ee] shrink-0" />

      {/* Side Profile View (makes bridge/tip shape unmistakable!) */}
      <svg viewBox="0 0 54 90" className="w-[44%] h-full" aria-hidden="true">
        <path d={p.profile} stroke="#232834" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={p.profileWing} stroke="#4e5668" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
};

export const FeatureIllustration: React.FC<{
  type: 'eyes' | 'eyebrows' | 'density' | 'smile' | 'nose';
  value: string;
  noseShape?: NoseShape;
  skinToneIndex?: number;
  large?: boolean;
}> = ({ type, value, noseShape, skinToneIndex = 5, large = false }) => {
  const tone = SKIN_TONES[Math.max(0, Math.min(10, skinToneIndex))]?.hex || '#BA906F';

  if (type === 'nose') {
    const key = noseShape?.id || value;
    return <NosePlate noseId={key} customPath={noseShape?.svgPath} large={large} />;
  }

  if (type === 'eyes') {
    const isLarge = value === 'كبيرة';
    const isSmall = value === 'صغيرة';
    const topY = isLarge ? 13 : isSmall ? 26 : 20;
    const botY = isLarge ? 53 : isSmall ? 40 : 46;
    const irisR = isLarge ? 12.2 : isSmall ? 7.2 : 9.6;
    const pupilR = isLarge ? 5.2 : isSmall ? 3.2 : 4.2;
    const xL = isSmall ? 20 : 12;
    const xR = isSmall ? 80 : 88;
    const clipId = `eye-clip-${isLarge ? 'l' : isSmall ? 's' : 'm'}`;
    return (
      <div
        className={`${
          large ? 'w-32 h-[74px]' : 'w-28 h-[64px]'
        } mx-auto rounded-2xl border border-[#dfe4ee] bg-gradient-to-b from-[#fafbfd] to-[#f1f3f8] grid place-items-center p-1`}
      >
        <svg viewBox="0 0 100 66" className="w-full h-full" aria-hidden="true">
          <defs>
            <clipPath id={clipId}>
              <path d={`M${xL} 34 Q50 ${topY - 3} ${xR} 33 Q50 ${botY + 5} ${xL} 34 Z`} />
            </clipPath>
            <radialGradient id={`${clipId}-iris`} cx="45%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#6c7a8d" />
              <stop offset="70%" stopColor="#3c4657" />
              <stop offset="100%" stopColor="#1e2430" />
            </radialGradient>
          </defs>
          {/* Upper crease line */}
          <path
            d={`M${xL + 4} ${topY + 9} Q50 ${topY - 9} ${xR - 4} ${topY + 10}`}
            stroke="#6f7889"
            strokeWidth="1.2"
            strokeOpacity="0.55"
            fill="none"
            strokeLinecap="round"
          />
          {/* Sclera */}
          <path
            d={`M${xL} 34 Q50 ${topY - 3} ${xR} 33 Q50 ${botY + 5} ${xL} 34 Z`}
            fill="#ffffff"
            stroke="#272c38"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Clipped Iris & Pupil */}
          <g clipPath={`url(#${clipId})`}>
            <circle cx="50" cy="33" r={irisR} fill={`url(#${clipId}-iris)`} />
            <circle cx="50" cy="33" r={pupilR} fill="#141820" />
            <circle cx={50 - irisR * 0.34} cy={33 - irisR * 0.32} r={Math.max(1.5, irisR * 0.2)} fill="#fff" fillOpacity="0.92" />
            <circle cx={50 + irisR * 0.28} cy={33 + irisR * 0.26} r={Math.max(0.8, irisR * 0.1)} fill="#fff" fillOpacity="0.45" />
          </g>
          {/* Thickened upper lash line & fine lashes */}
          <path
            d={`M${xL} 34 Q50 ${topY - 3} ${xR} 33`}
            stroke="#1a1f2a"
            strokeWidth={isLarge ? 3.2 : 2.6}
            fill="none"
            strokeLinecap="round"
          />
          <path d={`M${xR - 8} ${topY + 14} L${xR + 2} ${topY + 9}`} stroke="#1a1f2a" strokeWidth="1.2" strokeLinecap="round" />
          <path d={`M${xR - 14} ${topY + 10} L${xR - 6} ${topY + 4}`} stroke="#1a1f2a" strokeWidth="1.1" strokeLinecap="round" />
          <path d={`M${xL + 8} ${topY + 15} L${xL + 1} ${topY + 10}`} stroke="#1a1f2a" strokeWidth="1.0" strokeLinecap="round" />
          {/* Tear duct accent */}
          <path d={`M${xL} 34 Q${xL + 3} 37 ${xL + 7} 35`} stroke="#8d6e63" strokeWidth="1.2" strokeOpacity="0.55" fill="none" />
        </svg>
      </div>
    );
  }

  if (type === 'eyebrows') {
    const isLong = value === 'طويلة';
    const isShort = value === 'قصيرة';
    const xStart = isLong ? 8 : isShort ? 26 : 16;
    const xEnd = isLong ? 92 : isShort ? 74 : 84;
    return (
      <div className="w-28 h-[64px] mx-auto rounded-2xl border border-[#dfe4ee] bg-gradient-to-b from-[#fafbfd] to-[#f1f3f8] grid place-items-center p-1">
        <svg viewBox="0 0 100 62" className="w-full h-full" aria-hidden="true">
          {/* Subtle length guide ticks */}
          <line x1={xStart} y1="10" x2={xStart} y2="33" stroke="#0a63e0" strokeWidth="1.1" strokeDasharray="2 2" strokeOpacity="0.45" />
          <line x1={xEnd} y1="10" x2={xEnd} y2="33" stroke="#0a63e0" strokeWidth="1.1" strokeDasharray="2 2" strokeOpacity="0.45" />
          {/* Feathered brow hairs */}
          {renderBrowHairs(xStart, xEnd, 'medium', 27)}
          {/* Subtle eye reference guide underneath so length relative to eye is unmistakable */}
          <path d="M22 47 Q50 37 78 47 Q50 56 22 47 Z" fill="#fff" fillOpacity="0.7" stroke="#8a94a6" strokeWidth="1.3" />
          <circle cx="50" cy="47" r="4.5" fill="#8a94a6" fillOpacity="0.55" />
        </svg>
      </div>
    );
  }

  if (type === 'density') {
    const mode = value === 'كثيفة' ? 'thick' : value === 'ناعمة' ? 'soft' : 'medium';
    return (
      <div className="w-28 h-[64px] mx-auto rounded-2xl border border-[#dfe4ee] bg-gradient-to-b from-[#fafbfd] to-[#f1f3f8] grid place-items-center p-1">
        <svg viewBox="0 0 100 58" className="w-full h-full" aria-hidden="true">
          {/* Soft graphite undertone shadow for thick brows */}
          {mode === 'thick' && (
            <path d="M14 29 Q48 14 86 27" stroke="#272c38" strokeWidth="7.5" strokeOpacity="0.18" strokeLinecap="round" fill="none" />
          )}
          {mode === 'medium' && (
            <path d="M15 29 Q48 16 85 27" stroke="#272c38" strokeWidth="4.5" strokeOpacity="0.11" strokeLinecap="round" fill="none" />
          )}
          {renderBrowHairs(14, 86, mode, 30)}
          <path d="M24 46 Q50 39 76 46" stroke="#8a94a6" strokeWidth="1.2" strokeOpacity="0.55" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  // smile
  const isStraight = value.includes('مستقيمة');
  const isNeat = value.includes('مرتبة');
  const isBraces = value.includes('تقويم');
  const isNatural = value.includes('طبيعية');
  return (
    <div className="w-28 h-[64px] mx-auto rounded-2xl border border-[#dfe4ee] bg-gradient-to-b from-[#fafbfd] to-[#f1f3f8] grid place-items-center p-1">
      <svg viewBox="0 0 100 62" className="w-full h-full" aria-hidden="true">
        <ellipse cx="50" cy="31" rx="34" ry="22" fill={tone} fillOpacity="0.2" />
        {isStraight ? (
          <>
            <path d="M24 31 Q50 33 76 31" stroke="#3c2f2f" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M29 29 Q43 24 50 26.5 Q57 24 71 29" stroke="#7d5a5a" strokeWidth="1.4" strokeOpacity="0.6" fill="none" strokeLinecap="round" />
            <path d="M33 34 Q50 39 67 34" stroke="#7d5a5a" strokeWidth="1.4" strokeOpacity="0.55" fill="none" strokeLinecap="round" />
          </>
        ) : isNeat || isBraces ? (
          <>
            <path d="M22 25 Q50 47 78 25 Q50 30 22 25 Z" fill="#ffffff" stroke="#3c2f2f" strokeWidth="2.1" strokeLinejoin="round" />
            {isBraces ? (
              <>
                <line x1="29" y1="27" x2="29" y2="34" stroke="#cbd5e1" strokeWidth="1.1" />
                <line x1="39" y1="28" x2="39" y2="37" stroke="#cbd5e1" strokeWidth="1.1" />
                <line x1="50" y1="29" x2="50" y2="38" stroke="#cbd5e1" strokeWidth="1.1" />
                <line x1="61" y1="28" x2="61" y2="37" stroke="#cbd5e1" strokeWidth="1.1" />
                <line x1="71" y1="27" x2="71" y2="34" stroke="#cbd5e1" strokeWidth="1.1" />
                <path d="M26 30.5 Q50 35.5 74 30.5" stroke="#0a63e0" strokeWidth="1.1" fill="none" />
                <rect x="33" y="29.5" width="4" height="3.2" rx="0.6" fill="#94a3b8" />
                <rect x="43" y="31" width="4" height="3.2" rx="0.6" fill="#94a3b8" />
                <rect x="53" y="31" width="4" height="3.2" rx="0.6" fill="#94a3b8" />
                <rect x="63" y="29.5" width="4" height="3.2" rx="0.6" fill="#94a3b8" />
              </>
            ) : (
              <>
                <line x1="33" y1="27.5" x2="33" y2="35" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="41.5" y1="28.5" x2="41.5" y2="37" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="50" y1="29" x2="50" y2="38" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="58.5" y1="28.5" x2="58.5" y2="37" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="67" y1="27.5" x2="67" y2="35" stroke="#cbd5e1" strokeWidth="1.2" />
              </>
            )}
            <path d="M26 24 Q43 19.5 50 22 Q57 19.5 74 24" stroke="#7d5a5a" strokeWidth="1.4" strokeOpacity="0.6" fill="none" strokeLinecap="round" />
            <path d="M32 42 Q50 48 68 42" stroke="#7d5a5a" strokeWidth="1.4" strokeOpacity="0.5" fill="none" strokeLinecap="round" />
          </>
        ) : isNatural ? (
          <>
            <path d="M24 27 Q50 43 76 27" stroke="#3c2f2f" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M28 25.5 Q42 21.5 50 23.5 Q58 21.5 72 25.5" stroke="#7d5a5a" strokeWidth="1.3" strokeOpacity="0.55" fill="none" strokeLinecap="round" />
            <path d="M35 38 Q50 44 65 38" stroke="#7d5a5a" strokeWidth="1.3" strokeOpacity="0.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <path d="M28 29 Q50 41 72 29" stroke="#4e5668" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeDasharray="3 3" />
        )}
      </svg>
    </div>
  );
};
