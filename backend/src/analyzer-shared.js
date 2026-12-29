/**
 * Shared helpers for Mode 2 (Standard) and Mode 3 (Deep) Analyzers
 */

const PRIORITY_RANK = { High: 1, Medium: 2, Low: 3 };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const FALLBACK_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest'
];

export async function callGeminiStructured(
  prompt,
  { apiKey, model = 'gemini-3.5-flash-lite', responseSchema, timeoutMs = 15000, fetchImpl = fetch }
) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const candidateModels = Array.from(new Set([model, ...FALLBACK_MODELS].filter(Boolean)));
  let lastErrorText = '';
  let lastStatus = 0;

  for (let pass = 1; pass <= 2; pass += 1) {
    for (const currentModel of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(url, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
              ...(responseSchema ? { responseSchema } : {})
            }
          })
        });

        if (response.ok) {
          const data = await response.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText) {
            throw new Error('Gemini returned an empty response.');
          }

          const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          return JSON.parse(cleaned);
        }

        lastStatus = response.status;
        lastErrorText = await response.text();

        if (lastStatus === 404 || lastStatus === 429 || lastStatus === 503) {
          continue; // Fail over immediately to next model
        }

        throw new Error(`Gemini API error (${lastStatus}): ${lastErrorText.slice(0, 300)}`);
      } catch (err) {
        if (err.name === 'AbortError') {
          lastStatus = 504;
          lastErrorText = `Timed out after ${timeoutMs}ms on ${currentModel}`;
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }

    if ((lastStatus === 429 || lastStatus === 503) && pass === 1) {
      await sleep(700);
      continue;
    }
    break;
  }

  throw new Error(`Gemini API error (${lastStatus}): ${lastErrorText.slice(0, 300)}`);
}

export function buildChecklist(evidenceCards) {
  const rows = [];
  const seen = new Set();

  for (const card of evidenceCards) {
    if (!card.isDeliverable && card.category !== 'Deliverables' && card.category !== 'Features') {
      continue;
    }
    const name = (card.deliverableName || card.title).trim();
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    rows.push({
      id: `chk_${card.id}`,
      done: false,
      deliverable: card.status === 'confirmed' ? name : `${name} (To be confirmed)`,
      definitionOfDone: card.definitionOfDone || 'To be confirmed',
      evidenceCardId: card.id
    });
  }

  return rows;
}

export function buildQuestions(evidenceCards) {
  return evidenceCards
    .filter((c) => c.status === 'unclear' || c.status === 'missing')
    .map((c) => ({
      id: `q_${c.id}`,
      evidenceCardId: c.id,
      category: c.category,
      title: c.title,
      question: c.question || `Could you clarify your requirements for "${c.title}"?`,
      whyItMatters: c.whyUnclearOrMissing || 'Needs client confirmation before final quoting.',
      priority: c.priority || 'Medium',
      sourceStatus: c.status,
      sourceTerm: c.evidenceQuote,
      selected: c.priority !== 'Low'
    }))
    .sort((a, b) => (PRIORITY_RANK[a.priority] || 9) - (PRIORITY_RANK[b.priority] || 9));
}

export function buildBrief(projectTitle, evidenceCards, checklist, questions) {
  const confirmed = evidenceCards.filter((c) => c.status === 'confirmed');
  const unresolved = evidenceCards.filter((c) => c.status !== 'confirmed');

  const confirmedTitles = confirmed.map((c) => c.title);
  const overview =
    confirmedTitles.length > 0
      ? `Based strictly on the client's message, this project covers: ${confirmedTitles.join(', ')}. Unresolved scope, timeline, and budget items remain marked "To be confirmed" pending client approval.`
      : 'No explicit project deliverables could be automatically verified from the pasted message. To be confirmed after reviewing the original request with the client.';

  const objectives =
    confirmedTitles.length > 0
      ? `- Deliver the verified scope (${confirmedTitles.slice(0, 4).join(', ')}).\n- Resolve all flagged ambiguities and missing decisions before kickoff.\n- Success metrics and launch sign-off criteria: To be confirmed.`
      : '- Clarify core project goals and expected outcomes with the client (To be confirmed).';

  const confirmedText =
    confirmed.length > 0
      ? confirmed.map((c) => `• ${c.title} — ${c.briefText} (Evidence: "${c.evidenceQuote}")`).join('\n')
      : 'No verified confirmed requirements recorded yet.';

  const unresolvedText =
    unresolved.length > 0
      ? unresolved
          .map((u) => {
            const label = u.status === 'unclear' ? 'Unclear — To be confirmed' : 'Missing — To be confirmed';
            const quotePart = u.evidenceQuote ? `Client wrote "${u.evidenceQuote}". ` : '';
            return `• [${label}] ${u.title}: ${quotePart}${u.whyUnclearOrMissing || ''}`.trim();
          })
          .join('\n')
      : 'All tracked scoping questions have been confirmed.';

  const deliverablesText =
    checklist.length > 0
      ? checklist.map((row) => `• ${row.deliverable} (Definition of done: ${row.definitionOfDone})`).join('\n')
      : 'Deliverables list: To be confirmed.';

  const clientResp = evidenceCards
    .filter((c) => c.category === 'Responsibilities' && c.status === 'confirmed')
    .map((c) => `• ${c.briefText}`);
  clientResp.push('• Timely feedback and written sign-off on unresolved brief items.');

  const devLines = [
    confirmedTitles.length > 0
      ? `• Implement verified scope items: ${confirmedTitles.slice(0, 5).join(', ')}.`
      : '• Scope of implementation: To be confirmed.',
    '• Provide updated timeline and estimate once all "To be confirmed" items are answered.',
    '• Final technical stack, testing, and deployment scope: To be confirmed.'
  ];

  const questionsText =
    questions.length > 0
      ? questions.map((q, i) => `${i + 1}. [${q.priority} · ${q.category}] ${q.question}`).join('\n')
      : 'No open client questions remaining.';

  return {
    title: projectTitle,
    overview,
    objectives,
    confirmedText,
    unresolvedText,
    deliverablesText,
    clientResponsibilities: clientResp.join('\n'),
    developerResponsibilities: devLines.join('\n'),
    questionsText,
    userEdited: false
  };
}
