import { evaluateAmbiguity } from './ambiguity-meter.js';
import { DeepAnalysisGeminiOutputSchema } from './schemas.js';
import { verifyQuotesAndDowngrade, verifyPartByPartClauses } from './quote-verifier.js';
import {
  callGeminiStructured,
  buildChecklist,
  buildQuestions,
  buildBrief
} from './analyzer-shared.js';

export function buildDeepPrompt(originalRequest, customTitle, localAnalysis) {
  const localBaseline = [];
  if (localAnalysis) {
    (localAnalysis.confirmed || []).forEach((c) => localBaseline.push(`- [Confirmed] ${c.title}`));
    (localAnalysis.unclear || []).forEach((u) => localBaseline.push(`- [Unclear] ${u.title}`));
    (localAnalysis.missing || []).forEach((m) => localBaseline.push(`- [Missing] ${m.title}`));
  }

  return `You are BriefReady's Mode 3 Deep Analyzer—the most thorough scoping & risk-analysis engine.
Your job is to produce an exhaustive, strictly evidence-grounded analysis that goes far deeper than surface-level extraction.

${localBaseline.length > 0 ? `BASELINE ITEMS ALREADY DETECTED (ensure every one of these is covered AND deepened—do not drop any):\n${localBaseline.join('\n')}\n` : ''}
DEEP ANALYSIS REQUIREMENTS:
1. ZERO INVENTED ASSUMPTIONS: Never invent facts, dates, budgets, tech stacks, or features not explicitly stated.
2. VERBATIM EVIDENCE: Every "confirmed" or "unclear" item MUST have an exact verbatim substring from the client's message in "evidenceQuote".
3. DECOMPOSE COMPLEX FEATURES: For every major feature requested (e.g., payments, auth, booking, e-commerce, dashboard), extract BOTH the confirmed feature AND its missing sub-decisions (e.g., gateway/currency/refunds for payments; auth method/roles/reset for accounts; CMS/shipping/inventory for e-commerce).
4. NON-FUNCTIONAL & RISK AUDIT: Explicitly flag missing Timeline/Milestones, Budget, Hosting/Domain, Content/Asset Ownership, Responsive/Accessibility/QA Acceptance Criteria, and Security/Maintenance scope as "missing" with prioritized client questions.
5. PART-BY-PART CLAUSE BREAKDOWN: Split the client's message into sequential verbatim clauses ("partByPart"), each with an exact "sourceClause" from the text, a concise "summary", "status", and linked "relatedItemIds".
6. DELIVERABLES: For explicit deliverables/features, set "isDeliverable": true, "deliverableName": short name, and "definitionOfDone": "To be confirmed".
${customTitle ? `7. CUSTOM TITLE PROVIDED: "${customTitle}"` : ''}

Return ONLY valid JSON matching the enforced schema.

CLIENT REQUEST:
"""
${originalRequest}
"""`;
}

/**
 * Run the full Mode 3 Deep Analyzer pipeline:
 * 1. Ambiguity Meter
 * 2. One Server-side Gemini Call
 * 3. Zod Schema Validation
 * 4. Quote Verification ("Not found means downgrade")
 * 5. Build Evidence Cards, Checklist Table, Questions & Honest Brief
 */
/**
 * Gemini Cookbook `responseSchema` for Mode 3 structured output.
 * Enforces enum values and required fields at generation time before Zod validation.
 */
export const MODE3_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    projectTitle: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          category: {
            type: 'STRING',
            enum: [
              'Deliverables',
              'Features',
              'Timeline',
              'Budget',
              'Design & UX',
              'Technical & Hosting',
              'Responsibilities',
              'Scope'
            ]
          },
          title: { type: 'STRING' },
          status: { type: 'STRING', enum: ['confirmed', 'unclear', 'missing'] },
          briefText: { type: 'STRING' },
          evidenceQuote: { type: 'STRING', nullable: true },
          whyUnclearOrMissing: { type: 'STRING', nullable: true },
          question: { type: 'STRING', nullable: true },
          priority: { type: 'STRING', enum: ['High', 'Medium', 'Low'] },
          isDeliverable: { type: 'BOOLEAN' },
          deliverableName: { type: 'STRING', nullable: true },
          definitionOfDone: { type: 'STRING' }
        },
        required: ['id', 'category', 'title', 'status', 'briefText', 'priority', 'isDeliverable', 'definitionOfDone']
      }
    },
    partByPart: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          partIndex: { type: 'INTEGER' },
          sourceClause: { type: 'STRING' },
          summary: { type: 'STRING' },
          status: { type: 'STRING', enum: ['confirmed', 'unclear', 'missing'] },
          relatedItemIds: { type: 'ARRAY', items: { type: 'STRING' } }
        },
        required: ['partIndex', 'sourceClause', 'summary', 'status', 'relatedItemIds']
      }
    }
  },
  required: ['projectTitle', 'items', 'partByPart']
};

export async function runDeepAnalysis({
  originalRequest,
  customTitle,
  localAnalysis,
  apiKey,
  model,
  fetchImpl
}) {
  const ambiguity = evaluateAmbiguity(originalRequest);
  const prompt = buildDeepPrompt(originalRequest, customTitle, localAnalysis);

  const rawGeminiJson = await callGeminiStructured(prompt, {
    apiKey,
    model,
    responseSchema: MODE3_RESPONSE_SCHEMA,
    fetchImpl
  });

  // Step 4: Strict Zod Validation
  const validated = DeepAnalysisGeminiOutputSchema.parse(rawGeminiJson);

  // Step 5: Verify Quotes & Part-by-Part Clauses ("Not found means downgrade")
  const { items: verifiedCards, stats: verification } = verifyQuotesAndDowngrade(
    validated.items,
    originalRequest
  );
  const verifiedParts = verifyPartByPartClauses(validated.partByPart, originalRequest);

  const projectTitle = customTitle || validated.projectTitle;
  const checklist = buildChecklist(verifiedCards);
  const questions = buildQuestions(verifiedCards);
  const brief = buildBrief(projectTitle, verifiedCards, checklist, questions);

  return {
    engine: 'mode3_deep_analyzer',
    ambiguity,
    projectTitle,
    originalRequest,
    evidenceCards: verifiedCards,
    checklist,
    questions,
    partByPart: verifiedParts,
    brief,
    verification
  };
}
