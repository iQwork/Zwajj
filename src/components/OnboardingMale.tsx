import React, { useState } from 'react';
import {
  ACCEPTS_CHILDREN_OPTIONS,
  CHILDREN_CUSTODY_OPTIONS,
  DEFAULT_NOSE_SHAPES,
  DEFAULT_PRIORITIES_MALE,
  DRESS_PREFERENCES,
  EDUCATION_LEVELS,
  ETHNICITY_OPTIONS,
  FEMALE_EDU_WORK_PREFS,
  HOBBIES,
  HOUSING_TYPE_OPTIONS,
  INCOME_STABILITY_OPTIONS,
  IRAQI_GOVERNORATES,
  LINEAGE_OPTIONS,
  LINEAGE_PREFERENCES,
  MAKEUP_PREFERENCES,
  MARITAL_STATUS_MALE,
  MARRIAGE_READINESS_OPTIONS,
  NO_INCOME_OPTION,
  NO_PHOTOS_QUOTE,
  OCCUPATIONS_MALE,
  OPTIONAL_SECTS_BY_RELIGION,
  RELIGIONS,
  RELIGIOSITY_PARTNER,
  RELIGIOSITY_SELF,
  SKIN_TONES,
  hasPriorMarriage,
  isShiaSect,
} from '../../shared/constants.ts';
import type { PlatformSettings, UserProfile } from '../../shared/types.ts';
import { getNoIncomeLockUntil, setNoIncomeLock } from '../lib/incomeLock.ts';
import { BrandLogo, FeatureIllustration } from './Avatars.tsx';
import { GlobalLifestyleFields } from './GlobalLifestyleFields.tsx';
import { NoIncomeLockModal } from './NoIncomeLockModal.tsx';
import { PriorityRanker } from './PriorityRanker.tsx';
import { SkinToneSlider } from './SkinToneSlider.tsx';

interface Props {
  initialProfile: UserProfile;
  settings: Partial<PlatformSettings>;
  isEditing?: boolean;
  onSave: (profile: UserProfile) => Promise<void>;
  onCancel?: () => void;
}

const STAGES = [
  'المعلومات الأساسية',
  'المعلومات الشخصية',
  'الهوايات والاهتمامات',
  'نظرتك إلى المرأة',
  'مواصفات شريكة الحياة',
  'الملامح (اختيارية)',
  'الحياة الزوجية',
  'تفضيلات الزوجة',
];

