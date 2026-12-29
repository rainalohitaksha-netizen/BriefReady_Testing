/**
 * Ambiguity Meter — Centerpiece Gatekeeper & Mode Router
 *
 * Runs FIRST on raw pasted client text (before Mode 1).
 * Pure zero-dependency JS — external repos (zod, fuse.js) are reserved for Mode 3 only.
 * Scores ambiguity/risk (0–100) and assigns the request to:
 *   - Level 1 (0–30):   mode1_local_js
 *   - Level 2 (31–65):  mode2_local_js_gemini
 *   - Level 3 (66–100): mode3_deep_analyzer
 */

const VAGUE_TERMS = [
  'modern', 'sleek', 'clean', 'minimal', 'simple', 'user-friendly',
  'intuitive', 'nice', 'good', 'great', 'professional', 'attractive',
  'asap', 'soon', 'quickly', 'fast', 'urgent', 'urgently',
  'etc', 'stuff', 'things', 'somehow', 'maybe', 'probably', 'roughly', 'around'
];

const ANCHOR_CHECKS = [
  {
    id: 'deadline',
    label: 'Concrete timeline / deadline',
    weight: 14,
    regex: /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d{4}-\d{2}-\d{2}|\d+\s+(?:days?|weeks?|months?)|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|next\s+week|end\s+of\s+month))\b/i
  },
  {
    id: 'budget',
    label: 'Budget or pricing range',
    weight: 14,
    regex: /(?:[$€£₹]\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*\s*(?:usd|eur|gbp|inr|dollars?|rupees?)\b|\bbudget\s*(?:is|of|:)?\s*\d+)/i
  },
  {
    id: 'audience',
    label: 'Target users / roles',
    weight: 10,
    regex: /\b(?:customers?|clients?|users?|admins?|staff|team|patients?|students?|members?|vendors?|b2b|b2c)\b/i
  },
  {
    id: 'assets',
    label: 'Content & asset ownership',
    weight: 9,
    regex: /\b(?:we(?:'ll|\s+will)\s+(?:send|provide|supply|share)|our\s+(?:copy|text|images|photos|logo|brand)|will\s+handle\s+the\s+content)\b/i
  },
  {
    id: 'platform',
    label: 'Platform, hosting, or tech constraints',
    weight: 9,
    regex: /\b(?:wordpress|shopify|webflow|react|next\.?js|vue|supabase|firebase|stripe|paypal|razorpay|ios|android|mobile|domain|hosting|aws|vercel)\b/i
  },
  {
    id: 'acceptance',
    label: 'Acceptance criteria / definition of done',
    weight: 8,
    regex: /\b(?:responsive|mobile-friendly|wcag|accessibility|seo|staging|qa|testing|sign-?off|approval|acceptance\s+criteria|revisions?)\b/i
  }
];

const COMPLEXITY_PATTERNS = [
  { label: 'Online payments / checkout', regex: /\b(?:payments?|checkout|stripe|paypal|razorpay|billing|subscriptions?)\b/i, weight: 8 },
  { label: 'User accounts / auth', regex: /\b(?:accounts?|login|sign\s*up|auth(?:entication)?|roles?|permissions?)\b/i, weight: 7 },
  { label: 'Booking / scheduling logic', regex: /\b(?:booking|appointments?|calendar|scheduling|reminders?)\b/i, weight: 7 },
  { label: 'Dashboard / admin portal', regex: /\b(?:dashboard|admin\s+panel|portal|analytics|reporting)\b/i, weight: 7 },
  { label: 'External integrations / APIs', regex: /\b(?:api|integrat(?:e|ion)|crm|erp|sync|webhook|migration)\b/i, weight: 8 }
];

function clamp(num, min, max) {
  return Math.max(min, Math.min(max, num));
}

function detectVagueTerms(text) {
  const found = new Map();

  // Exact word-boundary matches (pure JS, zero external dependencies)
  for (const term of VAGUE_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'gi');
    const matches = text.match(re);
    if (matches && matches.length > 0) {
      found.set(term, { term, match: matches[0], matchType: 'exact' });
    }
  }

  return Array.from(found.values());
}

