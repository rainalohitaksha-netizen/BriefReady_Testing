import { evaluateAmbiguity } from './ambiguity-meter.js';
import {
  callGeminiStructured,
  buildChecklist,
  buildQuestions,
  buildBrief
} from './analyzer-shared.js';

const VALID_STATUSES = new Set(['confirmed', 'unclear', 'missing']);
const VALID_PRIORITIES = new Set(['High', 'Medium', 'Low']);

function normalizeLocalAnalysis(localAnalysis) {
  if (!localAnalysis || typeof localAnalysis !== 'object') return [];
  const cards = [];

  (localAnalysis.confirmed || []).forEach((c, idx) => {
    cards.push({
      id: String(c.id || `local_c_${idx + 1}`),
      category: String(c.category || 'Scope'),
      title: String(c.title || 'Confirmed requirement'),
      status: 'confirmed',
      briefText: String(c.description || c.title || ''),
      evidenceQuote: c.quote || null,
      whyUnclearOrMissing: null,
      question: null,
      priority: 'High',
      isDeliverable: Boolean(c.deliverable || c.category === 'Deliverables' || c.category === 'Features'),
      deliverableName: c.deliverable || null,
      definitionOfDone: 'To be confirmed',
      sourceType: 'local_js',
      downgraded: false
    });
  });

  (localAnalysis.unclear || []).forEach((u, idx) => {
    cards.push({
      id: String(u.id || `local_u_${idx + 1}`),
      category: String(u.category || 'Design & UX'),
      title: String(u.title || 'Unclear requirement'),
      status: 'unclear',
      briefText: String(u.whyUnclear || `Clarify "${u.quote || u.title}".`),
      evidenceQuote: u.quote || u.term || null,
      whyUnclearOrMissing: u.whyUnclear || 'Vague wording requires clarification.',
      question: u.question || null,
      priority: VALID_PRIORITIES.has(u.priority) ? u.priority : 'Medium',
      isDeliverable: false,
      deliverableName: null,
      definitionOfDone: 'To be confirmed',
      sourceType: 'local_js',
      downgraded: false
    });
  });

  (localAnalysis.missing || []).forEach((m, idx) => {
    cards.push({
      id: String(m.id || `local_m_${idx + 1}`),
      category: String(m.category || 'Scope'),
      title: String(m.title || 'Missing decision'),
      status: 'missing',
      briefText: String(m.explanation || m.title || 'To be confirmed.'),
      evidenceQuote: null,
      whyUnclearOrMissing: m.explanation || 'Not specified in the client request.',
      question: m.question || null,
      priority: VALID_PRIORITIES.has(m.priority) ? m.priority : 'Medium',
      isDeliverable: false,
      deliverableName: null,
      definitionOfDone: 'To be confirmed',
      sourceType: 'local_js',
      downgraded: false
    });
  });

  return cards;
}

export function buildStandardPrompt(originalRequest, customTitle, localCards) {
  const alreadyCovered = localCards.length
    ? localCards.map((c) => `- [${c.status.toUpperCase()}] ${c.title}`).join('\n')
    : 'None';

  return `You are BriefReady's Mode 2 Standard Analyzer (Local + JS + Gemini).
A deterministic Local JS engine ALREADY extracted the items below. Do NOT repeat, duplicate, or rename those items!

ALREADY EXTRACTED BY LOCAL JS (DO NOT REPEAT):
${alreadyCovered}

YOUR JOB:
Return ONLY **NET-NEW** findings that Local JS MISSED—specifically:
1. Hidden workflow edge cases (e.g., cancellations, rescheduling, timezones, buffer times, multi-step flows).
2. Implicit technical/integration needs (e.g., SMTP/email service, calendar sync, plugin licensing, payment gateway fees).
3. Unstated user roles/permissions (e.g., staff vs. admin vs. client views).
4. Subtle ambiguities or implied deliverables that regex missed.

STRICT RULES:
- ZERO INVENTED ASSUMPTIONS: Never invent facts, dates, budgets, or features not stated.
- VERBATIM EVIDENCE: Every "confirmed" or "unclear" item MUST include an exact verbatim substring from the client's message in "evidenceQuote".
- MISSING ITEMS: Set "evidenceQuote": null for "missing" items.
- Return 2 to 6 high-value NET-NEW items (or [] if nothing was missed).
${customTitle ? `- CUSTOM TITLE: "${customTitle}"` : ''}

Return ONLY valid JSON:
{
  "projectTitle": "Short descriptive title",
  "items": [
    {
      "id": "gem_1",
      "category": "Deliverables | Features | Timeline | Budget | Design & UX | Technical & Hosting | Responsibilities | Scope",
      "title": "Short net-new title",
      "status": "confirmed | unclear | missing",
      "briefText": "One clear, honest brief line",
      "evidenceQuote": "exact verbatim quote from client text or null if missing",
      "whyUnclearOrMissing": "Why this is unclear/missing or null if confirmed",
      "question": "Clarification question for client or null if confirmed",
      "priority": "High | Medium | Low",
      "isDeliverable": false,
      "deliverableName": null,
      "definitionOfDone": "To be confirmed"
    }
  ]
}

CLIENT REQUEST:
"""
${originalRequest}
"""`;
}

/**
 * Plain JS validation + verbatim substring check for Mode 2 (no external repos).
 */
