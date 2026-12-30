import {
  DEFAULT_BANNED_WORDS,
  PROFANITY_REJECTION_MESSAGE,
  SAFE_ALLOWLIST_WORDS,
} from './constants.ts';
import {
  IRAQI_MODERATION_DICTIONARY,
  MODERATION_SEVERITY_LABELS,
  type ModerationCategory,
  type ModerationDialect,
  type ModerationEntry,
  type ModerationGender,
  type ModerationSeverity,
} from './moderationDictionary.ts';

const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function toAsciiDigits(input: string): string {
  return input.replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)));
}

/**
 * Normalizes Arabic text to detect evasion tactics:
 * - Strips diacritics (tashkeel), tatweel (ـ), and zero-width characters
 * - Maps Iraqi/Persian variants (چ→ج, گ→ك, پ→ب, ک→ك, ی→ي)
 * - Unifies Alef / Ya / Ta marbuta / Hamza forms
 * - Maps common Arabizi digits (3→ع, 7→ح, 6→ط, 5→خ, 2→ا, 9→ص)
 * - Collapses elongated repeated characters (3+ repeats → 2)
 */
export function normalizeArabic(input: string): string {
  return toAsciiDigits(input)
    .toLowerCase()
    .replace(ZERO_WIDTH_RE, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/چ/g, 'ج')
    .replace(/گ/g, 'ك')
    .replace(/پ/g, 'ب')
    .replace(/ک/g, 'ك')
    .replace(/ی/g, 'ي')
    .replace(/3/g, 'ع')
    .replace(/7/g, 'ح')
    .replace(/6/g, 'ط')
    .replace(/5/g, 'خ')
    .replace(/2/g, 'ا')
    .replace(/9/g, 'ص')
    .replace(/[^\u0621-\u064A0-9\s]/g, ' ')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes Latin / Arabizi text so terms like "sx", "s.e.x", "s3x",
 * "nudes", "send pic", "7bibi", "a7bk" are caught without interfering with Arabic.
 */
export function normalizeLatin(input: string): string {
  return toAsciiDigits(input)
    .toLowerCase()
    .replace(ZERO_WIDTH_RE, '')
    .replace(/[\u0640]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function collapseSingle(s: string): string {
  return s.replace(/(.)\1+/g, '$1');
}

function stripSpaces(s: string): string {
  return s.replace(/\s+/g, '');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isLatinTerm(term: string): boolean {
  return /[a-z]/i.test(term) && !/[\u0621-\u064A]/.test(term);
}

/**
 * Smart context allow-patterns for multi-meaning words so normal marriage-chat
 * sentences (e.g., "عمري 26 سنة", "عيوني بنية", "شريك حياتي", "فكرة حلوة")
 * do not trigger false positives.
 */
function isNeutralContext(entry: ModerationEntry, originalText: string, arabicNorm: string): boolean {
  if (!entry.contextSensitive) return false;
  const ascii = toAsciiDigits(originalText)
    .replace(ZERO_WIDTH_RE, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

  // If explicitly flirtatious prefix/pattern appears, NEVER treat as neutral
  if (/(?:^|\s)يا\s+(?:عمري|عيوني|روحي|حياتي|قلبي|قمر|حلو|حلوه|غالي|غاليه|كيوت)(?:$|\s)/.test(arabicNorm)) {
    return false;
  }

  switch (entry.word) {
    case 'عمري':
      // "عمري 26 سنة", "طول عمري", "في عمري", "بعمر", "من عمري"
      if (/عمري\s*(?:\d{1,2}|سنه|عام|صار|الان|تقريبا|فوق|تحت)/.test(ascii)) return true;
      if (/(?:طول|في|من|خلال|بقيه|نص)\s+عمري/.test(arabicNorm)) return true;
      return false;

    case 'عيوني':
    case 'عيونك':
    case 'عيونج':
      // "عيوني بنية/عسلية/خضر/سود/كبار/صغار/ضعيفة/تعبانة", "لون عيوني/عيونك/عيونج"
      if (/لون\s+عيون(?:ي|ك|ج)/.test(arabicNorm)) return true;
      if (/عيون(?:ي|ك|ج)\s+(?:بنيه|بني|عسليه|عسلي|خضر|خضراء|اخضر|سود|سوداء|اسود|زرق|زرقاء|ازرق|كبار|كبيره|صغار|صغيره|ضعيفه|تعبانه|حساسيه|ملونه|عادي|عاديه|طبيعيه|ناعمه|واسعه)/.test(arabicNorm)) {
        return true;
      }
      if (/(?:البس|عندي|ضعف|نظاره|حساسيه|فحص|الم|التهاب).{0,15}عيون(?:ي|ك|ج)/.test(arabicNorm)) return true;
      return false;

    case 'حياتي':
      // "شريك حياتي", "نظام حياتي", "اسلوب حياتي", "هدف حياتي", "في حياتي"
      if (/(?:شريك|شريكه|نظام|اسلوب|نمط|هدف|اهداف|تفاصيل|مستقبل|استقرار|مسار|طوال|كل|في|من|خلال|بقيه|نص|معني|بركه)\s+حياتي/.test(arabicNorm)) {
        return true;
      }
      if (/حياتي\s+(?:اليوميه|العمليه|المهنيه|الشخصيه|الاسريه|بسيطه|هادئه|مستقره|طبيعيه|منظمه)/.test(arabicNorm)) {
        return true;
      }
      return false;

    case 'روحي':
      if (/(?:طول|من|علي|بنفس|في|شخصيتي\s+و)\s*روحي/.test(arabicNorm)) return true;
      if (/روحي\s+(?:مرحه|هادئه|طيبه|عمليه|متفائله|مسالمه)/.test(arabicNorm)) return true;
      return false;

    case 'قلبي':
      if (/(?:ضربات|صحه|نبض\s+طبيعي|فحص|تخطيط|الم\s+في|من|علي|ب)\s*قلبي/.test(arabicNorm)) return true;
      if (/قلبي\s+(?:طيب|ابيض|صافي|نظيف|كبير|يوجعني|تعبان|مرتاح)/.test(arabicNorm)) return true;
      return false;

    case 'حلو':
    case 'حلوة':
      // "فكرة حلوة", "شخصية حلوة", "أخلاق حلوة", "زوجة حلوة الطباع"
      if (/(?:فكره|شغل|سوالف|اخلاق|شخصيه|طبع|طباع|معامله|اسلوب|كلام|نهايه|بدايه|علاقه|مناسبه|ذوق|شي|الوضع|الجو|البيت|المكان|العمل|الدراسه|الاسم|السمعه|النيه|الحظ|الحياه|الفرصه|التفاهم|الاحترام|الصدق|الطبع|الالتزام|السالفه|الفكره|القرار|الترتيب|الاتفاق|الشغل)\s+(?:حلو|حلوه|جدا\s+حلو|جدا\s+حلوه|كلش\s+حلو|كلش\s+حلوه)/.test(arabicNorm)) {
        return true;
      }
      if (/(?:حلو|حلوه)\s+(?:الطباع|الطبع|المعشر|الاخلاق|الكلام|الاسلوب|التعامل|السمعه|النية|النيه|التفكير|الروح|القلب|التربيه|النقاش|الوضوح|الالتزام|كلش|جدا\s+كفكره)/.test(arabicNorm)) {
        return true;
      }
      if (/^والله\s+حلو(?:ه)?$/.test(arabicNorm) || /^(?:حلو|حلوه)\s+(?:والله|تمام|فكره|هالفكره|هالشي|جدا\s+متفقين|الشي)/.test(arabicNorm)) {
        return true;
      }
      return false;

    case 'قمر':
      if (/(?:ضوء|نور|صوره|خسوف|ليله|هلال|بدر|شكل)\s+(?:ال)?قمر/.test(arabicNorm)) return true;
      return false;

    case 'صوتك':
    case 'صوتج':
      if (/صوت(?:ك|ج)\s+(?:بعيد|واطي|مو\s+واضح|غير\s+واضح|يقطع|منخفض|عالي|خافت)/.test(arabicNorm)) return true;
      if (/(?:ما\s+اسمع|سمعت|قطع)\s+صوت(?:ك|ج)/.test(arabicNorm)) return true;
      return false;

    case 'غالي':
    case 'غالية':
      if (/(?:سعر|السعر|المهر|مهر|الثمن|الايجار|الذهب|البيت|العقار|المستشفي|الدواء|الدنيا|العيشه|الشغله|السوق|الطريق|المصرف|التكلفه|المصاريف)\s+(?:صار\s+|كلش\s+|شويه\s+|مو\s+)?غالي(?:ه)?/.test(arabicNorm)) {
        return true;
      }
      if (/غالي(?:ه)?\s+(?:السعر|الثمن|المهر|علينا|علي\s+الناس|كلش\s+السوق|بالمصرف)/.test(arabicNorm)) return true;
      return false;

    case 'صدر':
      if (/(?:الم|حساسيه|ضيق|مرض|وجع|التهاب|عمليه|فحص|اشعه|علاج|طبيب|دكتور|مشاكل|صعوبه).{0,18}(?:ال)?صدر/.test(arabicNorm)) {
        return true;
      }
      if (/صدر\s+(?:قرار|حكم|كتاب|قانون|تقرير|بيان|امر|اعلان|الامر|القرار)/.test(arabicNorm)) return true;
      return false;

    case 'جنس':
    case 'جنسي':
    case 'جنسية':
      if (/(?:ال)?جنسيه\s+(?:عراقيه|العراقيه|عربي|عربيه|مختلفه|مزدوجه|ثانيه|اجنبيه)/.test(arabicNorm)) return true;
      if (/(?:شهاده|هويه|بطاقه|اوراق|اثبات|تحديد|نفس)\s+(?:ال)?جنس(?:يه)?/.test(arabicNorm)) return true;
      if (/(?:لدي|عندي|يحمل|تحمل)\s+(?:ال)?جنسيه/.test(arabicNorm)) return true;
      return false;

    case 'ممارسة':
      if (/ممارسه\s+(?:ال)?(?:رياضه|عمل|مهنه|هوايه|حياه|طب|تعليم|صلاه|عباده|عبادات|نشاط|شعائر|قراءه|سباحه|مشي|دراسه|تجاره)/.test(arabicNorm)) {
        return true;
      }
      return false;

    case 'إثارة':
      if (/اثاره\s+(?:ال)?(?:جدل|مشاكل|فتنه|ضجه|شبهه|شك|شكوك|خلاف|خلافات|تساؤلات|موضوع|نقطه)/.test(arabicNorm)) {
        return true;
      }
      return false;

    case 'دلال':
      if (/(?:بلا|بدون|معني|علم|اصل)\s+دلال/.test(arabicNorm) || /دلالات/.test(arabicNorm)) return true;
      return false;

    case 'أريدك':
      if (/اريدك\s+(?:تفهم|تفهمني|تعرف|تساعد|تساعدني|تكون|تشارك|تشاركني|واضح|صريح|تقدر|تحترم|تلتزم|تسال|تجاوب|تقول|تتفق|تصلي|تهتم\s+بالبيت|تخطبني|تتقدم|تجيني\s+للبيت|تتكلم\s+مع\s+اهلي)/.test(arabicNorm)) {
        return true;
      }
      return false;

    case 'كيوت':
    case 'كشخة':
      if (/(?:اطفال|طفل|طفله|ملابس|ترتيب|ستايل|لبس|تصميم|غرفه|ديكور|هديه)\s+(?:كيوت|كشخه)/.test(arabicNorm)) {
        return true;
      }
      return false;

    default:
      return false;
  }
}

export interface ProfanityCheckOptions {
  /** 'chat' enforces all 7 categories with neutral-context protection.
   *  'profile' skips severity-1 / context-sensitive entries so bios & descriptions aren't falsely rejected. */
  mode?: 'chat' | 'profile';
  includeDictionary?: boolean;
}

export interface ProfanityCheckResult {
  isFlagged: boolean;
  matchedTerm?: string;
  category?: ModerationCategory;
  severity?: ModerationSeverity;
  severityLabel?: string;
  dialect?: ModerationDialect;
  gender?: ModerationGender;
  action?: 'warn_block';
  contextApplied?: boolean;
}

export class ModerationWarningError extends Error {
  readonly isModerationWarning = true;
  readonly matchedTerm?: string;
  readonly category?: ModerationCategory;
  readonly severity?: ModerationSeverity;
  readonly severityLabel?: string;

  constructor(result: ProfanityCheckResult, message: string = PROFANITY_REJECTION_MESSAGE) {
    super(message);
    this.name = 'ModerationWarningError';
    this.matchedTerm = result.matchedTerm;
    this.category = result.category;
    this.severity = result.severity;
    this.severityLabel = result.severityLabel;
  }
}

interface CompiledMatchContext {
  arabicJoined: string;
  arabicTokens: string[];
  arabicNoSpace: string;
  arabicNoSpaceCol: string;
  latinJoined: string;
  latinTokens: string[];
  latinNoSpace: string;
  latinNoSpaceCol: string;
}

function matchesArabicCandidate(rawTerm: string, ctx: CompiledMatchContext): boolean {
  const termNorm = normalizeArabic(rawTerm);
  if (!termNorm) return false;
  const termCollapsed = collapseSingle(termNorm);
  const termNoSpace = stripSpaces(termNorm);
  const termNoSpaceCol = collapseSingle(termNoSpace);

  // Multi-word phrase check
  if (termNorm.includes(' ')) {
    // Allow elongated repeats inside multi-word phrases (e.g. "دزيلي صوور" -> "دزيلي صور")
    if (
      ctx.arabicJoined.includes(termNorm) ||
      collapseSingle(ctx.arabicJoined).includes(termCollapsed)
    ) {
      return true;
    }
    // Also detect spaced-out letters for short compact phrases (like "ك س م ك")
    if (termNoSpace.length >= 2 && termNoSpace.length <= 6) {
      const spacedLetters = termNoSpace.split('').map(escapeRegExp).join('\\s*');
      if (new RegExp(`(?:^|\\s)${spacedLetters}(?:$|\\s)`).test(ctx.arabicJoined)) {
        return true;
      }
    }
    return false;
  }

  // Short 2–3 char tokens (e.g., كس، زب، مص، مز، عري): STRICT whole-token or spaced-letter match only
  // Prevents false positives inside innocent words (مكسب، مكتب، زبون، مصدر، مزرعة، عريس)
  if (termNoSpace.length <= 3) {
    for (const token of ctx.arabicTokens) {
      if (token === termNorm || collapseSingle(token) === termCollapsed) {
        return true;
      }
    }
    if (termNoSpace.length >= 2) {
      const spacedLetters = termNoSpace.split('').map(escapeRegExp).join('\\s*');
      if (new RegExp(`(?:^|\\s)${spacedLetters}(?:$|\\s)`).test(ctx.arabicJoined)) {
        return true;
      }
    }
    return false;
  }

  // Single-word >= 4 chars: check token exact, collapsed, or safe substring inside token
  for (const token of ctx.arabicTokens) {
    const tokenCol = collapseSingle(token);
    if (
      token === termNorm ||
      tokenCol === termCollapsed ||
      token.includes(termNorm) ||
      tokenCol.includes(termCollapsed)
    ) {
      return true;
    }
  }

  // Catch spaced-out single letters like "ك س م ك", "ق ح ب ه", "ا ح ب ك", "س ك س"
  const spacedPattern = new RegExp(`(?:^|\\s)${termNoSpace.split('').map(escapeRegExp).join('\\s*')}(?:$|\\s)`);
  if (spacedPattern.test(ctx.arabicJoined)) {
    return true;
  }

  // Full concatenated fallback ONLY for unambiguous longer words (>= 5 chars)
  if (
    termNoSpace.length >= 5 &&
    (ctx.arabicNoSpace.includes(termNoSpace) || ctx.arabicNoSpaceCol.includes(termNoSpaceCol))
  ) {
    return true;
  }

  return false;
}

function matchesLatinCandidate(rawTerm: string, ctx: CompiledMatchContext): boolean {
  if (!ctx.latinJoined) return false;
  const termNorm = normalizeLatin(rawTerm);
  if (!termNorm) return false;
  const termCollapsed = collapseSingle(termNorm);
  const termNoSpace = stripSpaces(termNorm);

  if (termNorm.includes(' ')) {
    if (
      ctx.latinJoined.includes(termNorm) ||
      collapseSingle(ctx.latinJoined).includes(termCollapsed)
    ) {
      return true;
    }
    return false;
  }

  // Strict whole-token / spaced-letter check for short Latin terms (e.g. sx, sex, ass, xxx)
  if (termNoSpace.length <= 4) {
    for (const token of ctx.latinTokens) {
      if (token === termNorm || collapseSingle(token) === termCollapsed) {
        return true;
      }
    }
    if (termNoSpace.length >= 2) {
      const spacedPattern = new RegExp(
        `(?:^|\\s)${termNoSpace.split('').map(escapeRegExp).join('\\s*')}(?:$|\\s)`
      );
      if (spacedPattern.test(ctx.latinJoined)) {
        return true;
      }
    }
    return false;
  }

  for (const token of ctx.latinTokens) {
    const tokenCol = collapseSingle(token);
    if (
      token === termNorm ||
      tokenCol === termCollapsed ||
      token.includes(termNorm) ||
      tokenCol.includes(termCollapsed)
    ) {
      return true;
    }
  }

  const spacedPattern = new RegExp(`(?:^|\\s)${termNoSpace.split('').map(escapeRegExp).join('\\s*')}(?:$|\\s)`);
  if (spacedPattern.test(ctx.latinJoined)) {
    return true;
  }

  return false;
}

function matchesCandidate(rawTerm: string, ctx: CompiledMatchContext): boolean {
  if (isLatinTerm(rawTerm)) {
    return matchesLatinCandidate(rawTerm, ctx);
  }
  return matchesArabicCandidate(rawTerm, ctx);
}

export function checkProfanity(
  text: string,
  bannedWords: string[] = DEFAULT_BANNED_WORDS,
  safeAllowlist: string[] = SAFE_ALLOWLIST_WORDS,
  options: ProfanityCheckOptions = {}
): ProfanityCheckResult {
  const mode = options.mode ?? 'chat';
  const includeDictionary = options.includeDictionary ?? true;

  const rawArabic = normalizeArabic(text);
  const rawLatin = normalizeLatin(text);
  if (!rawArabic && !rawLatin) return { isFlagged: false };

  const safeSet = new Set(safeAllowlist.map((w) => normalizeArabic(w)).filter(Boolean));
  const safeSetCollapsed = new Set(
    safeAllowlist.map((w) => collapseSingle(normalizeArabic(w))).filter(Boolean)
  );

  const rawArabicTokens = rawArabic ? rawArabic.split(' ').filter(Boolean) : [];
  const filteredArabicTokens = rawArabicTokens.filter(
    (t) => !safeSet.has(t) && !safeSetCollapsed.has(collapseSingle(t))
  );
  const arabicJoined = filteredArabicTokens.join(' ');
  const arabicNoSpace = stripSpaces(arabicJoined);

  const latinTokens = rawLatin ? rawLatin.split(' ').filter(Boolean) : [];
  const latinNoSpace = stripSpaces(rawLatin);

  const ctx: CompiledMatchContext = {
    arabicJoined,
    arabicTokens: filteredArabicTokens,
    arabicNoSpace,
    arabicNoSpaceCol: collapseSingle(arabicNoSpace),
    latinJoined: rawLatin,
    latinTokens,
    latinNoSpace,
    latinNoSpaceCol: collapseSingle(latinNoSpace),
  };

  let bestMatch: ProfanityCheckResult | null = null;
  let contextBypassed = false;

  // 1. Check built-in structured Iraqi moderation dictionary (0 Firestore reads)
  if (includeDictionary) {
    for (const entry of IRAQI_MODERATION_DICTIONARY) {
      // In profile bios/names, skip mild severity-1 and context-sensitive words
      if (mode === 'profile' && (entry.severity === 1 || entry.contextSensitive)) {
        continue;
      }

      const candidates = entry.variations ? [entry.word, ...entry.variations] : [entry.word];
      let matched = false;
      for (const candidate of candidates) {
        if (matchesCandidate(candidate, ctx)) {
          matched = true;
          break;
        }
      }
      if (!matched) continue;

      if (mode === 'chat' && isNeutralContext(entry, text, rawArabic)) {
        contextBypassed = true;
        continue;
      }

      const result: ProfanityCheckResult = {
        isFlagged: true,
        matchedTerm: entry.word,
        category: entry.category,
        severity: entry.severity,
        severityLabel: MODERATION_SEVERITY_LABELS[entry.severity],
        dialect: entry.dialect,
        gender: entry.gender,
        action: 'warn_block',
      };

      // Return highest severity match immediately if severity 5
      if (entry.severity === 5) return result;
      if (!bestMatch || entry.severity > (bestMatch.severity ?? 0)) {
        bestMatch = result;
      }
    }
  }

  if (bestMatch) return bestMatch;

  // 2. Check admin-managed custom banned words from Firestore settings
  for (const rawTerm of bannedWords) {
    if (!rawTerm || !rawTerm.trim()) continue;
    if (matchesCandidate(rawTerm, ctx)) {
      return {
        isFlagged: true,
        matchedTerm: rawTerm,
        severity: 5,
        severityLabel: MODERATION_SEVERITY_LABELS[5],
        dialect: isLatinTerm(rawTerm) ? 'إنجليزي / عربيزي' : 'عراقي',
        gender: 'both',
        action: 'warn_block',
      };
    }
  }

  return contextBypassed ? { isFlagged: false, contextApplied: true } : { isFlagged: false };
}

export function checkChatModeration(
  text: string,
  bannedWords: string[] = DEFAULT_BANNED_WORDS,
  safeAllowlist: string[] = SAFE_ALLOWLIST_WORDS
): ProfanityCheckResult {
  return checkProfanity(text, bannedWords, safeAllowlist, {
    mode: 'chat',
    includeDictionary: true,
  });
}
