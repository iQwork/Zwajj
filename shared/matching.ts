import { EDUCATION_LEVELS, NEIGHBORING_GOVERNORATES } from './constants.ts';
import type { CompatibilityResult, MatchingWeights, UserProfile } from './types.ts';

const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(n)));

function educationIndex(level: string): number {
  const idx = EDUCATION_LEVELS.indexOf(level);
  return idx === -1 ? 3 : idx;
}

function heightMatchesRange(heightCm: number, range?: string, minCm?: number, maxCm?: number): boolean {
  if (minCm && maxCm) {
    return heightCm >= minCm && heightCm <= maxCm;
  }
  if (!range || range === 'any') return true;
  if (range === '150-160') return heightCm >= 150 && heightCm <= 160;
  if (range === '160-175') return heightCm >= 160 && heightCm <= 175;
  if (range === '175+') return heightCm >= 175;
  return true;
}

function priorityMultiplier(profile: UserProfile, key: string): number {
  const item = profile.preferences.priorities.find((p) => p.key === key);
  if (!item) return 1.0;
  const total = Math.max(1, profile.preferences.priorities.length);
  // Rank 1 gets highest multiplier (1.75), last gets ~0.7
  const normalized = (total - item.rank) / Math.max(1, total - 1);
  return 0.7 + normalized * 1.05;
}

function isMandatory(profile: UserProfile, key: string): boolean {
  return !!profile.preferences.priorities.find((p) => p.key === key && p.mandatory);
}

function governorateCompatible(a: UserProfile, b: UserProfile): number {
  if (a.governorate === b.governorate) return 100;
  const scope = a.preferences.governorateScope;
  if (scope === 'all') return 88;
  if (scope === 'neighboring') {
    const neighbors = NEIGHBORING_GOVERNORATES[a.governorate] || [];
    return neighbors.includes(b.governorate) ? 85 : 30;
  }
  if (scope === 'specific') {
    return a.preferences.specificGovernorates.includes(b.governorate) ? 95 : 20;
  }
  // 'same' only
  return 20;
}

function religiosityScore(pref: string, actual: string): number {
  if (!pref || pref.includes('غير مهم') || actual === 'أفضل عدم الإجابة') return 85;
  if (pref === actual) return 100;
  const map: Record<string, number> = {
    'ملتزم جداً': 3,
    'ملتزمة جداً': 3,
    'ملتزم': 2,
    'ملتزمة': 2,
    'التزام متوسط': 1,
    'نوعاً ما': 1,
  };
  const p = map[pref];
  const a = map[actual];
  if (p === undefined || a === undefined) return 75;
  const diff = Math.abs(p - a);
  if (diff === 0) return 100;
  if (diff === 1) return 78;
  return 40;
}