/**
 * Evaluate raw client request and determine Ambiguity Score (0-100) + Target Mode.
 * @param {string} rawText
 * @returns {object}
 */
export function evaluateAmbiguity(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      score: 100,
      level: 3,
      zone: 'high',
      recommendedMode: 'mode3_deep_analyzer',
      modeLabel: 'Local + JS + Gemini + Deep Analyzer',
      reasons: ['Request text is empty — full clarification required.'],
      signals: {
        vagueTerms: [],
        missingAnchors: ANCHOR_CHECKS.map((a) => a.label),
        complexityHits: [],
        wordCount: 0,
        clauseCount: 0
      }
    };
  }

  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const clauses = text.split(/[.!?\n;]+/).map((s) => s.trim()).filter(Boolean);
  const clauseCount = clauses.length;

  const vagueTerms = detectVagueTerms(text);
  const missingAnchors = [];
  let missingScore = 0;

  for (const anchor of ANCHOR_CHECKS) {
    if (!anchor.regex.test(text)) {
      missingAnchors.push(anchor.label);
      missingScore += anchor.weight;
    }
  }

  const complexityHits = [];
  let complexityScore = 0;
  for (const item of COMPLEXITY_PATTERNS) {
    if (item.regex.test(text)) {
      complexityHits.push(item.label);
      complexityScore += item.weight;
    }
  }

  // Vague terms contribution (capped at 32)
  const vagueScore = Math.min(32, vagueTerms.length * 9);

  // Under-specification penalty if request is very brief (< 15 words)
  const brevityPenalty = wordCount < 10 ? 18 : wordCount < 18 ? 10 : 0;

  // Multi-clause density without anchors adds risk
  const densityPenalty = clauseCount >= 4 && missingAnchors.length >= 3 ? 10 : 0;

  const rawScore = Math.round(
    vagueScore + missingScore + Math.min(24, complexityScore) + brevityPenalty + densityPenalty
  );

  // Genuine 0-100 score: 0 is only reached when all 6 anchors pass with 0 vague terms and 0 complexity/brevity penalties
  const score = clamp(rawScore, 0, 100);

  let level = 1;
  let zone = 'low';
  let recommendedMode = 'mode1_local_js';
  let modeLabel = 'Local + JS';

  if (score >= 66) {
    level = 3;
    zone = 'high';
    recommendedMode = 'mode3_deep_analyzer';
    modeLabel = 'Local + JS + Gemini + Deep Analyzer';
  } else if (score >= 31) {
    level = 2;
    zone = 'medium';
    recommendedMode = 'mode2_local_js_gemini';
    modeLabel = 'Local + JS + Gemini';
  }

  const reasons = [];
  if (vagueTerms.length > 0) {
    reasons.push(
      `${vagueTerms.length} vague/subjective term${vagueTerms.length > 1 ? 's' : ''} detected (${vagueTerms.slice(0, 4).map((v) => `"${v.match}"`).join(', ')})`
    );
  }
  if (missingAnchors.length > 0) {
    reasons.push(`Missing ${missingAnchors.length} key scoping anchor${missingAnchors.length > 1 ? 's' : ''}: ${missingAnchors.slice(0, 3).join(', ')}`);
  }
  if (complexityHits.length > 0) {
    reasons.push(`Complex scope detected: ${complexityHits.join(', ')}`);
  }
  if (brevityPenalty > 0) {
    reasons.push(`Very brief request (${wordCount} words) leaves major decisions open`);
  }
  if (reasons.length === 0) {
    reasons.push('Clear, concrete requirements with low ambiguity');
  }

  return {
    score,
    level,
    zone,
    recommendedMode,
    modeLabel,
    reasons,
    signals: {
      vagueTerms,
      missingAnchors,
      complexityHits,
      wordCount,
      clauseCount
    }
  };
}
