import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAmbiguity } from '../src/ambiguity-meter.js';
import { verifyQuotesAndDowngrade } from '../src/quote-verifier.js';
import { runStandardAnalysis } from '../src/standard-analyzer.js';
import { runDeepAnalysis } from '../src/deep-analyzer.js';

test('Ambiguity Meter routes clear concrete request to Level 1 (Local + JS)', () => {
  const clearRequest =
    'Build a 5-page WordPress website for our dental clinic customers by May 15 with a $3,000 budget. ' +
    'Include a contact form and clinic hours page. We will send all copy, logo, and photos by May 1, and we already own the domain and hosting.';
  const res = evaluateAmbiguity(clearRequest);

  assert.equal(res.level, 1);
  assert.equal(res.zone, 'low');
  assert.equal(res.recommendedMode, 'mode1_local_js');
  assert.ok(res.score <= 30, `Expected score <= 30, got ${res.score}`);
});

test('Ambiguity Meter routes moderately vague request to Level 2 (Local + JS + Gemini)', () => {
  const mediumRequest =
    'Build a clean appointment booking portal for our clients by June 10 on WordPress. ' +
    'Clients should book appointments and get email reminders. We will send the service info.';
  const res = evaluateAmbiguity(mediumRequest);

  assert.equal(res.level, 2);
  assert.equal(res.zone, 'medium');
  assert.equal(res.recommendedMode, 'mode2_local_js_gemini');
  assert.ok(res.score >= 31 && res.score <= 65, `Expected score 31-65, got ${res.score}`);
});

test('Ambiguity Meter routes vague + missing + complex request to Level 3 (Deep Analyzer)', () => {
  const vagueRequest =
    'Build an e-commerce website with online payment and user accounts. Make it modern, sleek, and simple, and finish ASAP.';
  const res = evaluateAmbiguity(vagueRequest);

  assert.equal(res.level, 3);
  assert.equal(res.zone, 'high');
  assert.equal(res.recommendedMode, 'mode3_deep_analyzer');
  assert.ok(res.score >= 66, `Expected score >= 66, got ${res.score}`);
});

test('Quote Verifier keeps verbatim quotes and downgrades hallucinated quotes', () => {
  const originalRequest = 'Build an e-commerce website with product pages. Make it modern and finish ASAP.';
  const mockItems = [
    {
      id: 'item_1',
      category: 'Deliverables',
      title: 'E-commerce website',
      status: 'confirmed',
      briefText: 'Build an e-commerce website.',
      evidenceQuote: 'e-commerce website',
      whyUnclearOrMissing: null,
      question: null,
      priority: 'High',
      isDeliverable: true,
      deliverableName: 'E-commerce website',
      definitionOfDone: 'To be confirmed'
    },
    {
      id: 'item_2',
      category: 'Budget',
      title: 'Confirmed $5,000 budget',
      status: 'confirmed',
      briefText: 'Client approved a $5,000 budget.',
      evidenceQuote: 'our budget is $5,000', // Hallucinated quote!
      whyUnclearOrMissing: null,
      question: null,
      priority: 'High',
      isDeliverable: false,
      deliverableName: null,
      definitionOfDone: 'To be confirmed'
    }
  ];

  const { items, stats } = verifyQuotesAndDowngrade(mockItems, originalRequest);

  assert.equal(stats.downgradedCount, 1);
  assert.equal(items[0].status, 'confirmed');
  assert.equal(items[0].downgraded, false);
  assert.equal(items[0].sourceType, 'verbatim');

  assert.equal(items[1].status, 'unclear');
  assert.equal(items[1].downgraded, true);
  assert.equal(items[1].sourceType, 'downgraded');
  assert.equal(items[1].evidenceQuote, null);
});