function directionalScore(
  viewer: UserProfile,
  target: UserProfile,
  weights: MatchingWeights
): {
  basic: number;
  personal: number;
  intellectual: number;
  lifestyle: number;
  physicalOptional: number | null;
  total: number;
  mandatoryFailed: string[];
} {
  const mandatoryFailed: string[] = [];

  // ----- Level 1: Basic & Mandatory Criteria -----
  const basicParts: Array<{ score: number; weight: number }> = [];

  // Age check
  const ageOk = target.age >= viewer.preferences.ageMin && target.age <= viewer.preferences.ageMax;
  const ageDist = target.age < viewer.preferences.ageMin
    ? viewer.preferences.ageMin - target.age
    : target.age > viewer.preferences.ageMax
    ? target.age - viewer.preferences.ageMax
    : 0;
  const ageScore = ageOk ? 100 : Math.max(15, 100 - ageDist * 14);
  if (!ageOk) mandatoryFailed.push(`العمر المطلوب لدى ${viewer.displayName} خارج النطاق المحدد`);
  basicParts.push({ score: ageScore, weight: 2.0 });

  // Governorate check
  const govScore = governorateCompatible(viewer, target);
  if (govScore <= 25 && isMandatory(viewer, 'governorate')) {
    mandatoryFailed.push(`تفضيل المحافظة غير متحقق`);
  }
  basicParts.push({ score: govScore, weight: 1.5 * priorityMultiplier(viewer, 'governorate') });

  // Marital status
  const allowedMarital = viewer.preferences.maritalStatuses || [];
  const maritalOk = allowedMarital.length === 0 || allowedMarital.includes(target.maritalStatus);
  basicParts.push({ score: maritalOk ? 100 : 35, weight: 1.2 });

  // Religion (only if required by viewer)
  let relScore = 90;
  if (viewer.preferences.religion && viewer.preferences.religion !== 'غير محدد' && viewer.preferences.religion !== 'أفضل عدم الإجابة') {
    if (target.religion === 'أفضل عدم الإجابة') {
      relScore = 70;
    } else if (viewer.preferences.religion === target.religion) {
      relScore = 100;
    } else {
      relScore = 15;
      mandatoryFailed.push('اختلاف في الديانة المطلوبة');
    }
  }
  basicParts.push({ score: relScore, weight: 1.6 });

  const basic = clamp(
    basicParts.reduce((s, p) => s + p.score * p.weight, 0) /
      basicParts.reduce((s, p) => s + p.weight, 0)
  );

  // ----- Level 2: Personal Compatibility -----
  const personalParts: Array<{ score: number; weight: number }> = [];

  // Education & occupation
  const eduDiff = Math.abs(educationIndex(viewer.education) - educationIndex(target.education));
  let eduScore = Math.max(45, 100 - eduDiff * 14);
  if (viewer.preferences.educationWorkOptions?.length) {
    const matchedOption = viewer.preferences.educationWorkOptions.some(
      (opt) => target.education.includes(opt) || target.occupation.includes(opt) || opt.includes(target.education)
    );
    if (matchedOption) eduScore = Math.min(100, eduScore + 18);
  }
  personalParts.push({ score: eduScore, weight: 1.4 * priorityMultiplier(viewer, 'education') });

  // Height
  const hOk = heightMatchesRange(
    target.heightCm,
    viewer.preferences.heightRange,
    viewer.preferences.heightMinCm,
    viewer.preferences.heightMaxCm
  );
  personalParts.push({ score: hOk ? 100 : 55, weight: 0.9 * priorityMultiplier(viewer, 'height') });

  // Shared hobbies
  const sharedHobbies = viewer.hobbies.filter((h) => target.hobbies.includes(h));
  const hobbyRatio = viewer.hobbies.length > 0 ? sharedHobbies.length / Math.min(4, viewer.hobbies.length) : 0.7;
  const hobbyScore = Math.min(100, 40 + hobbyRatio * 60);
  personalParts.push({ score: hobbyScore, weight: 1.2 * priorityMultiplier(viewer, 'hobbies') });

  // Religiosity
  const religScore = religiosityScore(viewer.preferences.religiosity, target.religiosity);
  if (religScore <= 45 && isMandatory(viewer, 'religiosity')) {
    mandatoryFailed.push('تفاوت في مستوى الالتزام الديني المطلوب');
  }
  personalParts.push({ score: religScore, weight: 1.8 * priorityMultiplier(viewer, 'religiosity') });

  const personal = clamp(
    personalParts.reduce((s, p) => s + p.score * p.weight, 0) /
      personalParts.reduce((s, p) => s + p.weight, 0)
  );

  // ----- Level 3: Intellectual & Social & Lifestyle -----
  const male = viewer.gender === 'male' ? viewer : target;
  const female = viewer.gender === 'female' ? viewer : target;

  // Housing alignment
  let housingScore = 80;
  if (male.maleDetails?.housing && female.femaleDetails?.prefersIndependentHousing) {
    const mh = male.maleDetails.housing;
    const fh = female.femaleDetails.prefersIndependentHousing;
    if (fh === 'حسب الظروف' || mh === 'لم أحدد بعد') housingScore = 82;
    else if (fh === 'نعم' && mh.includes('مستقل') && !mh.includes('مستقبلاً')) housingScore = 100;
    else if (fh === 'نعم' && mh.includes('مستقبلاً')) housingScore = 76;
    else if (fh === 'نعم' && mh.includes('الأهل')) housingScore = 38;
    else if (fh === 'لا' && mh.includes('الأهل')) housingScore = 95;
    else housingScore = 78;
  }

  // Work after marriage alignment
  let workScore = 82;
  if (male.maleDetails?.acceptsWifeWork && female.femaleDetails?.prefersWorkingAfterMarriage) {
    const mw = male.maleDetails.acceptsWifeWork;
    const fw = female.femaleDetails.prefersWorkingAfterMarriage;
    if (mw.includes('الاتفاق') || fw === 'حسب الاتفاق') workScore = 88;
    else if (mw === 'نعم' && fw === 'نعم') workScore = 100;
    else if (mw === 'لا' && fw === 'لا') workScore = 100;
    else if ((mw === 'لا' && fw === 'نعم') || (mw === 'نعم' && fw === 'لا')) workScore = 35;
  }

  // Travel & outings alignment
  let travelScore = 82;
  if (male.maleDetails?.travelAttitude && female.femaleDetails?.prefersTravel) {
    const mt = male.maleDetails.travelAttitude;
    const ft = female.femaleDetails.prefersTravel;
    if (mt.includes('جزءاً') && ft === 'نعم') travelScore = 100;
    else if (mt.includes('باعتدال') && (ft === 'أحياناً' || ft === 'نعم')) travelScore = 92;
    else if (mt.includes('غير ضرورية') && ft.includes('الهادئة')) travelScore = 94;
    else if (mt.includes('غير ضرورية') && ft === 'نعم') travelScore = 36;
    else travelScore = 72;
  }

  // Temperament / communication
  let conflictScore = 82;
  if (male.maleDetails?.conflictStyle) {
    if (male.maleDetails.conflictStyle.includes('حوار هادئ')) conflictScore = 96;
    else if (male.maleDetails.conflictStyle.includes('أحتاج وقتاً')) conflictScore = 82;
    else if (male.maleDetails.conflictStyle.includes('فوراً')) conflictScore = 78;
  }
  if (male.maleDetails?.quickTempered === 'نعم') conflictScore -= 18;
  if (male.maleDetails?.quickTempered === 'لا') conflictScore += 4;
  conflictScore = clamp(conflictScore);

  // Free-text mindset alignment (shared Arabic keywords, respectful heuristic)
  const textA = `${male.maleDetails?.viewOnWomen || ''} ${male.maleDetails?.extraNote || ''}`;
  const textB = `${female.femaleDetails?.viewOnMarriage || ''} ${female.femaleDetails?.marriageFoundation || ''} ${female.femaleDetails?.mindset || ''}`;
  const valueKeywords = ['احترام', 'تفاهم', 'مودة', 'رحمة', 'صدق', 'حوار', 'ثقة', 'أمان', 'هدوء', 'مسؤولية', 'تعاون', 'استقرار', 'صبر', 'عائلة'];
  let sharedValues = 0;
  for (const kw of valueKeywords) {
    if (textA.includes(kw) && textB.includes(kw)) sharedValues++;
  }
  const intellectualTextScore = Math.min(100, 68 + sharedValues * 8);

  const intellectual = clamp(
    (intellectualTextScore * 1.4 +
      conflictScore * 1.2 +
      religScore * 1.1) / 3.7
  );

  const lifestyle = clamp(
    (housingScore * priorityMultiplier(viewer, 'housing') +
      workScore * priorityMultiplier(viewer, 'work_after_marriage') +
      travelScore) / (priorityMultiplier(viewer, 'housing') + priorityMultiplier(viewer, 'work_after_marriage') + 1)
  );

  // ----- Level 4: Optional Physical Preference (strictly non-judgmental) -----
  let physicalOptional: number | null = null;
  if (viewer.preferences.preferredSkinToneRange) {
    const [minTone, maxTone] = viewer.preferences.preferredSkinToneRange;
    const tTone = target.features.skinToneIndex;
    if (tTone >= minTone && tTone <= maxTone) physicalOptional = 100;
    else {
      const dist = Math.min(Math.abs(tTone - minTone), Math.abs(tTone - maxTone));
      physicalOptional = Math.max(50, 100 - dist * 10);
    }
  }

  // Weighted total using admin-managed weights
  const wSum =
    weights.basic +
    weights.personal +
    weights.intellectual +
    weights.lifestyle +
    (physicalOptional !== null ? weights.physicalOptional : 0);

  let weighted =
    (basic * weights.basic +
      personal * weights.personal +
      intellectual * weights.intellectual +
      lifestyle * weights.lifestyle +
      (physicalOptional !== null ? physicalOptional * weights.physicalOptional : 0)) /
    Math.max(1, wSum);

  // Penalize if mandatory criteria failed so score never falsely shows full compatibility
  if (mandatoryFailed.length > 0) {
    weighted = Math.min(weighted, Math.max(35, 68 - mandatoryFailed.length * 10));
  }

  return {
    basic,
    personal,
    intellectual,
    lifestyle,
    physicalOptional,
    total: clamp(weighted),
    mandatoryFailed,
  };
}