export const OnboardingMale: React.FC<Props> = ({
  initialProfile,
  settings,
  isEditing = false,
  onSave,
  onCancel,
}) => {
  const [stage, setStage] = useState(0);
  const [profile, setProfile] = useState<UserProfile>(() => ({
    ...initialProfile,
    maleDetails: initialProfile.maleDetails || {
      ownsCar: null,
      carType: '',
      housing: 'لم أحدد بعد',
      travelAttitude: 'أحبها باعتدال',
      travelCustom: '',
      quickTempered: 'نادراً',
      conflictStyle: 'حوار هادئ',
      conflictCustom: '',
      acceptsWifeWork: 'وفق الاتفاق بين الطرفين',
      acceptsWifeWorkCustom: '',
      viewOnWomen: '',
      extraNote: '',
    },
    preferences: {
      ...initialProfile.preferences,
      priorities:
        initialProfile.preferences.priorities?.length > 0
          ? initialProfile.preferences.priorities
          : DEFAULT_PRIORITIES_MALE,
    },
  }));
  const [skinFilterEnabled, setSkinFilterEnabled] = useState(
    Boolean(initialProfile.preferences.preferredSkinToneRange)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [incomeLockUntil, setIncomeLockUntil] = useState<number | null>(null);

  const governorates = settings.governorates?.length ? settings.governorates : IRAQI_GOVERNORATES;
  const religions = settings.religions?.length ? settings.religions : RELIGIONS;
  const educations = settings.educationLevels?.length ? settings.educationLevels : EDUCATION_LEVELS;
  const noseShapes = settings.noseShapes?.length ? settings.noseShapes : DEFAULT_NOSE_SHAPES;
  const md = profile.maleDetails!;

  const updateMale = (patch: Partial<NonNullable<UserProfile['maleDetails']>>) =>
    setProfile((prev) => ({ ...prev, maleDetails: { ...prev.maleDetails!, ...patch } }));

  const updatePrefs = (patch: Partial<UserProfile['preferences']>) =>
    setProfile((prev) => ({ ...prev, preferences: { ...prev.preferences, ...patch } }));

  const updateFeatures = (patch: Partial<UserProfile['features']>) =>
    setProfile((prev) => ({ ...prev, features: { ...prev.features, ...patch } }));

  const toggleMulti = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const handleSubmit = async () => {
    const locked = getNoIncomeLockUntil();
    if (locked) {
      setIncomeLockUntil(locked);
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSave({
        ...profile,
        preferences: {
          ...profile.preferences,
          preferredSkinToneRange: skinFilterEnabled
            ? profile.preferences.preferredSkinToneRange || [0, 10]
            : null,
        },
      });
    } catch (err: any) {
      setError(err.message || 'تعذر حفظ الملف الشخصي.');
    } finally {
      setSaving(false);
    }
  };

  const next = () => {
    const locked = getNoIncomeLockUntil();
    if (locked) {
      setIncomeLockUntil(locked);
      return;
    }
    setError('');
    if (stage === 0 && (profile.age < 18 || profile.displayName.trim().length < 2)) {
      setError('يجب أن لا يقل العمر عن 18 سنة وأن يكون الاسم صحيحاً.');
      return;
    }
    if (stage < STAGES.length - 1) {
      setStage((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      void handleSubmit();
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f6f7f9] py-4 px-3">
      <div className="w-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo logoUrl={settings.logoUrl} size={34} />
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-[#111318] truncate">
                {isEditing ? 'تعديل ملفك الشخصي' : 'إعداد ملف الرجل'}
              </h1>
              <p className="text-[11px] text-[#5f6470] truncate">
                المرحلة {stage + 1} من {STAGES.length} · {STAGES[stage]}
              </p>
            </div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-full text-sm text-[#5f6470] hover:bg-white cursor-pointer"
            >
              إلغاء
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="h-2 bg-[#e7e9ee] rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-[#0a63e0] transition-all duration-300"
            style={{ width: `${((stage + 1) / STAGES.length) * 100}%` }}
          />
        </div>

        {/* Stage Quick Jump Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-3 mb-4">
          {STAGES.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setStage(i)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                stage === i
                  ? 'bg-[#0b1a45] text-white'
                  : i < stage
                  ? 'bg-[#eef4fd] text-[#0a63e0]'
                  : 'bg-white text-[#5f6470] border border-[#e7e9ee]'
              }`}
            >
              {i + 1}. {label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-[24px] border border-[#e7e9ee] p-4 space-y-5 mithaq-enter" key={stage}>
          <h2 className="text-xl font-bold text-[#111318]">{STAGES[stage]}</h2>

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm">
              {error}
            </div>
          )}

          {/* Stage 1: Basic Info */}
          {stage === 0 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-sm font-medium">الاسم أو الاسم المستعار</span>
                <input
                  type="text"
                  value={profile.displayName}
                  onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">العمر الحالي</span>
                <input
                  type="number"
                  min={18}
                  max={99}
                  value={profile.age}
                  onChange={(e) => setProfile({ ...profile, age: Number(e.target.value) })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] tabular-nums"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">تاريخ الميلاد</span>
                <input
                  type="date"
                  value={profile.birthDate}
                  onChange={(e) => setProfile({ ...profile, birthDate: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">المحافظة</span>
                <select
                  value={profile.governorate}
                  onChange={(e) => setProfile({ ...profile, governorate: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {governorates.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">الحالة الاجتماعية</span>
                <select
                  value={profile.maritalStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setProfile({
                      ...profile,
                      maritalStatus: nextStatus,
                      ...(hasPriorMarriage(nextStatus)
                        ? {}
                        : { hasChildren: null, childrenCount: null, childrenCustody: '' }),
                    });
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {MARITAL_STATUS_MALE.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>

              {hasPriorMarriage(profile.maritalStatus) && (
                <div className="sm:col-span-2 p-4 rounded-2xl bg-[#fff7ed] border border-[#fed7aa] space-y-3">
                  <div className="text-sm font-semibold text-[#9a3412]">الأولاد (للشفافية والوضوح)</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { val: true, label: 'نعم، لدي أولاد' },
                      { val: false, label: 'لا يوجد أولاد' },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        onClick={() =>
                          setProfile({
                            ...profile,
                            hasChildren: opt.val,
                            childrenCount: opt.val ? profile.childrenCount || 1 : null,
                            childrenCustody: opt.val ? profile.childrenCustody || '' : '',
                          })
                        }
                        className={`py-2.5 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                          profile.hasChildren === opt.val
                            ? 'bg-[#0b1a45] border-[#0b1a45] text-white'
                            : 'bg-white border-[#fed7aa] text-[#111318]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {profile.hasChildren === true && (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="text-xs font-medium text-[#9a3412]">عدد الأولاد</span>
                        <input
                          type="number"
                          min={1}
                          max={15}
                          value={profile.childrenCount ?? 1}
                          onChange={(e) =>
                            setProfile({
                              ...profile,
                              childrenCount: Math.max(1, Math.min(15, Number(e.target.value) || 1)),
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#fed7aa] text-sm tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs font-medium text-[#9a3412]">وضع الحضانة / السكن</span>
                        <select
                          value={profile.childrenCustody || ''}
                          onChange={(e) => setProfile({ ...profile, childrenCustody: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#fed7aa] text-sm"
                        >
                          <option value="">اختر...</option>
                          {CHILDREN_CUSTODY_OPTIONS.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              )}

              <label className="space-y-1.5">
                <span className="text-sm font-medium">التحصيل الدراسي</span>
                <select
                  value={profile.education}
                  onChange={(e) => setProfile({ ...profile, education: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {educations.map((ed) => (
                    <option key={ed} value={ed}>{ed}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">العمل الحالي</span>
                <select
                  value={profile.occupation}
                  onChange={(e) => setProfile({ ...profile, occupation: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {OCCUPATIONS_MALE.map((oc) => (
                    <option key={oc} value={oc}>{oc}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">الاستعداد للزواج الحقيقي بعد الموافقة</span>
                <select
                  value={profile.marriageReadiness || ''}
                  onChange={(e) => setProfile({ ...profile, marriageReadiness: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  <option value="">اختر (اختياري)...</option>
                  {MARRIAGE_READINESS_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">وضع السكن الحالي (اختياري)</span>
                <select
                  value={profile.housingType || ''}
                  onChange={(e) => setProfile({ ...profile, housingType: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  <option value="">غير محدد</option>
                  {HOUSING_TYPE_OPTIONS.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">الاستقرار المادي (اختياري)</span>
                <select
                  value={profile.incomeStability || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === NO_INCOME_OPTION) {
                      const until = setNoIncomeLock();
                      setProfile({ ...profile, incomeStability: val });
                      setIncomeLockUntil(until);
                      return;
                    }
                    setProfile({ ...profile, incomeStability: val });
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  <option value="">غير محدد</option>
                  {INCOME_STABILITY_OPTIONS.map((inc) => (
                    <option key={inc} value={inc}>{inc}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">القومية (اختياري)</span>
                <select
                  value={profile.ethnicity || ''}
                  onChange={(e) => setProfile({ ...profile, ethnicity: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  <option value="">غير محدد</option>
                  {ETHNICITY_OPTIONS.map((eth) => (
                    <option key={eth} value={eth}>{eth}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {/* Stage 2: Personal Info */}
          {stage === 1 && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">الطول (سم)</span>
                  <input
                    type="number"
                    min={120}
                    max={230}
                    value={profile.heightCm}
                    onChange={(e) => setProfile({ ...profile, heightCm: Number(e.target.value) })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] tabular-nums"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">الوزن (كغم) — اختياري</span>
                  <input
                    type="number"
                    min={30}
                    max={220}
                    value={profile.weightKg ?? ''}
                    placeholder="اختياري"
                    onChange={(e) => setProfile({ ...profile, weightKg: e.target.value ? Number(e.target.value) : null })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] tabular-nums"
                  />
                </label>
              </div>
              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">الالتزام الديني</span>
                <select
                  value={profile.religiosity}
                  onChange={(e) => setProfile({ ...profile, religiosity: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {RELIGIOSITY_SELF.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">الديانة</span>
                <select
                  value={profile.religion}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      religion: e.target.value,
                      sect: 'أفضل عدم التحديد',
                      lineage: '',
                      hideLineage: false,
                      preferences: { ...profile.preferences, lineagePreference: 'لا يهمني (الكل)' },
                    })
                  }
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {religions.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <p className="text-xs text-[#5f6470]">لا تفترض المنصة أي مذهب تلقائياً من الديانة.</p>
              </label>
              {OPTIONAL_SECTS_BY_RELIGION[profile.religion] && (
                <label className="space-y-1.5 block">
                  <span className="text-sm font-medium">المذهب (اختياري تماماً وبموافقتك)</span>
                  <select
                    value={profile.sect}
                    onChange={(e) => {
                      const nextSect = e.target.value;
                      const shia = isShiaSect(nextSect);
                      setProfile({
                        ...profile,
                        sect: nextSect,
                        lineage: shia ? profile.lineage : '',
                        hideLineage: shia ? profile.hideLineage : false,
                        preferences: shia
                          ? profile.preferences
                          : { ...profile.preferences, lineagePreference: 'لا يهمني (الكل)' },
                      });
                    }}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                  >
                    {OPTIONAL_SECTS_BY_RELIGION[profile.religion].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
              {isShiaSect(profile.sect) && (
                <div className="p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] space-y-3">
                  <div className="text-sm font-semibold text-[#111318]">النسب (سادة أو عوام — خاص بالمذهب الشيعي)</div>
                  <div className="grid grid-cols-3 gap-2">
                    {LINEAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setProfile({ ...profile, lineage: opt })}
                        className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          profile.lineage === opt
                            ? 'bg-[#0b1a45] border-[#0b1a45] text-white'
                            : 'bg-white border-[#e7e9ee] text-[#111318] hover:border-[#0a63e0]/40'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#5f6470] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(profile.hideLineage)}
                      onChange={(e) => setProfile({ ...profile, hideLineage: e.target.checked })}
                      className="w-4 h-4 accent-[#0a63e0]"
                    />
                    <span>إخفاء النسب عن الآخرين في البطاقة العامة (يبقى محفوظاً لحساب التوافق فقط)</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Stage 3: Hobbies */}
          {stage === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-[#5f6470]">اختر الهوايات والاهتمامات الأقرب إلى طبيعتك (يمكن اختيار أكثر من خيار):</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {HOBBIES.map((h) => {
                  const active = profile.hobbies.includes(h);
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setProfile({ ...profile, hobbies: toggleMulti(profile.hobbies, h) })}
                      className={`py-3 px-4 rounded-2xl text-sm font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                          : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318] hover:border-[#0a63e0]/40'
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stage 4: View on Women */}
          {stage === 3 && (
            <div className="space-y-3">
              <label className="block font-semibold text-base text-[#111318]">
                شلون تنظر للمرأة وشلون تشوف مكانتها بحياتك الزوجية؟
              </label>
              <p className="text-xs text-[#5f6470]">اكتب إجابتك بحرية وصدق، فهذه الكلمات تعكس نضجك الفكري أكثر من أي رقم.</p>
              <textarea
                rows={6}
                maxLength={1000}
                value={md.viewOnWomen}
                onChange={(e) => updateMale({ viewOnWomen: e.target.value })}
                placeholder="اكتب نظرتك ومفهومك للشراكة الزوجية والاحترام المتبادل..."
                className="w-full p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] leading-8 focus:bg-white focus:border-[#0a63e0] focus:outline-none"
              />
              <div className="text-xs text-[#5f6470] text-left tabular-nums">{md.viewOnWomen.length}/1000</div>
            </div>
          )}

          {/* Stage 5: Desired Partner Specs + Priority Ranker */}
          {stage === 4 && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">العمر المطلوب (من)</span>
                  <input
                    type="number"
                    min={18}
                    max={99}
                    value={profile.preferences.ageMin}
                    onChange={(e) => updatePrefs({ ageMin: Number(e.target.value) })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] tabular-nums"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">العمر المطلوب (إلى)</span>
                  <input
                    type="number"
                    min={profile.preferences.ageMin}
                    max={99}
                    value={profile.preferences.ageMax}
                    onChange={(e) => updatePrefs({ ageMax: Number(e.target.value) })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] tabular-nums"
                  />
                </label>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">الالتزام الديني المطلوب</span>
                <select
                  value={profile.preferences.religiosity}
                  onChange={(e) => updatePrefs({ religiosity: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {RELIGIOSITY_PARTNER.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>

              {isShiaSect(profile.sect) && (
                <div className="space-y-2">
                  <div className="text-sm font-medium">تفضيل النسب في شريكة الحياة (خاص بالمذهب الشيعي)</div>
                  <div className="grid grid-cols-3 gap-2">
                    {LINEAGE_PREFERENCES.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updatePrefs({ lineagePreference: opt })}
                        className={`py-2.5 px-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                          (profile.preferences.lineagePreference || 'لا يهمني (الكل)') === opt
                            ? 'bg-[#0b1a45] border-[#0b1a45] text-white'
                            : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-sm font-medium">الموقف من وجود أولاد لدى الشريكة (للمطلقات/الأرامل)</div>
                <div className="grid sm:grid-cols-3 gap-2">
                  {ACCEPTS_CHILDREN_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => updatePrefs({ acceptsPartnerWithChildren: opt })}
                      className={`py-2.5 px-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                        (profile.preferences.acceptsPartnerWithChildren || '') === opt
                          ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                          : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-medium">الطول المطلوب</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'any', label: 'لا يهم' },
                    { id: '150-160', label: '150 - 160 سم' },
                    { id: '160-175', label: '160 - 175 سم' },
                    { id: '175+', label: '175 سم فأكثر' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePrefs({ heightRange: opt.id })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                        profile.preferences.heightRange === opt.id
                          ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                          : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-medium">التحصيل الدراسي والعمل المطلوب (متعدد)</div>
                <div className="grid grid-cols-2 gap-2">
                  {FEMALE_EDU_WORK_PREFS.map((opt) => {
                    const active = profile.preferences.educationWorkOptions.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          updatePrefs({
                            educationWorkOptions: toggleMulti(profile.preferences.educationWorkOptions, opt),
                          })
                        }
                        className={`py-2.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                          active
                            ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                            : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Skin Tone Visual Slider */}
              <div className="space-y-3 pt-2 border-t border-[#e7e9ee]">
                <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skinFilterEnabled}
                    onChange={(e) => {
                      setSkinFilterEnabled(e.target.checked);
                      if (e.target.checked && !profile.preferences.preferredSkinToneRange) {
                        updatePrefs({ preferredSkinToneRange: [3, 8] });
                      }
                    }}
                    className="w-4 h-4 accent-[#0a63e0]"
                  />
                  <span>تحديد نطاق تفضيلي اختياري للون البشرة</span>
                </label>
                {skinFilterEnabled && (
                  <div className="space-y-3">
                    <SkinToneSlider
                      label="بداية النطاق المفضّل"
                      value={profile.preferences.preferredSkinToneRange?.[0] ?? 3}
                      onChange={(idx) =>
                        updatePrefs({
                          preferredSkinToneRange: [idx, Math.max(idx, profile.preferences.preferredSkinToneRange?.[1] ?? 8)],
                        })
                      }
                    />
                    <SkinToneSlider
                      label="نهاية النطاق المفضّل"
                      value={profile.preferences.preferredSkinToneRange?.[1] ?? 8}
                      onChange={(idx) =>
                        updatePrefs({
                          preferredSkinToneRange: [Math.min(idx, profile.preferences.preferredSkinToneRange?.[0] ?? 3), idx],
                        })
                      }
                    />
                    <p className="text-xs text-[#5f6470]">
                      النطاق المختار: من {SKIN_TONES[profile.preferences.preferredSkinToneRange?.[0] ?? 3].label} إلى {SKIN_TONES[profile.preferences.preferredSkinToneRange?.[1] ?? 8].label}
                    </p>
                  </div>
                )}
              </div>

              {/* Priority Ranking */}
              <div className="pt-4 border-t border-[#e7e9ee] space-y-3">
                <h3 className="font-bold text-base text-[#111318]">ترتيب أولويات المواصفات المطلوبة</h3>
                <PriorityRanker
                  items={profile.preferences.priorities}
                  onChange={(priorities) => updatePrefs({ priorities })}
                />
              </div>
            </div>
          )}

          {/* Stage 6: Opt-in Neutral Facial Features */}
          {stage === 5 && (
            <div className="space-y-6">
              <div className="p-4 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa] text-sm text-[#0b1a45] leading-7">
                هذه البيانات لا تظهر مباشرة للطرف الثاني إلا بعد موافقتك على زر <strong>«مهتم بمعرفة الملامح؟»</strong> (أو إذا فعّلت إتاحتها أدناه).
              </div>

              <p className="text-xs text-[#5f6470] bg-[#f6f7f9] border border-[#e7e9ee] rounded-2xl px-4 py-3 leading-6">
                اختر أقرب رسم توضيحي لكل ملمح بدقة — جميع الرسومات موحدة ومحايدة مع عرض أمامي وجانبي للأنف، ودون نشر أي صورة شخصية.
              </p>

              {/* Eyes */}
              <div className="space-y-2">
                <div className="text-sm font-semibold">شكل العيون</div>
                <div className="grid grid-cols-3 gap-2.5">
                  {['كبيرة', 'متوسطة', 'صغيرة'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateFeatures({ eyeShape: v })}
                      className={`p-3 rounded-2xl border text-center cursor-pointer transition-colors ${
                        profile.features.eyeShape === v ? 'bg-[#eef4fd] border-[#0a63e0]' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                      }`}
                    >
                      <FeatureIllustration type="eyes" value={v} />
                      <div className="text-xs font-medium mt-1.5">{v}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Eyebrow length */}
              <div className="space-y-2">
                <div className="text-sm font-semibold">شكل الحواجب</div>
                <div className="grid grid-cols-3 gap-2.5">
                  {['طويلة', 'متوسطة', 'قصيرة'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateFeatures({ eyebrowLength: v })}
                      className={`p-3 rounded-2xl border text-center cursor-pointer ${
                        profile.features.eyebrowLength === v ? 'bg-[#eef4fd] border-[#0a63e0]' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                      }`}
                    >
                      <FeatureIllustration type="eyebrows" value={v} />
                      <div className="text-xs font-medium mt-1.5">{v}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Eyebrow density */}
              <div className="space-y-2">
                <div className="text-sm font-semibold">كثافة الحواجب</div>
                <div className="grid grid-cols-3 gap-2.5">
                  {['كثيفة', 'متوسطة', 'ناعمة'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateFeatures({ eyebrowDensity: v })}
                      className={`p-3 rounded-2xl border text-center cursor-pointer ${
                        profile.features.eyebrowDensity === v ? 'bg-[#eef4fd] border-[#0a63e0]' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                      }`}
                    >
                      <FeatureIllustration type="density" value={v} />
                      <div className="text-xs font-medium mt-1.5">{v}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Nose shapes (dual front + profile anatomical plates) */}
              <div className="space-y-2">
                <div className="text-sm font-semibold">شكل الأنف (عرض أمامي وجانبي موحّد)</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {noseShapes.map((ns) => (
                    <button
                      key={ns.id}
                      type="button"
                      onClick={() => updateFeatures({ noseShapeId: ns.id })}
                      className={`p-3 rounded-2xl border text-center cursor-pointer transition-all ${
                        profile.features.noseShapeId === ns.id ? 'bg-[#eef4fd] border-[#0a63e0] shadow-sm' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                      }`}
                    >
                      <FeatureIllustration type="nose" value={ns.id} noseShape={ns} large />
                      <div className="text-xs font-medium mt-2">{ns.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Smile */}
              <div className="space-y-2">
                <div className="text-sm font-semibold">الابتسامة والأسنان</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {['ابتسامة مستقيمة', 'ابتسامة طبيعية', 'أسنان مرتبة', 'تحتاج إلى تقويم', 'أخرى'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateFeatures({ smileType: v })}
                      className={`p-3 rounded-2xl border text-center cursor-pointer ${
                        profile.features.smileType === v ? 'bg-[#eef4fd] border-[#0a63e0]' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                      }`}
                    >
                      <FeatureIllustration type="smile" value={v} skinToneIndex={profile.features.skinToneIndex} />
                      <div className="text-xs font-medium mt-1.5">{v}</div>
                    </button>
                  ))}
                </div>
              </div>

              <SkinToneSlider
                label="لون البشرة (اختياري)"
                value={profile.features.skinToneIndex}
                onChange={(idx) => updateFeatures({ skinToneIndex: idx })}
              />

              <label className="flex items-center gap-3 p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={profile.features.allowDirectView}
                  onChange={(e) => updateFeatures({ allowDirectView: e.target.checked })}
                  className="w-4 h-4 accent-[#0a63e0]"
                />
                <span>إتاحة وصف الملامح مباشرة لمن تتوافق معي (بدلاً من طلب الموافقة في كل مرة)</span>
              </label>

              <p className="text-center text-sm font-medium text-[#0b1a45] pt-2 leading-7">
                {NO_PHOTOS_QUOTE}
              </p>
            </div>
          )}

          {/* Stage 7: Married Life */}
          {stage === 6 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="text-sm font-medium">هل تمتلك سيارة خاصة؟</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { val: true, label: 'نعم' },
                    { val: false, label: 'لا' },
                  ].map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => updateMale({ ownsCar: opt.val })}
                      className={`py-3 rounded-2xl border text-sm font-medium cursor-pointer ${
                        md.ownsCar === opt.val ? 'bg-[#0a63e0] border-[#0a63e0] text-white' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {md.ownsCar === true && (
                  <input
                    type="text"
                    placeholder="نوع السيارة (اختياري)"
                    value={md.carType}
                    onChange={(e) => updateMale({ carType: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] mt-2"
                  />
                )}
              </div>

              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">السكن بعد الزواج</span>
                <select
                  value={md.housing}
                  onChange={(e) => updateMale({ housing: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {['السكن مع الأهل', 'السكن المستقل', 'السكن في بيت مستقل مستقبلاً', 'لم أحدد بعد'].map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">كيف تنظر إلى السفر والمطاعم والطلعات؟</span>
                <select
                  value={md.travelAttitude}
                  onChange={(e) => updateMale({ travelAttitude: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {['أعتبرها جزءاً من الحياة الزوجية', 'أحبها باعتدال', 'أراها مصاريف غير ضرورية', 'أريد كتابة رأيي الخاص'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                {md.travelAttitude === 'أريد كتابة رأيي الخاص' && (
                  <input
                    type="text"
                    placeholder="اكتب رأيك الخاص..."
                    value={md.travelCustom}
                    onChange={(e) => updateMale({ travelCustom: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] mt-2"
                  />
                )}
              </label>

              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">هل أنت سريع الغضب؟</span>
                <select
                  value={md.quickTempered}
                  onChange={(e) => updateMale({ quickTempered: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {['نعم', 'أحياناً', 'نادراً', 'لا'].map((q) => (
                    <option key={q} value={q}>{q}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">كيف تتعامل مع الخلافات الزوجية؟</span>
                <select
                  value={md.conflictStyle}
                  onChange={(e) => updateMale({ conflictStyle: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {['حوار هادئ', 'أحتاج وقتاً حتى أهدأ', 'أفضل حل المشكلة فوراً', 'أريد كتابة إجابتي'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {md.conflictStyle === 'أريد كتابة إجابتي' && (
                  <input
                    type="text"
                    placeholder="اكتب إجابتك..."
                    value={md.conflictCustom}
                    onChange={(e) => updateMale({ conflictCustom: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] mt-2"
                  />
                )}
              </label>

              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">هل تقبل عمل الزوجة؟</span>
                <select
                  value={md.acceptsWifeWork}
                  onChange={(e) => updateMale({ acceptsWifeWork: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  {['نعم', 'لا', 'وفق الاتفاق بين الطرفين', 'أخرى'].map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
                {md.acceptsWifeWork === 'أخرى' && (
                  <input
                    type="text"
                    placeholder="وضّح رأيك..."
                    value={md.acceptsWifeWorkCustom}
                    onChange={(e) => updateMale({ acceptsWifeWorkCustom: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] mt-2"
                  />
                )}
              </label>

              <GlobalLifestyleFields
                value={profile.globalLifestyle || {}}
                maritalStatus={profile.maritalStatus}
                onChange={(globalLifestyle) => setProfile({ ...profile, globalLifestyle })}
              />

              <label className="space-y-1.5 block">
                <span className="text-sm font-medium">اكتب أي معلومة تحب الطرف الثاني يعرفها عنك</span>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={md.extraNote}
                  onChange={(e) => updateMale({ extraNote: e.target.value })}
                  className="w-full p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] leading-7"
                />
              </label>
            </div>
          )}

          {/* Stage 8: Wife Preferences (Respectful Framing) */}
          {stage === 7 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold block">من أي محافظة تريد أن تكون الزوجة؟</label>
                <select
                  value={profile.preferences.governorateScope}
                  onChange={(e) => updatePrefs({ governorateScope: e.target.value as any })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]"
                >
                  <option value="same">محافظتي فقط ({profile.governorate})</option>
                  <option value="neighboring">محافظتي والمحافظات المجاورة</option>
                  <option value="all">جميع محافظات العراق</option>
                  <option value="specific">محافظات محددة أختارها</option>
                </select>
                {profile.preferences.governorateScope === 'specific' && (
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    {governorates.map((g) => {
                      const active = profile.preferences.specificGovernorates.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() =>
                            updatePrefs({
                              specificGovernorates: toggleMulti(profile.preferences.specificGovernorates, g),
                            })
                          }
                          className={`py-2 px-2 rounded-xl text-xs border cursor-pointer ${
                            active ? 'bg-[#0a63e0] text-white border-[#0a63e0]' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2.5 p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]">
                <div className="font-semibold text-sm text-[#111318]">تفضيل اللباس (حسب بيئتكم وعادات الأسرة)</div>
                <p className="text-xs text-[#5f6470] leading-6">
                  كل بيئة أسرية لها عاداتها وتفضيلاتها المحترمة. شنو الذي تفضله في شريكة حياتك؟
                </p>
                <div className="grid gap-2 pt-1">
                  {DRESS_PREFERENCES.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => updatePrefs({ dressPreference: opt })}
                      className={`text-right px-4 py-3 rounded-xl text-sm border cursor-pointer transition-colors ${
                        profile.preferences.dressPreference === opt
                          ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                          : 'bg-white border-[#e7e9ee] text-[#111318]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]">
                <div className="font-semibold text-sm text-[#111318]">تفضيل المكياج خارج المنزل</div>
                <div className="grid gap-2">
                  {MAKEUP_PREFERENCES.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => updatePrefs({ makeupPreference: opt })}
                      className={`text-right px-4 py-3 rounded-xl text-sm border cursor-pointer transition-colors ${
                        profile.preferences.makeupPreference === opt
                          ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                          : 'bg-white border-[#e7e9ee] text-[#111318]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#5f6470] pt-1">
                  ملاحظة: هذه تفضيلات تساعد في معرفة التوافق البيئي وليست أوامر أو شروطاً مفروضة على الطرف الآخر.
                </p>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between gap-2.5 pt-4 border-t border-[#e7e9ee]">
            <button
              type="button"
              disabled={stage === 0}
              onClick={() => setStage((s) => Math.max(0, s - 1))}
              className="mithaq-icon-btn px-5 py-3 rounded-full bg-[#f6f7f9] text-[#111318] text-sm font-medium disabled:opacity-35 cursor-pointer shrink-0"
            >
              السابق
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={next}
              className="mithaq-btn-primary flex-1 px-5 py-3 rounded-full bg-[#0a63e0] text-white text-sm font-semibold hover:bg-[#0852ba] disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? 'جاري الحفظ...'
                : stage === STAGES.length - 1
                ? isEditing
                  ? 'حفظ التعديلات'
                  : 'حفظ والمتابعة للميثاق'
                : 'المرحلة التالية'}
            </button>
          </div>
        </div>
      </div>
      {incomeLockUntil && (
        <NoIncomeLockModal
          lockUntil={incomeLockUntil}
          onClose={() => setIncomeLockUntil(null)}
        />
      )}
    </div>
  );
};