test('Mode 3 Deep Analyzer validates with Zod, downgrades bad quotes, and builds handoff payload', async () => {
  const originalRequest = 'We need a modern booking portal with online payment ASAP.';
  const fakeGeminiPayload = {
    projectTitle: 'Booking Portal',
    items: [
      {
        id: 'item_1',
        category: 'Deliverables',
        title: 'Booking portal',
        status: 'confirmed',
        briefText: 'Build a booking portal.',
        evidenceQuote: 'booking portal',
        whyUnclearOrMissing: null,
        question: null,
        priority: 'High',
        isDeliverable: true,
        deliverableName: 'Booking portal',
        definitionOfDone: 'To be confirmed'
      },
      {
        id: 'item_2',
        category: 'Design & UX',
        title: 'Modern design',
        status: 'unclear',
        briefText: 'Client requested a modern look.',
        evidenceQuote: 'modern',
        whyUnclearOrMissing: '"modern" is subjective.',
        question: 'Can you share 2-3 reference sites you like?',
        priority: 'Medium',
        isDeliverable: false,
        deliverableName: null,
        definitionOfDone: 'To be confirmed'
      },
      {
        id: 'item_3',
        category: 'Technical & Hosting',
        title: 'iOS native app',
        status: 'confirmed',
        briefText: 'Deliver an iOS native app.',
        evidenceQuote: 'build a native iOS app', // Not in originalRequest -> must downgrade
        whyUnclearOrMissing: null,
        question: null,
        priority: 'High',
        isDeliverable: true,
        deliverableName: 'iOS native app',
        definitionOfDone: 'To be confirmed'
      }
    ],
    partByPart: [
      {
        partIndex: 1,
        sourceClause: 'We need a modern booking portal with online payment ASAP.',
        summary: 'Core booking portal + payment requested, but design and timeline are vague.',
        status: 'unclear',
        relatedItemIds: ['item_1', 'item_2']
      }
    ]
  };

  let capturedGenConfig = null;
  const mockFetch = async (_url, opts) => {
    capturedGenConfig = JSON.parse(opts.body).generationConfig;
    return {
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: JSON.stringify(fakeGeminiPayload) }] } }]
      })
    };
  };

  const result = await runDeepAnalysis({
    originalRequest,
    apiKey: 'test-key',
    fetchImpl: mockFetch
  });

  assert.equal(capturedGenConfig.responseMimeType, 'application/json');
  assert.ok(capturedGenConfig.responseSchema, 'Mode 3 should send Gemini Cookbook responseSchema');

  assert.equal(result.engine, 'mode3_deep_analyzer');
  assert.equal(result.ambiguity.level, 3);
  assert.equal(result.verification.downgradedCount, 1);
  assert.equal(result.evidenceCards[0].status, 'confirmed');
  assert.equal(result.evidenceCards[2].status, 'unclear');
  assert.equal(result.evidenceCards[2].downgraded, true);
  assert.ok(result.checklist.length >= 1);
  assert.equal(result.checklist[0].evidenceCardId, 'item_1');
  assert.ok(result.questions.length >= 2);
  assert.equal(result.partByPart.length, 1);
  assert.ok(result.brief.confirmedText.includes('Booking portal'));
});

test('Mode 2 Standard Analyzer (pure JS + Gemini) incorporates local findings and downgrades bad quotes', async () => {
  const originalRequest =
    'Build a clean appointment booking portal for our clients by June 10 on WordPress. We will send the service info.';
  const fakeMode2Payload = {
    projectTitle: 'Client Booking Portal',
    items: [
      {
        id: 'item_1',
        category: 'Deliverables',
        title: 'Appointment booking portal',
        status: 'confirmed',
        briefText: 'Build an appointment booking portal on WordPress.',
        evidenceQuote: 'appointment booking portal',
        whyUnclearOrMissing: null,
        question: null,
        priority: 'High',
        isDeliverable: true,
        deliverableName: 'Appointment booking portal',
        definitionOfDone: 'To be confirmed'
      },
      {
        id: 'item_2',
        category: 'Budget',
        title: 'Fixed $2,500 budget',
        status: 'confirmed',
        briefText: 'Budget is $2,500.',
        evidenceQuote: 'budget is $2,500', // Not in originalRequest -> must downgrade
        whyUnclearOrMissing: null,
        question: null,
        priority: 'High',
        isDeliverable: false,
        deliverableName: null,
        definitionOfDone: 'To be confirmed'
      }
    ]
  };

  let capturedPrompt = '';
  const mockFetch = async (_url, opts) => {
    capturedPrompt = JSON.parse(opts.body).contents[0].parts[0].text;
    return {
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: JSON.stringify(fakeMode2Payload) }] } }]
      })
    };
  };

  const result = await runStandardAnalysis({
    originalRequest,
    localAnalysis: {
      confirmed: [{ title: 'Appointment booking application' }],
      unclear: [{ title: 'Clean design' }],
      missing: [{ title: 'Budget' }]
    },
    apiKey: 'test-key',
    fetchImpl: mockFetch
  });

  assert.equal(result.engine, 'mode2_local_js_gemini');
  assert.equal(result.ambiguity.level, 2);
  assert.ok(capturedPrompt.includes('Appointment booking application'));
  assert.equal(result.mode2Summary.localTotal, 3);
  assert.equal(result.mode2Summary.netNewCount, 2);
  assert.equal(result.mode2Summary.totalAfterMerge, 5);
  assert.equal(result.verification.downgradedCount, 1);
  // First 3 cards are Local JS base, next 2 are net-new Gemini additions
  assert.equal(result.evidenceCards[0].sourceType, 'local_js');
  assert.equal(result.evidenceCards[3].status, 'confirmed');
  assert.equal(result.evidenceCards[3].sourceType, 'gemini_addition');
  assert.equal(result.evidenceCards[4].status, 'unclear');
  assert.equal(result.evidenceCards[4].downgraded, true);
  assert.equal(result.partByPart, undefined);
});