export function computeMutualCompatibility(
  viewer: UserProfile,
  target: UserProfile,
  weights: MatchingWeights
): CompatibilityResult {
  const ab = directionalScore(viewer, target, weights);
  const ba = directionalScore(target, viewer, weights);

  const mandatoryIssues = Array.from(new Set([...ab.mandatoryFailed, ...ba.mandatoryFailed]));
  const meetsMandatory = mandatoryIssues.length === 0;

  // Mutual harmonic-biased mean so both sides MUST fit each other
  const rawMutual = (ab.total + ba.total) / 2;
  const minSide = Math.min(ab.total, ba.total);
  let overall = rawMutual * 0.65 + minSide * 0.35;
  if (!meetsMandatory) {
    overall = Math.min(overall, 69);
  }

  const reasons: string[] = [];
  const differences: string[] = [];

  if (viewer.governorate === target.governorate) {
    reasons.push(`تتفقان في المحافظة (${viewer.governorate}).`);
  } else if (governorateCompatible(viewer, target) >= 85 && governorateCompatible(target, viewer) >= 85) {
    reasons.push(`المحافظتان متوافقتان جغرافياً وفق تفضيلاتكما.`);
  } else {
    differences.push(`اختلاف في المحافظة (${viewer.governorate} / ${target.governorate}).`);
  }

  const male = viewer.gender === 'male' ? viewer : target;
  const female = viewer.gender === 'female' ? viewer : target;

  if (male.maleDetails?.housing && female.femaleDetails?.prefersIndependentHousing) {
    const mh = male.maleDetails.housing;
    const fh = female.femaleDetails.prefersIndependentHousing;
    if ((fh === 'نعم' && mh.includes('مستقل')) || (fh === 'لا' && mh.includes('الأهل')) || fh === 'حسب الظروف') {
      reasons.push('تتفقان في النظرة إلى السكن بعد الزواج.');
    } else {
      differences.push('يوجد اختلاف في تفضيلات السكن بعد الزواج.');
    }
  }

  if (male.maleDetails?.acceptsWifeWork && female.femaleDetails?.prefersWorkingAfterMarriage) {
    const mw = male.maleDetails.acceptsWifeWork;
    const fw = female.femaleDetails.prefersWorkingAfterMarriage;
    if ((mw === 'نعم' && fw === 'نعم') || (mw === 'لا' && fw === 'لا') || mw.includes('الاتفاق') || fw === 'حسب الاتفاق') {
      reasons.push('توافق واضح حول العمل بعد الزواج.');
    } else {
      differences.push('يوجد اختلاف في تفضيلات العمل بعد الزواج.');
    }
  }

  const sharedHobbies = viewer.hobbies.filter((h) => target.hobbies.includes(h));
  if (sharedHobbies.length > 0) {
    reasons.push(`لديكما اهتمامات مشتركة: ${sharedHobbies.slice(0, 3).join('، ')}.`);
  }

  if (viewer.religion && viewer.religion !== 'أفضل عدم الإجابة' && viewer.religion === target.religion) {
    reasons.push(`تتفقان في المرجعية الدينية (${viewer.religion}).`);
  }

  if (Math.abs(educationIndex(viewer.education) - educationIndex(target.education)) <= 1) {
    reasons.push('تقارب في المستوى التعليمي.');
  }

  if (male.maleDetails?.conflictStyle?.includes('حوار هادئ')) {
    reasons.push('أسلوب التواصل المقترح يعتمد على الحوار الهادئ.');
  }

  return {
    overall: clamp(overall),
    intellectual: clamp((ab.intellectual + ba.intellectual) / 2),
    social: clamp((ab.basic + ba.basic) / 2),
    lifestyle: clamp((ab.lifestyle + ba.lifestyle) / 2),
    specs: clamp((ab.personal + ba.personal) / 2),
    physicalOptional:
      ab.physicalOptional !== null || ba.physicalOptional !== null
        ? clamp(((ab.physicalOptional ?? 80) + (ba.physicalOptional ?? 80)) / 2)
        : null,
    meetsMandatory,
    mandatoryIssues,
    reasons,
    differences,
    aToB: ab.total,
    bToA: ba.total,
  };
}
