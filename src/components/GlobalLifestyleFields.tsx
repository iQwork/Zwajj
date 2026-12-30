import React from 'react';
import {
  CHILDREN_TIMING_OPTIONS,
  COMMUNICATION_STYLES,
  CONFLICT_RESOLUTION_STYLES,
  EMOTIONAL_NEEDS_OPTIONS,
  FAMILY_BOUNDARIES,
  FINANCIAL_STYLES,
  GLOBAL_LANGUAGES,
  HEALTH_ACTIVITY_OPTIONS,
  PARENTING_STYLES,
  RELOCATION_OPTIONS,
  SMOKING_OPTIONS,
  SOCIAL_ENERGY_OPTIONS,
} from '../../shared/constants.ts';
import type { GlobalLifestyleProfile } from '../../shared/types.ts';

interface Props {
  value: GlobalLifestyleProfile;
  onChange: (next: GlobalLifestyleProfile) => void;
  maritalStatus?: string;
}

const SELECT_FIELDS: Array<{
  key: Exclude<keyof GlobalLifestyleProfile, 'languages'>;
  label: string;
  options: string[];
}> = [
  { key: 'communicationStyle', label: 'أسلوب التواصل والحوار', options: COMMUNICATION_STYLES },
  { key: 'conflictResolution', label: 'طريقة إدارة الخلافات', options: CONFLICT_RESOLUTION_STYLES },
  { key: 'emotionalNeeds', label: 'الاحتياج العاطفي الأهم', options: EMOTIONAL_NEEDS_OPTIONS },
  { key: 'financialStyle', label: 'أسلوب الإدارة المالية', options: FINANCIAL_STYLES },
  { key: 'familyInvolvement', label: 'العلاقة وحدود الأهل', options: FAMILY_BOUNDARIES },
  { key: 'childrenTiming', label: 'توقيت الأطفال وتخطيط الأسرة', options: CHILDREN_TIMING_OPTIONS },
  { key: 'parentingStyle', label: 'أسلوب تربية الأطفال', options: PARENTING_STYLES },
  { key: 'smokingHabit', label: 'عادة التدخين', options: SMOKING_OPTIONS },
  { key: 'socialEnergy', label: 'الطبع الاجتماعي', options: SOCIAL_ENERGY_OPTIONS },
  { key: 'relocationWillingness', label: 'الانتقال أو الإقامة بالخارج', options: RELOCATION_OPTIONS },
  { key: 'healthActivity', label: 'الصحة والنشاط البدني', options: HEALTH_ACTIVITY_OPTIONS },
];

export const GlobalLifestyleFields: React.FC<Props> = ({ value, onChange, maritalStatus }) => {
  const langs = value.languages || [];
  const isDivorcedFemale = maritalStatus === 'مطلقة';

  const toggleLanguage = (lang: string) => {
    const nextLangs = langs.includes(lang)
      ? langs.filter((l) => l !== lang)
      : [...langs, lang];
    onChange({ ...value, languages: nextLangs });
  };

  return (
    <div className="space-y-5 pt-4 border-t border-[#e7e9ee]">
      <div className="space-y-1">
        <h3 className="text-base font-bold text-[#0b1a45]">
          معايير التوافق العالمية الدقيقة (اختيارية لتعزيز الدقة)
        </h3>
        <p className="text-xs text-[#5f6470] leading-6">
          تساعد هذه الإجابات الخوارزمية على حساب توافق أعمق وشرح الاختلافات بدقة واحترام قبل بدء التعارف.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-3.5">
        {SELECT_FIELDS.map((field) => {
          const opts =
            field.key === 'childrenTiming' && !isDivorcedFemale
              ? field.options.filter((opt) => opt !== 'لدي أطفال وأكتفي بهم')
              : field.options;
          return (
            <label key={field.key} className="space-y-1.5 block">
              <span className="text-xs font-semibold text-[#111318]">{field.label}</span>
              <select
                value={value[field.key] || ''}
                onChange={(e) => onChange({ ...value, [field.key]: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm focus:bg-white focus:border-[#0a63e0] focus:outline-none"
              >
                <option value="">غير محدد</option>
                {opts.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#111318]">اللغات التي تتحدثها</div>
        <div className="flex flex-wrap gap-2">
          {GLOBAL_LANGUAGES.map((lang) => {
            const active = langs.includes(lang);
            return (
              <button
                key={lang}
                type="button"
                onClick={() => toggleLanguage(lang)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                    : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318] hover:border-[#0a63e0]/40'
                }`}
              >
                {lang}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
