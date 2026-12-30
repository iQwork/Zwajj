import { EDUCATION_LEVELS, NEIGHBORING_GOVERNORATES, isShiaSect } from './constants.ts';
import type {
  CompatibilityDifferenceDetail,
  CompatibilityPillar,
  CompatibilityResult,
  MatchingWeights,
  UserProfile,
} from './types.ts';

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
  const normalized = (total - item.rank) / Math.max(1, total - 1);
  const level = item.priorityLevel ?? (item.mandatory ? 'essential' : 'preferred');
  const levelBoost = level === 'essential' ? 1.3 : level === 'secondary' ? 1.0 : 0.78;
  return (0.75 + normalized * 0.75) * levelBoost;
}

function isMandatory(profile: UserProfile, key: string): boolean {
  return !!profile.preferences.priorities.find(
    (p) => p.key === key && (p.priorityLevel ? p.priorityLevel === 'essential' : p.mandatory)
  );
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

function isLineageRelevant(a: UserProfile, b: UserProfile): boolean {
  return isShiaSect(a.sect) || isShiaSect(b.sect);
}

function lineageScoreForViewer(
  viewer: UserProfile,
  target: UserProfile
): { score: number; state: 'exact' | 'flexible' | 'mismatch'; note?: string } {
  // Lineage (سادة / عوام) applies ONLY when Shia sect is selected
  if (!isShiaSect(viewer.sect) || !isShiaSect(target.sect)) {
    return { score: 94, state: 'flexible' };
  }
  const pref = viewer.preferences.lineagePreference || '';
  const targetLineage = target.lineage || '';
  if (!pref || pref.includes('لا يهمني') || pref === 'الكل') {
    return { score: 92, state: 'flexible' };
  }
  if (!targetLineage || targetLineage === 'أفضل عدم الإجابة') {
    return { score: 62, state: 'flexible', note: 'لم يُفصح الطرف الآخر عن النسب' };
  }
  const wantsSada = pref.includes('سادة');
  const wantsAwam = pref.includes('عوام');
  if (wantsSada && targetLineage === 'سادة') return { score: 100, state: 'exact' };
  if (wantsAwam && targetLineage === 'عوام') return { score: 100, state: 'exact' };
  return { score: 25, state: 'mismatch', note: `تفضيل النسب (${pref}) غير مطابق (${targetLineage})` };
}

function childrenAcceptanceScore(viewer: UserProfile, target: UserProfile): number {
  if (!target.hasChildren) return 100;
  const pref = viewer.preferences.acceptsPartnerWithChildren || '';
  if (!pref || pref.includes('لا أمانع')) return 95;
  if (pref.includes('حسب')) return 72;
  if (pref.includes('بدون')) return 28;
  return 80;
}

function smokingCompat(a?: string, b?: string): number {
  if (!a || !b) return 84;
  if (a === b) return 100;
  const nonA = a.includes('غير مدخن');
  const nonB = b.includes('غير مدخن');
  const regA = a.includes('بانتظام');
  const regB = b.includes('بانتظام');
  if ((nonA && regB) || (nonB && regA)) return 32;
  if ((nonA && (b.includes('خفيف') || b.includes('إقلاع'))) || (nonB && (a.includes('خفيف') || a.includes('إقلاع')))) return 64;
  return 80;
}

function pairSimilarity(a?: string, b?: string, flexWords: string[] = ['مرن', 'حسب', 'متوازن']): number {
  if (!a || !b) return 82;
  if (a === b) return 100;
  if (flexWords.some((w) => a.includes(w) || b.includes(w))) return 84;
  return 58;
}

function computeGlobalLifestyleAxes(a: UserProfile, b: UserProfile) {
  const ga = a.globalLifestyle || {};
  const gb = b.globalLifestyle || {};

  const comm = pairSimilarity(ga.communicationStyle, gb.communicationStyle, ['متوازن', 'مرن']);
  const conflict = pairSimilarity(ga.conflictResolution, gb.conflictResolution, ['مرونة', 'تريّث']);
  const finance = pairSimilarity(ga.financialStyle, gb.financialStyle, ['متوازن']);
  const family = pairSimilarity(ga.familyInvolvement, gb.familyInvolvement, ['حسب', 'دافئة']);
  const children = pairSimilarity(ga.childrenTiming, gb.childrenTiming, ['حسب']);
  const parenting = pairSimilarity(ga.parentingStyle, gb.parentingStyle, ['حسب', 'مرونة']);
  const smoking = smokingCompat(ga.smokingHabit, gb.smokingHabit);
  const social = pairSimilarity(ga.socialEnergy, gb.socialEnergy, ['متوازن']);
  const relocation = pairSimilarity(ga.relocationWillingness, gb.relocationWillingness, ['حسب', 'داخل العراق']);
  const emotional = pairSimilarity(ga.emotionalNeeds, gb.emotionalNeeds);
  const health = pairSimilarity(ga.healthActivity, gb.healthActivity, ['مشترك', 'خفيف']);

  const langsA = ga.languages || [];
  const langsB = gb.languages || [];
  const sharedLangs = langsA.filter((l) => langsB.includes(l));
  const langScore = langsA.length === 0 || langsB.length === 0 ? 85 : Math.min(100, 60 + sharedLangs.length * 20);

  return {
    comm,
    conflict,
    finance,
    family,
    children,
    parenting,
    smoking,
    social,
    relocation,
    emotional,
    health,
    langScore,
    sharedLangs,
    communicationAvg: clamp((comm * 1.2 + conflict * 1.2 + emotional) / 3.4),
    familyFinanceAvg: clamp((finance * 1.2 + family * 1.1 + children * 1.3 + parenting * 0.9) / 4.5),
    habitsAvg: clamp((smoking * 1.35 + social * 0.95 + relocation * 1.05 + health * 0.75 + langScore * 0.5) / 4.6),
  };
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
  lineageResult: { score: number; state: 'exact' | 'flexible' | 'mismatch' };
  axes: ReturnType<typeof computeGlobalLifestyleAxes>;
} {
  const mandatoryFailed: string[] = [];
  const axes = computeGlobalLifestyleAxes(viewer, target);

  // ----- Level 1: Basic & Mandatory Criteria -----
  const basicParts: Array<{ score: number; weight: number }> = [];

  const ageOk = target.age >= viewer.preferences.ageMin && target.age <= viewer.preferences.ageMax;
  const ageDist = target.age < viewer.preferences.ageMin
    ? viewer.preferences.ageMin - target.age
    : target.age > viewer.preferences.ageMax
    ? target.age - viewer.preferences.ageMax
    : 0;
  const ageScore = ageOk ? 100 : Math.max(15, 100 - ageDist * 14);
  if (!ageOk) mandatoryFailed.push(`العمر المطلوب لدى ${viewer.displayName} خارج النطاق المحدد`);
  basicParts.push({ score: ageScore, weight: 2.0 });

  const govScore = governorateCompatible(viewer, target);
  if (govScore <= 25 && isMandatory(viewer, 'governorate')) {
    mandatoryFailed.push(`تفضيل المحافظة غير متحقق`);
  }
  basicParts.push({ score: govScore, weight: 1.45 * priorityMultiplier(viewer, 'governorate') });

  const allowedMarital = viewer.preferences.maritalStatuses || [];
  const maritalOk = allowedMarital.length === 0 || allowedMarital.includes(target.maritalStatus);
  basicParts.push({ score: maritalOk ? 100 : 35, weight: 1.2 });

  let relScore = 90;
  if (viewer.preferences.religion && viewer.preferences.religion !== 'غير محدد' && viewer.preferences.religion !== 'أفضل عدم الإجابة') {
    if (target.religion === 'أفضل عدم الإجابة') relScore = 70;
    else if (viewer.preferences.religion === target.religion) relScore = 100;
    else {
      relScore = 15;
      mandatoryFailed.push('اختلاف في الديانة المطلوبة');
    }
  }
  basicParts.push({ score: relScore, weight: 1.55 });

  // Lineage (سادة / عوام) — gated strictly to Shia sect
  const lineageResult = lineageScoreForViewer(viewer, target);
  if (isLineageRelevant(viewer, target) && lineageResult.state === 'mismatch' && isMandatory(viewer, 'lineage')) {
    mandatoryFailed.push(`تفضيل النسب غير متحقق لدى ${viewer.displayName}`);
  }
  if (isShiaSect(viewer.sect) && isShiaSect(target.sect)) {
    basicParts.push({
      score: lineageResult.score,
      weight: 1.3 * priorityMultiplier(viewer, 'lineage'),
    });
  }

  // Existing children acceptance check
  const childAccept = childrenAcceptanceScore(viewer, target);
  if (target.hasChildren && childAccept <= 35) {
    mandatoryFailed.push(`${viewer.displayName} يفضّل شريكاً بدون أولاد`);
  }
  basicParts.push({ score: childAccept, weight: target.hasChildren ? 1.45 : 0.4 });

  const basic = clamp(
    basicParts.reduce((s, p) => s + p.score * p.weight, 0) /
      basicParts.reduce((s, p) => s + p.weight, 0)
  );

  // ----- Level 2: Personal Compatibility -----
  const personalParts: Array<{ score: number; weight: number }> = [];

  const eduDiff = Math.abs(educationIndex(viewer.education) - educationIndex(target.education));
  let eduScore = Math.max(45, 100 - eduDiff * 14);
  if (viewer.preferences.educationWorkOptions?.length) {
    const matchedOption = viewer.preferences.educationWorkOptions.some(
      (opt) => target.education.includes(opt) || target.occupation.includes(opt) || opt.includes(target.education)
    );
    if (matchedOption) eduScore = Math.min(100, eduScore + 18);
  }
  personalParts.push({ score: eduScore, weight: 1.3 * priorityMultiplier(viewer, 'education') });

  const hOk = heightMatchesRange(
    target.heightCm,
    viewer.preferences.heightRange,
    viewer.preferences.heightMinCm,
    viewer.preferences.heightMaxCm
  );
  personalParts.push({ score: hOk ? 100 : 55, weight: 0.85 * priorityMultiplier(viewer, 'height') });

  const sharedHobbies = viewer.hobbies.filter((h) => target.hobbies.includes(h));
  const hobbyRatio = viewer.hobbies.length > 0 ? sharedHobbies.length / Math.min(4, viewer.hobbies.length) : 0.7;
  const hobbyScore = Math.min(100, 40 + hobbyRatio * 60);
  personalParts.push({ score: hobbyScore, weight: 1.15 * priorityMultiplier(viewer, 'hobbies') });

  const religScore = religiosityScore(viewer.preferences.religiosity, target.religiosity);
  if (religScore <= 45 && isMandatory(viewer, 'religiosity')) {
    mandatoryFailed.push('تفاوت في مستوى الالتزام الديني المطلوب');
  }
  personalParts.push({ score: religScore, weight: 1.8 * priorityMultiplier(viewer, 'religiosity') });

  const personal = clamp(
    personalParts.reduce((s, p) => s + p.score * p.weight, 0) /
      personalParts.reduce((s, p) => s + p.weight, 0)
  );

  // ----- Level 3: Intellectual, Communication, Family, Finance & Lifestyle -----
  const male = viewer.gender === 'male' ? viewer : target;
  const female = viewer.gender === 'female' ? viewer : target;

  let housingScore = 82;
  if (male.maleDetails?.housing && female.femaleDetails?.prefersIndependentHousing) {
    const mh = male.maleDetails.housing;
    const fh = female.femaleDetails.prefersIndependentHousing;
    if (fh === 'حسب الظروف' || mh === 'لم أحدد بعد') housingScore = 82;
    else if (fh === 'نعم' && mh.includes('مستقل') && !mh.includes('مستقبلاً')) housingScore = 100;
    else if (fh === 'نعم' && mh.includes('مستقبلاً')) housingScore = 76;
    else if (fh === 'نعم' && mh.includes('الأهل')) housingScore = 36;
    else if (fh === 'لا' && mh.includes('الأهل')) housingScore = 96;
    else housingScore = 78;
  }

  let workScore = 84;
  if (male.maleDetails?.acceptsWifeWork && female.femaleDetails?.prefersWorkingAfterMarriage) {
    const mw = male.maleDetails.acceptsWifeWork;
    const fw = female.femaleDetails.prefersWorkingAfterMarriage;
    if (mw.includes('الاتفاق') || fw === 'حسب الاتفاق') workScore = 88;
    else if (mw === 'نعم' && fw === 'نعم') workScore = 100;
    else if (mw === 'لا' && fw === 'لا') workScore = 100;
    else if ((mw === 'لا' && fw === 'نعم') || (mw === 'نعم' && fw === 'لا')) workScore = 35;
  }

  let travelScore = 84;
  if (male.maleDetails?.travelAttitude && female.femaleDetails?.prefersTravel) {
    const mt = male.maleDetails.travelAttitude;
    const ft = female.femaleDetails.prefersTravel;
    if (mt.includes('جزءاً') && ft === 'نعم') travelScore = 100;
    else if (mt.includes('باعتدال') && (ft === 'أحياناً' || ft === 'نعم')) travelScore = 92;
    else if (mt.includes('غير ضرورية') && ft.includes('الهادئة')) travelScore = 94;
    else if (mt.includes('غير ضرورية') && ft === 'نعم') travelScore = 36;
    else travelScore = 72;
  }

  let conflictScore = axes.conflict;
  if (male.maleDetails?.conflictStyle) {
    if (male.maleDetails.conflictStyle.includes('حوار هادئ')) conflictScore = clamp((conflictScore + 96) / 2);
  }
  if (male.maleDetails?.quickTempered === 'نعم') conflictScore = clamp(conflictScore - 16);
  if (male.maleDetails?.quickTempered === 'لا') conflictScore = clamp(conflictScore + 4);

  const textA = `${male.maleDetails?.viewOnWomen || ''} ${male.maleDetails?.extraNote || ''}`;
  const textB = `${female.femaleDetails?.viewOnMarriage || ''} ${female.femaleDetails?.marriageFoundation || ''} ${female.femaleDetails?.mindset || ''}`;
  const valueKeywords = ['احترام', 'تفاهم', 'مودة', 'رحمة', 'صدق', 'حوار', 'ثقة', 'أمان', 'هدوء', 'مسؤولية', 'تعاون', 'استقرار', 'صبر', 'عائلة'];
  let sharedValues = 0;
  for (const kw of valueKeywords) {
    if (textA.includes(kw) && textB.includes(kw)) sharedValues++;
  }
  const intellectualTextScore = Math.min(100, 68 + sharedValues * 8);

  const intellectual = clamp(
    (intellectualTextScore * 1.1 +
      conflictScore * 1.15 * priorityMultiplier(viewer, 'communication') +
      axes.comm * 1.0 * priorityMultiplier(viewer, 'communication') +
      axes.emotional * 0.9 +
      religScore * 1.0) /
      (1.1 + 2.15 * priorityMultiplier(viewer, 'communication') + 1.9)
  );

  const lifestyle = clamp(
    (housingScore * priorityMultiplier(viewer, 'housing') +
      workScore * priorityMultiplier(viewer, 'work_after_marriage') +
      axes.children * priorityMultiplier(viewer, 'children') +
      axes.familyFinanceAvg * 1.1 +
      axes.habitsAvg * 1.1 * priorityMultiplier(viewer, 'smoking') +
      travelScore * 0.7) /
      (priorityMultiplier(viewer, 'housing') +
        priorityMultiplier(viewer, 'work_after_marriage') +
        priorityMultiplier(viewer, 'children') +
        1.1 +
        1.1 * priorityMultiplier(viewer, 'smoking') +
        0.7)
  );

  // ----- Level 4: Optional Physical Preference -----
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

  if (mandatoryFailed.length > 0) {
    weighted = Math.min(weighted, Math.max(32, 67 - mandatoryFailed.length * 9));
  }

  return {
    basic,
    personal,
    intellectual,
    lifestyle,
    physicalOptional,
    total: clamp(weighted),
    mandatoryFailed,
    lineageResult,
    axes,
  };
}

export function computeMutualCompatibility(
  viewer: UserProfile,
  target: UserProfile,
  weights: MatchingWeights
): CompatibilityResult {
  // Strictly opposite-gender matching ONLY (men <-> women)
  if (viewer.gender === target.gender) {
    return {
      overall: 0,
      intellectual: 0,
      social: 0,
      lifestyle: 0,
      specs: 0,
      physicalOptional: null,
      meetsMandatory: false,
      mandatoryIssues: ['التوافق مخصص حصرياً بين الرجال والنساء فقط.'],
      reasons: [],
      differences: ['لا يتوفر توافق بين نفس الجنس.'],
      detailedDifferences: [],
      pillars: [],
      lineageMatch: 'flexible',
      aToB: 0,
      bToA: 0,
    };
  }

  const ab = directionalScore(viewer, target, weights);
  const ba = directionalScore(target, viewer, weights);

  const mandatoryIssues = Array.from(new Set([...ab.mandatoryFailed, ...ba.mandatoryFailed]));
  const meetsMandatory = mandatoryIssues.length === 0;

  const rawMutual = (ab.total + ba.total) / 2;
  const minSide = Math.min(ab.total, ba.total);
  let overall = rawMutual * 0.65 + minSide * 0.35;
  if (!meetsMandatory) overall = Math.min(overall, 69);

  const reasons: string[] = [];
  const differences: string[] = [];
  const detailedDifferences: CompatibilityDifferenceDetail[] = [];

  const gv = viewer.globalLifestyle || {};
  const gt = target.globalLifestyle || {};
  const male = viewer.gender === 'male' ? viewer : target;
  const female = viewer.gender === 'female' ? viewer : target;

  // --- Lineage analysis (سادة / عوام) — Shia only ---
  let lineageMatch: 'exact' | 'flexible' | 'mismatch' = 'flexible';
  const showLineageAnalysis = isShiaSect(viewer.sect) && isShiaSect(target.sect);
  const vLin = viewer.lineage || '';
  const tLin = target.lineage || '';
  if (showLineageAnalysis) {
    if (ab.lineageResult.state === 'mismatch' || ba.lineageResult.state === 'mismatch') {
      lineageMatch = 'mismatch';
      differences.push(`اختلاف في تفضيل النسب (${vLin || 'غير محدد'} / ${tLin || 'غير محدد'}).`);
      detailedDifferences.push({
        category: 'النسب والخلفية العائلية',
        severity: isMandatory(viewer, 'lineage') || isMandatory(target, 'lineage') ? 'high' : 'medium',
        yours: vLin ? `${vLin}${viewer.preferences.lineagePreference ? ` (تفضيلك: ${viewer.preferences.lineagePreference})` : ''}` : 'غير محدد',
        theirs: tLin || 'غير مفصح عنه',
        impact: 'يُعد النسب من الاعتبارات العائلية الحساسة لدى بعض الأسر، وقد يؤثر على قبول الأهل إن لم يُتفق عليه مبكراً.',
        advice: 'تأكد من موقف عائلتك وعائلة الطرف الآخر بصراحة قبل التعمق في الخطوات الرسمية.',
      });
    } else if (vLin && tLin && vLin === tLin && vLin !== 'أفضل عدم الإجابة') {
      lineageMatch = 'exact';
      reasons.push(`توافق تام في النسب (${vLin}).`);
    } else if (ab.lineageResult.state === 'exact' && ba.lineageResult.state === 'exact') {
      lineageMatch = 'exact';
      reasons.push('يتوافق نسب الطرفين مع تفضيل كل منهما.');
    }
  }

  // --- Existing children & custody compatibility ---
  const vHasKids = Boolean(viewer.hasChildren);
  const tHasKids = Boolean(target.hasChildren);
  if (tHasKids) {
    const score = childrenAcceptanceScore(viewer, target);
    const countLabel = target.childrenCount ? `${target.childrenCount} ${target.childrenCount === 1 ? 'ولد' : target.childrenCount === 2 ? 'ولدان' : 'أولاد'}` : 'لديه أولاد';
    const custodyLabel = target.childrenCustody ? ` (${target.childrenCustody})` : '';
    if (score <= 40) {
      differences.push(`الطرف الآخر لديه أولاد (${countLabel}).`);
      detailedDifferences.push({
        category: 'الأولاد والحضانة',
        severity: 'high',
        yours: viewer.preferences.acceptsPartnerWithChildren || 'أفضل بدون أولاد',
        theirs: `${countLabel}${custodyLabel}`,
        impact: 'وجود أولاد من زواج سابق قرار مصيري يتعلق بالمسؤولية العائلية، النفقة، والاستقرار النفسي للجميع.',
        advice: 'لا تبدأ خطوة رسمية قبل التأكد من قبولك الصادق لوجود الأولاد وترتيبات الحضانة.',
      });
    } else if (score <= 78) {
      detailedDifferences.push({
        category: 'الأولاد والحضانة',
        severity: 'medium',
        yours: viewer.preferences.acceptsPartnerWithChildren || 'حسب العدد والحضانة',
        theirs: `${countLabel}${custodyLabel}`,
        impact: 'التوافق ممكن جداً إذا كان عدد الأولاد وتفاصيل رعايتهم مناسبة لظروفكما.',
        advice: 'ناقشا بوضوح دور كل طرف تجاه الأولاد ومواعيد الزيارة والتربية.',
      });
    } else {
      reasons.push(`تقبّل مريح لوجود أولاد لدى الطرف الآخر (${countLabel}).`);
    }
  } else if (vHasKids && childrenAcceptanceScore(target, viewer) >= 90) {
    reasons.push('الطرف الآخر متقبّل لوجود الأولاد ضمن ظروفك العائلية.');
  }

  // --- Marriage readiness timeline ---
  if (viewer.marriageReadiness && target.marriageReadiness) {
    if (viewer.marriageReadiness === target.marriageReadiness) {
      reasons.push(`توافق في جاهزية الزواج (${viewer.marriageReadiness}).`);
    } else if (
      (viewer.marriageReadiness.includes('أقل من 6') && target.marriageReadiness.includes('بتأنٍ')) ||
      (target.marriageReadiness.includes('أقل من 6') && viewer.marriageReadiness.includes('بتأنٍ'))
    ) {
      detailedDifferences.push({
        category: 'جدول وجاهزية الزواج',
        severity: 'medium',
        yours: viewer.marriageReadiness,
        theirs: target.marriageReadiness,
        impact: 'تفاوت السرعة بين الرغبة بالارتباط القريب والتأني الطويل قد يسبب ضغطاً في فترة التعارف.',
        advice: 'اتفقا على إطار زمني واضح للتعارف والخطوبة يطمئن الطرفين.',
      });
    }
  }

  // --- Governorate ---
  if (viewer.governorate === target.governorate) {
    reasons.push(`تتفقان في المحافظة (${viewer.governorate}).`);
  } else if (governorateCompatible(viewer, target) >= 85 && governorateCompatible(target, viewer) >= 85) {
    reasons.push('المحافظتان متقاربتان ومتوافقتان وفق تفضيلاتكما.');
  } else {
    differences.push(`اختلاف في المحافظة (${viewer.governorate} / ${target.governorate}).`);
    detailedDifferences.push({
      category: 'الموقع والمحافظة',
      severity: 'medium',
      yours: viewer.governorate,
      theirs: target.governorate,
      impact: 'البعد الجغرافي يؤثر على ترتيبات السكن والعمل وزيارة الأهل بعد الزواج.',
      advice: 'اتفقا مبكراً على مدينة الاستقرار النهائية وإمكانية الانتقال الوظيفي.',
    });
  }

  // --- Age range ---
  if (target.age < viewer.preferences.ageMin || target.age > viewer.preferences.ageMax) {
    detailedDifferences.push({
      category: 'نطاق العمر',
      severity: 'high',
      yours: `تفضّل بين ${viewer.preferences.ageMin} و${viewer.preferences.ageMax} سنة`,
      theirs: `${target.age} سنة`,
      impact: 'خارج النطاق العمري الذي حددته قد يخلق تفاوتاً في أولويات المرحلة أو التوقعات الأسرية.',
      advice: 'قيّم مدى النضج الفكري والتقارب في الطموحات أكثر من الرقم وحده إن كان الفرق بسيطاً.',
    });
  }

  // --- Religiosity ---
  const rs = religiosityScore(viewer.preferences.religiosity, target.religiosity);
  if (rs >= 90 && viewer.religiosity === target.religiosity && viewer.religiosity !== 'أفضل عدم الإجابة') {
    reasons.push(`تطابق واضح في مستوى الالتزام الديني (${viewer.religiosity}).`);
  } else if (rs <= 60) {
    differences.push(`تفاوت في مستوى الالتزام الديني (${viewer.religiosity} / ${target.religiosity}).`);
    detailedDifferences.push({
      category: 'الالتزام الديني',
      severity: 'high',
      yours: viewer.religiosity,
      theirs: target.religiosity,
      impact: 'التفاوت الكبير في الممارسة الدينية يظهر لاحقاً في تفاصيل البيت، اللباس، وتربية الأطفال.',
      advice: 'ناقشا الخطوط الأساسية غير القابلة للتنازل بهدوء وبدون ضغط أو وعود غير واقعية.',
    });
  }

  // --- Housing ---
  if (male.maleDetails?.housing && female.femaleDetails?.prefersIndependentHousing) {
    const mh = male.maleDetails.housing;
    const fh = female.femaleDetails.prefersIndependentHousing;
    if ((fh === 'نعم' && mh.includes('مستقل')) || (fh === 'لا' && mh.includes('الأهل')) || fh === 'حسب الظروف') {
      reasons.push('توافق واضح في النظرة إلى السكن بعد الزواج.');
    } else {
      differences.push('اختلاف في تفضيلات السكن بعد الزواج.');
      detailedDifferences.push({
        category: 'السكن بعد الزواج',
        severity: 'high',
        yours: viewer.gender === 'male' ? mh : fh === 'نعم' ? 'تفضيل سكن مستقل' : fh,
        theirs: viewer.gender === 'male' ? (fh === 'نعم' ? 'تفضيل سكن مستقل' : fh) : mh,
        impact: 'السكن من أكثر أسباب الخلاف المبكر إذا لم يكن القرار واضحاً قبل عقد القران.',
        advice: 'حددوا مدة زمنية واقعية وجدولاً عملياً للانتقال إلى سكن مستقل إن كان السكن حالياً مع الأهل.',
      });
    }
  }

  // --- Work after marriage ---
  if (male.maleDetails?.acceptsWifeWork && female.femaleDetails?.prefersWorkingAfterMarriage) {
    const mw = male.maleDetails.acceptsWifeWork;
    const fw = female.femaleDetails.prefersWorkingAfterMarriage;
    if ((mw === 'نعم' && fw === 'نعم') || (mw === 'لا' && fw === 'لا') || mw.includes('الاتفاق') || fw === 'حسب الاتفاق') {
      reasons.push('توافق واضح حول العمل بعد الزواج.');
    } else {
      differences.push('اختلاف في الرؤية حول العمل بعد الزواج.');
      detailedDifferences.push({
        category: 'العمل بعد الزواج',
        severity: 'high',
        yours: viewer.gender === 'male' ? `موقفك: ${mw}` : `رغبتك: ${fw}`,
        theirs: viewer.gender === 'male' ? `رغبتها: ${fw}` : `موقفه: ${mw}`,
        impact: 'تضارب التوقعات حول عمل الزوجة قد يولد شعوراً بالضغط أو تقييد الطموح مستقبلاً.',
        advice: 'تحدثا بوضوح عن طبيعة العمل، ساعاته، وتوزيع مسؤوليات البيت قبل أي التزام رسمي.',
      });
    }
  }

  // --- Global: Communication & Conflict ---
  if (gv.communicationStyle && gt.communicationStyle) {
    if (gv.communicationStyle === gt.communicationStyle) {
      reasons.push(`أسلوب تواصل متطابق (${gv.communicationStyle}).`);
    } else if (ab.axes.comm < 70) {
      differences.push('اختلاف في أسلوب التواصل عند الحوار.');
      detailedDifferences.push({
        category: 'أسلوب التواصل',
        severity: 'medium',
        yours: gv.communicationStyle,
        theirs: gt.communicationStyle,
        impact: 'قد يفسّر الطرف الذي يفضّل الحوار الفوري صمتَ الطرف الآخر على أنه برود، والعكس صحيح.',
        advice: 'اتفقا على إشارة هادئة مثل «نكمل الحديث بعد ساعة» لتفادي سوء الفهم.',
      });
    }
  }

  if (gv.conflictResolution && gt.conflictResolution && ab.axes.conflict < 70) {
    detailedDifferences.push({
      category: 'إدارة الخلافات',
      severity: 'medium',
      yours: gv.conflictResolution,
      theirs: gt.conflictResolution,
      impact: 'تفاوت طريقة إنهاء الخلاف قد يطيل أمد المشكلات اليومية البسيطة.',
      advice: 'اتفقا مسبقاً على قواعد ثابتة أثناء الخلاف: عدم رفع الصوت وعدم إدخال أطراف خارجية مبكراً.',
    });
  }

  // --- Global: Financial Style ---
  if (gv.financialStyle && gt.financialStyle) {
    if (gv.financialStyle === gt.financialStyle) {
      reasons.push(`توافق في الرؤية المالية (${gv.financialStyle}).`);
    } else if (ab.axes.finance < 70) {
      differences.push('اختلاف في أسلوب الإدارة المالية للبيت.');
      detailedDifferences.push({
        category: 'الإدارة المالية',
        severity: 'medium',
        yours: gv.financialStyle,
        theirs: gt.financialStyle,
        impact: 'الاختلاف بين الميزانية المشتركة والمصروف المنفصل أو أولوية الادخار يظهر بوضوح في أول سنة.',
        advice: 'ارسموا تصوراً عملياً واضحاً للمصاريف الأساسية والادخار والالتزامات العائلية.',
      });
    }
  }

  // --- Global: Family Boundaries ---
  if (gv.familyInvolvement && gt.familyInvolvement) {
    if (gv.familyInvolvement === gt.familyInvolvement) {
      reasons.push('توافق واضح في حدود العلاقة مع الأهل.');
    } else if (ab.axes.family < 70) {
      detailedDifferences.push({
        category: 'العلاقة وحدود الأهل',
        severity: 'medium',
        yours: gv.familyInvolvement,
        theirs: gt.familyInvolvement,
        impact: 'الفرق بين الرغبة بقرب يومي واسع أو خصوصية مستقلة يحتاج توازناً حساساً لإرضاء الجميع.',
        advice: 'ميّزا بين برّ الأهل واحترامهم وبين خصوصية قرارات البيت الزوجية.',
      });
    }
  }

  // --- Global: Children Timing ---
  if (gv.childrenTiming && gt.childrenTiming) {
    if (gv.childrenTiming === gt.childrenTiming) {
      reasons.push(`اتفاق في توقيت الإنجاب (${gv.childrenTiming}).`);
    } else if (ab.axes.children < 70) {
      differences.push('اختلاف في توقيت الإنجاب وتخطيط الأسرة.');
      detailedDifferences.push({
        category: 'توقيت الأطفال',
        severity: 'high',
        yours: gv.childrenTiming,
        theirs: gt.childrenTiming,
        impact: 'أحد أهم قرارات الزواج؛ الاختلاف بين الرغبة السريعة والتأجيل الطويل قد يسبب توتراً حقيقياً.',
        advice: 'ناقشا الأسباب المادية والصحية والنفسية بصراحة كاملة للوصول إلى خطة زمنية مرضية للطرفين.',
      });
    }
  }

  // --- Global: Smoking ---
  if (gv.smokingHabit && gt.smokingHabit) {
    if (ab.axes.smoking <= 40) {
      differences.push('تباين واضح في عادة التدخين.');
      detailedDifferences.push({
        category: 'التدخين والصحة',
        severity: 'high',
        yours: gv.smokingHabit,
        theirs: gt.smokingHabit,
        impact: 'يؤثر على الراحة اليومية داخل المنزل والبيئة الصحية للأطفال مستقبلاً.',
        advice: 'كونا واقعيين: لا تبنِ قرارك على وعد الإقلاع وحده إلا بوجود خطة حقيقية ومقنعة.',
      });
    } else if (gv.smokingHabit.includes('غير مدخن') && gt.smokingHabit.includes('غير مدخن')) {
      reasons.push('كلاكما غير مدخن، مما يعزز بيئة منزلية صحية.');
    }
  }

  // --- Global: Social Energy & Relocation ---
  if (gv.socialEnergy && gt.socialEnergy && ab.axes.social < 70) {
    detailedDifferences.push({
      category: 'الطبع الاجتماعي',
      severity: 'low',
      yours: gv.socialEnergy,
      theirs: gt.socialEnergy,
      impact: 'أحدكما يميل للهدوء المنزلي والآخر يحب الزيارات والنشاط الاجتماعي المستمر.',
      advice: 'التوازن بسيط: يوم للزيارات الاجتماعية ويوم للهدوء الخاص بالبيت.',
    });
  }

  if (gv.relocationWillingness && gt.relocationWillingness && ab.axes.relocation < 70) {
    detailedDifferences.push({
      category: 'الانتقال أو السفر للخارج',
      severity: 'medium',
      yours: gv.relocationWillingness,
      theirs: gt.relocationWillingness,
      impact: 'إذا كان أحدكما يخطط للهجرة أو العمل بمحافظة أخرى فهذا يغيّر خطة الحياة بالكامل.',
      advice: 'تأكدا من مكان الإقامة المتوقع خلال السنوات الخمس القادمة.',
    });
  }

  if (ab.axes.sharedLangs.length >= 2) {
    reasons.push(`لغات مشتركة: ${ab.axes.sharedLangs.slice(0, 3).join('، ')}.`);
  }

  const sharedHobbies = viewer.hobbies.filter((h) => target.hobbies.includes(h));
  if (sharedHobbies.length > 0) {
    reasons.push(`اهتمامات مشتركة: ${sharedHobbies.slice(0, 3).join('، ')}.`);
  }

  if (viewer.religion && viewer.religion !== 'أفضل عدم الإجابة' && viewer.religion === target.religion) {
    reasons.push(`تتفقان في المرجعية الدينية (${viewer.religion}).`);
  }

  if (Math.abs(educationIndex(viewer.education) - educationIndex(target.education)) <= 1) {
    reasons.push('تقارب مريح في المستوى التعليمي.');
  }

  // Sort detailed differences: high -> medium -> low
  const sevRank = { high: 0, medium: 1, low: 2 };
  detailedDifferences.sort((x, y) => sevRank[x.severity] - sevRank[y.severity]);

  const lineageAvg = clamp((ab.lineageResult.score + ba.lineageResult.score) / 2);
  const religAvg = clamp((rs + religiosityScore(target.preferences.religiosity, viewer.religiosity)) / 2);
  const pillars: CompatibilityPillar[] = [
    {
      key: 'values',
      label: 'القيم والالتزام الديني',
      score: religAvg,
      summary: religAvg >= 85 ? 'انسجام قوي في المرجعية والقيم.' : 'تفاوت يستحق الحوار الهادئ.',
    },
    {
      key: 'lineage',
      label: showLineageAnalysis ? 'النسب والخلفية' : 'الاستعداد للزواج',
      score: showLineageAnalysis
        ? lineageAvg
        : viewer.marriageReadiness && target.marriageReadiness
          ? viewer.marriageReadiness === target.marriageReadiness
            ? 98
            : 78
          : 88,
      summary: showLineageAnalysis
        ? lineageMatch === 'exact'
          ? 'تطابق تام في النسب.'
          : lineageMatch === 'mismatch'
            ? 'اختلاف في تفضيل النسب.'
            : 'مرن ومفتوح حسب القبول.'
        : 'جاهزية وتوقيت الارتباط الرسمي.',
    },
    {
      key: 'communication',
      label: 'التواصل والمشاعر',
      score: ab.axes.communicationAvg,
      summary: ab.axes.communicationAvg >= 80 ? 'تفاهم سلس في الحوار وحل الخلاف.' : 'تفاوت بأسلوب الحوار قابل للتنظيم.',
    },
    {
      key: 'family_finance',
      label: 'الأسرة والمال والأطفال',
      score: ab.axes.familyFinanceAvg,
      summary: ab.axes.familyFinanceAvg >= 80 ? 'رؤية متقاربة للميزانية والأسرة.' : 'تحتاجان اتفاقاً واضحاً على التفاصيل.',
    },
    {
      key: 'lifestyle',
      label: 'نمط الحياة والعادات',
      score: clamp((ab.lifestyle + ba.lifestyle) / 2),
      summary: ab.lifestyle >= 80 ? 'توازن ممتاز في تفاصيل الحياة اليومية.' : 'يوجد تباين في السكن أو العمل أو العادات.',
    },
    {
      key: 'specs',
      label: 'المواصفات والاهتمامات',
      score: clamp((ab.personal + ba.personal) / 2),
      summary: sharedHobbies.length >= 2 ? 'اهتمامات يومية مشتركة جميلة.' : 'تقارب معقول في المواصفات العامة.',
    },
  ];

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
    detailedDifferences,
    pillars,
    lineageMatch,
    aToB: ab.total,
    bToA: ba.total,
  };
}
