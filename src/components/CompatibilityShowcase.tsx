import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { CompatibilityResult } from '../../shared/types.ts';

interface MiniRingProps {
  score: number;
  meetsMandatory?: boolean;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Compact Apple-style animated radial compatibility ring for cards & layered stack.
 */
export const CompatibilityRingMini: React.FC<MiniRingProps> = ({
  score,
  meetsMandatory = true,
  size = 52,
  strokeWidth = 5,
  className = '',
}) => {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safeScore / 100) * circumference;

  const toneColor = !meetsMandatory
    ? '#d97706'
    : safeScore >= 80
      ? '#0a63e0'
      : safeScore >= 60
        ? '#0ea5e9'
        : '#64748b';

  const trackColor = !meetsMandatory ? '#fef3c7' : '#e8eef8';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      aria-label={`نسبة التوافق ${safeScore}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={toneColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            ['--ring-circumference' as string]: circumference,
            ['--ring-offset' as string]: offset,
          }}
          className="mithaq-apple-ring"
        />
      </svg>
      <span
        className="absolute inset-0 flex flex-col items-center justify-center leading-none tabular-nums"
        style={{ color: toneColor }}
      >
        <span className={size >= 50 ? 'text-[13px] font-extrabold' : 'text-[11px] font-extrabold'}>
          {safeScore}%
        </span>
      </span>
    </div>
  );
};

interface ShowcaseProps {
  compatibility: CompatibilityResult;
  partnerName?: string;
}

type SegmentTab = 'all' | 'match' | 'diff';

/**
 * Apple-inspired animated compatibility & differences breakdown.
 * Pure CSS + lightweight SVG + eased JS count-up (60fps, reduced-motion aware).
 */
export const CompatibilityShowcase: React.FC<ShowcaseProps> = ({
  compatibility: c,
  partnerName,
}) => {
  const [segment, setSegment] = useState<SegmentTab>('all');
  const [animatedOverall, setAnimatedOverall] = useState(0);
  const [mounted, setMounted] = useState(false);

  const targetOverall = Math.max(0, Math.min(100, Math.round(c.overall)));
  const diffsCount = c.detailedDifferences?.length ?? c.differences.length;

  useEffect(() => {
    setMounted(false);
    const raf1 = requestAnimationFrame(() => setMounted(true));

    let rafId = 0;
    const duration = 900;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Apple ease-out-expo feel
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setAnimatedOverall(Math.round(targetOverall * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(rafId);
    };
  }, [targetOverall]);

  const ringSize = 136;
  const stroke = 11;
  const radius = (ringSize - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = mounted
    ? circumference - (targetOverall / 100) * circumference
    : circumference;

  const gradId = !c.meetsMandatory
    ? 'mithaqRingAmber'
    : targetOverall >= 78
      ? 'mithaqRingBlue'
      : 'mithaqRingCyan';

  const verdictLabel = !c.meetsMandatory
    ? 'يوجد شرط أساسي يحتاج مراجعة'
    : targetOverall >= 85
      ? 'توافق استثنائي متوازن'
      : targetOverall >= 72
        ? 'انسجام قوي ومبشّر'
        : targetOverall >= 58
          ? 'توافق متوسط قابل للحوار'
          : 'تباين ملحوظ في الأولويات';

  const verdictColor = !c.meetsMandatory
    ? 'text-[#b45309]'
    : targetOverall >= 72
      ? 'text-[#0a63e0]'
      : 'text-[#475569]';

  const pillars =
    c.pillars && c.pillars.length > 0
      ? c.pillars
      : [
          { key: 'intellectual', label: 'التوافق الفكري', score: c.intellectual, summary: '' },
          { key: 'social', label: 'التوافق الاجتماعي', score: c.social, summary: '' },
          { key: 'lifestyle', label: 'نمط الحياة', score: c.lifestyle, summary: '' },
          { key: 'specs', label: 'المواصفات الأساسية', score: c.specs, summary: '' },
        ];

  const activeSegmentIndex = segment === 'all' ? 0 : segment === 'match' ? 1 : 2;

  return (
    <section
      className="relative overflow-hidden rounded-[32px] border border-[#dce4f2] bg-gradient-to-b from-[#f8fbff] via-white to-[#f6f8fc] p-5 sm:p-6 shadow-[0_18px_48px_-28px_rgba(10,99,224,0.28)] space-y-6"
      dir="rtl"
    >
      {/* Subtle Ambient Aura */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-20 -left-16 w-64 h-64 rounded-full blur-3xl opacity-35 ${
          c.meetsMandatory ? 'bg-[#35b6ff]' : 'bg-[#fbbf24]'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-12 w-60 h-60 rounded-full blur-3xl opacity-20 bg-[#0a63e0]"
      />

      {/* Top Title */}
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#0a63e0] uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>تحليل التوافق الذكي</span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold text-[#0b1a45] mt-0.5 tracking-tight">
            {partnerName ? `بينك وبين ${partnerName}` : 'مؤشر الانسجام الثنائي'}
          </h3>
        </div>
        {c.lineageMatch === 'exact' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef4fd] border border-[#cfe0fa] text-[#0a63e0] text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>توافق تام بالنسب</span>
          </span>
        )}
        {c.lineageMatch === 'mismatch' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff7ed] border border-[#fed7aa] text-[#c2410c] text-[11px] font-bold">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>تباين بالنسب</span>
          </span>
        )}
      </div>

      {/* Hero Activity Ring + Mutual Balance */}
      <div className="relative flex flex-col sm:flex-row items-center gap-6 bg-white/80 backdrop-blur-xl border border-white rounded-[28px] p-5 shadow-[0_8px_28px_-16px_rgba(11,26,69,0.16)]">
        <div className="relative shrink-0 flex items-center justify-center">
          <svg
            width={ringSize}
            height={ringSize}
            viewBox={`0 0 ${ringSize} ${ringSize}`}
            className="-rotate-90 drop-shadow-[0_6px_14px_rgba(10,99,224,0.18)]"
          >
            <defs>
              <linearGradient id="mithaqRingBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0a63e0" />
                <stop offset="55%" stopColor="#2592f7" />
                <stop offset="100%" stopColor="#35b6ff" />
              </linearGradient>
              <linearGradient id="mithaqRingCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0284c7" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
              <linearGradient id="mithaqRingAmber" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            {/* Outer subtle halo track */}
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              stroke={c.meetsMandatory ? '#e6eefb' : '#fef3c7'}
              strokeWidth={stroke}
            />
            {/* Secondary inner delicate ring representing mutual harmony */}
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius - 13}
              fill="none"
              stroke="#eef2f6"
              strokeWidth={4}
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius - 13}
              fill="none"
              stroke={c.meetsMandatory ? '#35b6ff' : '#fbbf24'}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * (radius - 13)}
              strokeDashoffset={
                mounted
                  ? 2 * Math.PI * (radius - 13) * (1 - Math.min(c.aToB, c.bToA) / 100)
                  : 2 * Math.PI * (radius - 13)
              }
              style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1) 120ms' }}
              opacity={0.75}
            />
            {/* Primary animated ring */}
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 950ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[34px] font-black tracking-tight text-[#0b1a45] tabular-nums leading-none">
              {animatedOverall}
              <span className="text-base font-bold text-[#0a63e0]">%</span>
            </span>
            <span className="text-[10px] font-semibold text-[#5f6470] mt-1">التوافق الكلي</span>
          </div>
        </div>

        {/* Right Balance Metrics */}
        <div className="flex-1 w-full space-y-3.5">
          <div>
            <div className={`text-sm font-extrabold ${verdictColor}`}>{verdictLabel}</div>
            <p className="text-[11px] text-[#5f6470] mt-0.5 leading-5">
              يُحسب المؤشر من الطرفين معاً وفق الأولويات والقيم المشتركة، وهو أداة مساعدة للحوار الجاد.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111318]">مناسبتك للطرف الآخر</span>
                <span className="font-extrabold text-[#0a63e0] tabular-nums">{c.aToB}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#edf1f7] overflow-hidden">
                <div
                  className="mithaq-bar-fill h-full rounded-full bg-gradient-to-l from-[#0a63e0] to-[#35b6ff]"
                  style={{ width: mounted ? `${Math.max(4, c.aToB)}%` : '0%' }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111318]">مناسبة الطرف الآخر لك</span>
                <span className="font-extrabold text-[#0284c7] tabular-nums">{c.bToA}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#edf1f7] overflow-hidden">
                <div
                  className="mithaq-bar-fill h-full rounded-full bg-gradient-to-l from-[#0284c7] to-[#38bdf8]"
                  style={{
                    width: mounted ? `${Math.max(4, c.bToA)}%` : '0%',
                    transitionDelay: '120ms',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mandatory Issue Warning */}
      {!c.meetsMandatory && (
        <div className="relative flex items-start gap-3 p-4 rounded-2xl bg-[#fffbeb]/95 border border-[#fcd34d] text-[#92400e] text-xs leading-6">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-[#d97706]" />
          <div>
            <div className="font-extrabold text-[13px] mb-0.5">تنبيه مهم في الشروط الأساسية</div>
            <p>
              لم يتحقق شرط إلزامي واحد أو أكثر: <strong>{c.mandatoryIssues.join('، ')}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Apple-style Sliding Segmented Control */}
      <div className="relative">
        <div className="relative grid grid-cols-3 p-1 rounded-2xl bg-[#eaedf3]/90 border border-[#dfe5ee] backdrop-blur">
          <div
            aria-hidden="true"
            className="absolute top-1 bottom-1 w-[calc(33.333%-2.66px)] rounded-xl bg-white shadow-[0_3px_10px_rgba(11,26,69,0.09)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              right: '4px',
              transform: `translateX(${-activeSegmentIndex * 100}%)`,
            }}
          />
          {[
            { id: 'all' as const, label: 'نظرة شاملة' },
            { id: 'match' as const, label: `التوافق (${c.reasons.length})` },
            { id: 'diff' as const, label: `الاختلافات (${diffsCount})` },
          ].map((tab) => {
            const active = segment === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSegment(tab.id)}
                className={`relative z-10 py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                  active ? 'text-[#0b1a45]' : 'text-[#5f6470] hover:text-[#111318]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Pillars Bento Grid (Shown in All) */}
      {segment === 'all' && (
        <div key="pillars" className="mithaq-enter grid sm:grid-cols-2 gap-3">
          {pillars.map((pillar, idx) => {
            const score = Math.max(0, Math.min(100, Math.round(pillar.score)));
            const barGrad =
              score >= 80
                ? 'from-[#0a63e0] to-[#35b6ff]'
                : score >= 62
                  ? 'from-[#0284c7] to-[#38bdf8]'
                  : 'from-[#d97706] to-[#fbbf24]';
            const scoreColor =
              score >= 80 ? 'text-[#0a63e0]' : score >= 62 ? 'text-[#0284c7]' : 'text-[#b45309]';
            return (
              <div
                key={pillar.key}
                className="group p-4 rounded-2xl bg-white/95 border border-[#e7ebf2] hover:border-[#cfe0fa] transition-all duration-300 shadow-[0_6px_18px_-14px_rgba(11,26,69,0.14)] space-y-2.5"
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[#0b1a45]">{pillar.label}</span>
                  <span className={`text-sm font-black tabular-nums ${scoreColor}`}>{score}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#eef1f6] overflow-hidden">
                  <div
                    className={`mithaq-bar-fill h-full rounded-full bg-gradient-to-l ${barGrad}`}
                    style={{
                      width: mounted ? `${Math.max(4, score)}%` : '0%',
                      transitionDelay: `${idx * 70}ms`,
                    }}
                  />
                </div>
                {pillar.summary && (
                  <p className="text-[11px] text-[#5f6470] leading-5">{pillar.summary}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Harmony / Reasons Cards */}
      {(segment === 'all' || segment === 'match') && (
        <div key="match" className="mithaq-enter space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#15803d]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>أبرز نقاط الانسجام والتقارب</span>
          </div>
          <div className="p-4 rounded-[24px] bg-gradient-to-bl from-[#f0fdf4] to-white border border-[#bbf7d0] space-y-2">
            {c.reasons.length > 0 ? (
              c.reasons.map((r, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[#1f2937] leading-6"
                >
                  <span className="w-5 h-5 rounded-full bg-[#dcfce7] text-[#15803d] grid place-items-center shrink-0 mt-0.5">
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </span>
                  <span>{r}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#5f6470] leading-6">
                تزداد دقة إبراز نقاط الانسجام كلما أكمل الطرفان تفاصيل القيم وأسلوب الحياة.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Detailed Differences Cards */}
      {(segment === 'all' || segment === 'diff') && (
        <div key="diff" className="mithaq-enter space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0b1a45]">
              <ArrowLeftRight className="w-4 h-4 text-[#d97706] shrink-0" />
              <span>تفاصيل الاختلافات وخارطة الحوار</span>
            </div>
            {diffsCount > 0 && (
              <span className="text-[11px] font-bold text-[#b45309] tabular-nums">
                {diffsCount} نقطة
              </span>
            )}
          </div>

          {c.detailedDifferences && c.detailedDifferences.length > 0 ? (
            <div className="space-y-3">
              {c.detailedDifferences.map((diff, idx) => {
                const sev =
                  diff.severity === 'high'
                    ? {
                        border: 'border-[#fecaca]',
                        bg: 'from-[#fff5f5] to-white',
                        dot: 'bg-[#ef4444]',
                        text: 'text-[#b91c1c]',
                        label: 'فرق مهم يستحق قراراً واضحاً',
                      }
                    : diff.severity === 'medium'
                      ? {
                          border: 'border-[#fde68a]',
                          bg: 'from-[#fffbeb] to-white',
                          dot: 'bg-[#f59e0b]',
                          text: 'text-[#b45309]',
                          label: 'قابل للتفاهم والاتفاق',
                        }
                      : {
                          border: 'border-[#e2e8f0]',
                          bg: 'from-[#f8fafc] to-white',
                          dot: 'bg-[#64748b]',
                          text: 'text-[#475569]',
                          label: 'تفصيل يومي بسيط',
                        };
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-[24px] bg-gradient-to-bl ${sev.bg} border ${sev.border} space-y-3 text-xs leading-6 shadow-[0_6px_18px_-14px_rgba(17,19,24,0.12)]`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-extrabold text-[#111318]">
                        {diff.category}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${sev.text}`}>
                        <span className={`w-2 h-2 rounded-full ${sev.dot}`} />
                        <span>{sev.label}</span>
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-2xl bg-white border border-[#e7ebf2]">
                        <div className="text-[10px] font-semibold text-[#5f6470]">إجابتك / تفضيلك</div>
                        <div className="font-bold text-[#0b1a45] mt-0.5">{diff.yours}</div>
                      </div>
                      <div className="p-3 rounded-2xl bg-white border border-[#e7ebf2]">
                        <div className="text-[10px] font-semibold text-[#5f6470]">إجابة الطرف الآخر</div>
                        <div className="font-bold text-[#111318] mt-0.5">{diff.theirs}</div>
                      </div>
                    </div>

                    <div className="text-[#383c47]">
                      <strong className="text-[#111318]">الأثر المتوقع: </strong>
                      {diff.impact}
                    </div>
                    <div className="p-3 rounded-2xl bg-[#eef4fd]/90 border border-[#d6e5fb] text-[#0b1a45]">
                      <strong className="text-[#0a63e0]">نصيحة للحوار: </strong>
                      {diff.advice}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : c.differences.length > 0 ? (
            <div className="p-4 rounded-[24px] bg-white border border-[#fde68a] text-xs leading-6 space-y-1.5">
              {c.differences.map((d, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d97706] mt-2 shrink-0" />
                  <span>{d}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-[24px] bg-[#f0fdf4] border border-[#bbf7d0] text-xs font-medium text-[#15803d] leading-6">
              لا توجد اختلافات جوهرية مسجلة بناءً على البيانات المتاحة حالياً.
            </div>
          )}
        </div>
      )}
    </section>
  );
};
