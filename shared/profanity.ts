import { DEFAULT_BANNED_WORDS, SAFE_ALLOWLIST_WORDS } from './constants.ts';

/**
 * Normalizes Arabic text to detect evasion tactics:
 * - Removes diacritics (tashkeel) and tatweel (ـ)
 * - Unifies Alef/Ya/Ta marbuta/Hamza variants
 * - Collapses elongated repeated characters (e.g. حيييوان -> حيوان)
 * - Maps common Latin/symbol substitutions
 */
export function normalizeArabic(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // remove tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[ک]/g, 'ك')
    .replace(/[ی]/g, 'ي')
    .replace(/3/g, 'ع')
    .replace(/7/g, 'ح')
    .replace(/6/g, 'ط')
    .replace(/5/g, 'خ')
    .replace(/[^\u0621-\u064A0-9\s]/g, ' ')
    .replace(/(.)\1{2,}/g, '$1$1') // collapse 3+ repeats to 2
    .replace(/\s+/g, ' ')
    .trim();
}

function collapseSingle(s: string): string {
  return s.replace(/(.)\1+/g, '$1');
}

function stripSpaces(s: string): string {
  return s.replace(/\s+/g, '');
}

export interface ProfanityCheckResult {
  isFlagged: boolean;
  matchedTerm?: string;
}

export function checkProfanity(
  text: string,
  bannedWords: string[] = DEFAULT_BANNED_WORDS,
  safeAllowlist: string[] = SAFE_ALLOWLIST_WORDS
): ProfanityCheckResult {
  const normalized = normalizeArabic(text);
  if (!normalized) return { isFlagged: false };

  const tokens = normalized.split(' ').filter(Boolean);
  const safeSet = new Set(safeAllowlist.map((w) => normalizeArabic(w)));
  const safeSetCollapsed = new Set(safeAllowlist.map((w) => collapseSingle(normalizeArabic(w))));

  // Remove exact safe words before checking concatenated forms
  const filteredTokens = tokens.filter(
    (t) => !safeSet.has(t) && !safeSetCollapsed.has(collapseSingle(t))
  );
  const filteredJoined = filteredTokens.join(' ');
  const filteredNoSpace = stripSpaces(filteredJoined);
  const filteredNoSpaceCollapsed = collapseSingle(filteredNoSpace);

  for (const rawTerm of bannedWords) {
    const termNorm = normalizeArabic(rawTerm);
    if (!termNorm) continue;
    const termCollapsed = collapseSingle(termNorm);
    const termNoSpace = stripSpaces(termNorm);

    // Multi-word phrase check
    if (termNorm.includes(' ')) {
      if (
        filteredJoined.includes(termNorm) ||
        collapseSingle(filteredJoined).includes(termCollapsed)
      ) {
        return { isFlagged: true, matchedTerm: rawTerm };
      }
      continue;
    }

    // Single-word boundary check (prevents matching inside innocent words like مكتب/مكسب/قصة)
    for (const token of filteredTokens) {
      const tokenCol = collapseSingle(token);
      if (
        token === termNorm ||
        tokenCol === termCollapsed ||
        // Allow common prefixes/suffixes ONLY for sufficiently long banned terms (>=4 chars)
        (termNorm.length >= 4 && (token.includes(termNorm) || tokenCol.includes(termCollapsed)))
      ) {
        return { isFlagged: true, matchedTerm: rawTerm };
      }
    }

    // Catch spaced-out single letters like "ك س م ك" or "ق ح ب ة"
    if (termNoSpace.length >= 3) {
      const spacedPattern = new RegExp(`(?:^|\\s)${termNoSpace.split('').join('\\s*')}(?:$|\\s)`);
      if (spacedPattern.test(filteredJoined)) {
        return { isFlagged: true, matchedTerm: rawTerm };
      }
    }

    // Only check full no-space string for longer unambiguous words (>=5 chars)
    if (termNoSpace.length >= 5 && (filteredNoSpace.includes(termNoSpace) || filteredNoSpaceCollapsed.includes(collapseSingle(termNoSpace)))) {
      return { isFlagged: true, matchedTerm: rawTerm };
    }
  }

  return { isFlagged: false };
}