function validateAndVerifyMode2(rawJson, originalRequest, existingTitlesSet) {
  if (!rawJson || typeof rawJson !== 'object' || !Array.isArray(rawJson.items)) {
    throw new Error('Mode 2 Gemini response missing items array.');
  }

  const normReq = String(originalRequest || '').replace(/\s+/g, ' ').toLowerCase();
  let downgradedCount = 0;
  const netNewCards = [];

  rawJson.items.forEach((item, idx) => {
    const title = String(item?.title || 'Additional finding').trim();
    if (existingTitlesSet.has(title.toLowerCase())) {
      return; // Skip duplicates of Local JS items
    }
    existingTitlesSet.add(title.toLowerCase());

    const status = VALID_STATUSES.has(item?.status) ? item.status : 'unclear';
    const priority = VALID_PRIORITIES.has(item?.priority) ? item.priority : 'Medium';
    const quote = typeof item?.evidenceQuote === 'string' ? item.evidenceQuote.trim() : null;

    if (status === 'missing') {
      netNewCards.push({
        id: String(item?.id || `gem_${idx + 1}`),
        category: String(item?.category || 'Scope'),
        title,
        status: 'missing',
        briefText: String(item?.briefText || 'To be confirmed.'),
        evidenceQuote: null,
        whyUnclearOrMissing: item?.whyUnclearOrMissing || null,
        question: item?.question || null,
        priority,
        isDeliverable: Boolean(item?.isDeliverable),
        deliverableName: item?.deliverableName || null,
        definitionOfDone: String(item?.definitionOfDone || 'To be confirmed'),
        sourceType: 'gemini_addition',
        downgraded: false
      });
      return;
    }

    const normQuote = quote ? quote.replace(/\s+/g, ' ').toLowerCase() : '';
    const found = normQuote.length >= 2 && normReq.includes(normQuote);

    if (found) {
      netNewCards.push({
        id: String(item?.id || `gem_${idx + 1}`),
        category: String(item?.category || 'Scope'),
        title,
        status,
        briefText: String(item?.briefText || ''),
        evidenceQuote: quote,
        whyUnclearOrMissing: item?.whyUnclearOrMissing || null,
        question: item?.question || null,
        priority,
        isDeliverable: Boolean(item?.isDeliverable),
        deliverableName: item?.deliverableName || null,
        definitionOfDone: String(item?.definitionOfDone || 'To be confirmed'),
        sourceType: 'gemini_addition',
        downgraded: false
      });
      return;
    }

    downgradedCount += 1;
    netNewCards.push({
      id: String(item?.id || `gem_${idx + 1}`),
      category: String(item?.category || 'Scope'),
      title,
      status: status === 'confirmed' ? 'unclear' : 'missing',
      briefText: String(item?.briefText || ''),
      evidenceQuote: null,
      whyUnclearOrMissing:
        (item?.whyUnclearOrMissing ? item.whyUnclearOrMissing + ' ' : '') +
        '[Downgraded: cited phrase was not found verbatim in the client request.]',
      question: item?.question || `Could you confirm your exact requirements for "${title}"?`,
      priority,
      isDeliverable: Boolean(item?.isDeliverable),
      deliverableName: item?.deliverableName || null,
      definitionOfDone: String(item?.definitionOfDone || 'To be confirmed'),
      sourceType: 'downgraded',
      downgraded: true
    });
  });

  return {
    projectTitle: String(rawJson.projectTitle || 'Project Brief'),
    netNewCards,
    downgradedCount
  };
}

/**
 * Run Mode 2 Standard Analyzer (Local + JS + Gemini):
 * Keeps Local JS findings as base, asks Gemini strictly for NET-NEW catches, and merges them.
 */
export async function runStandardAnalysis({
  originalRequest,
  customTitle,
  localAnalysis,
  apiKey,
  model,
  fetchImpl
}) {
  const ambiguity = evaluateAmbiguity(originalRequest);
  const localCards = normalizeLocalAnalysis(localAnalysis);
  const existingTitlesSet = new Set(localCards.map((c) => c.title.toLowerCase()));

  const prompt = buildStandardPrompt(originalRequest, customTitle, localCards);
  const rawGeminiJson = await callGeminiStructured(prompt, { apiKey, model, fetchImpl });

  const { projectTitle: rawTitle, netNewCards, downgradedCount } = validateAndVerifyMode2(
    rawGeminiJson,
    originalRequest,
    existingTitlesSet
  );

  const mergedCards = [...localCards, ...netNewCards];
  const projectTitle = customTitle || rawTitle;
  const checklist = buildChecklist(mergedCards);
  const questions = buildQuestions(mergedCards);
  const brief = buildBrief(projectTitle, mergedCards, checklist, questions);

  return {
    engine: 'mode2_local_js_gemini',
    ambiguity,
    projectTitle,
    originalRequest,
    evidenceCards: mergedCards,
    checklist,
    questions,
    brief,
    mode2Summary: {
      localTotal: localCards.length,
      netNewCount: netNewCards.length,
      totalAfterMerge: mergedCards.length,
      downgradedCount,
      addedTitles: netNewCards.map((c) => `[${c.status.toUpperCase()}] ${c.title}`)
    },
    verification: {
      total: mergedCards.length,
      downgradedCount
    }
  };
}
