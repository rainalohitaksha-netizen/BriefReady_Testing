import Fuse from 'fuse.js/basic';

/**
 * Quote Verification Guardrail ("Not found means downgrade")
 *
 * Verifies every evidenceQuote returned by Gemini against the client's originalRequest.
 * If a quote is missing or cannot be verified in originalRequest, the item is
 * automatically downgraded so no invented assumption is ever marked Confirmed.
 */

function normalizeText(str) {
  return String(str || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildClauseIndex(originalRequest) {
  const chunks = String(originalRequest || '')
    .split(/[.!?\n,;]+/)
    .map((c) => normalizeText(c))
    .filter((c) => c.length >= 3);

  return new Fuse(
    chunks.map((text) => ({ text })),
    { keys: ['text'], threshold: 0.2, includeScore: true }
  );
}

/**
 * Verify whether a quote exists in originalRequest.
 * @param {string} quote
 * @param {string} originalRequest
 * @param {Fuse} clauseFuse
 */
export function verifySingleQuote(quote, originalRequest, clauseFuse) {
  const normQuote = normalizeText(quote);
  const normReq = normalizeText(originalRequest);

  if (!normQuote || normQuote.length < 2) {
    return { verified: false, matchType: 'empty', matchedText: null };
  }

  // 1. Exact case-insensitive substring match
  const idx = normReq.toLowerCase().indexOf(normQuote.toLowerCase());
  if (idx !== -1) {
    return {
      verified: true,
      matchType: 'exact',
      matchedText: normReq.slice(idx, idx + normQuote.length)
    };
  }

  // 2. Fuzzy fallback via fuse.js/basic for minor punctuation/wording variance
  if (clauseFuse && normQuote.length >= 6) {
    const results = clauseFuse.search(normQuote);
    if (results.length > 0 && results[0].score !== undefined && results[0].score <= 0.18) {
      return {
        verified: true,
        matchType: 'fuzzy',
        matchedText: results[0].item.text
      };
    }
  }

  return { verified: false, matchType: 'not_found', matchedText: null };
}

/**
 * Verify all Gemini-extracted items against originalRequest.
 * Rule: "Not found means downgrade"
 *   - confirmed + unverified quote -> downgraded to 'unclear' (needs client confirmation)
 *   - unclear + unverified quote   -> kept 'unclear' or downgraded to 'missing' with note
 *
 * @param {Array} items
 * @param {string} originalRequest
 */
export function verifyQuotesAndDowngrade(items, originalRequest) {
  const clauseFuse = buildClauseIndex(originalRequest);
  let downgradedCount = 0;

  const verifiedItems = items.map((item) => {
    if (item.status === 'missing') {
      return {
        ...item,
        evidenceQuote: null,
        sourceType: 'missing',
        downgraded: false,
        verificationStatus: 'not_applicable'
      };
    }

    const check = verifySingleQuote(item.evidenceQuote, originalRequest, clauseFuse);

    if (check.verified) {
      return {
        ...item,
        evidenceQuote: check.matchedText,
        sourceType: 'verbatim',
        downgraded: false,
        verificationStatus: check.matchType === 'exact' ? 'verified_exact' : 'verified_fuzzy'
      };
    }

    // Not found -> downgrade!
    downgradedCount += 1;
    const wasConfirmed = item.status === 'confirmed';
    const nextStatus = wasConfirmed ? 'unclear' : 'missing';

    return {
      ...item,
      status: nextStatus,
      evidenceQuote: null,
      sourceType: 'downgraded',
      downgraded: true,
      verificationStatus: 'downgraded_not_found',
      whyUnclearOrMissing:
        (item.whyUnclearOrMissing ? item.whyUnclearOrMissing + ' ' : '') +
        '[Downgraded: cited phrase was not found verbatim in the client request.]',
      question:
        item.question ||
        `Could you confirm your exact requirements for "${item.title}"?`
    };
  });

  return {
    items: verifiedItems,
    stats: {
      total: verifiedItems.length,
      downgradedCount
    }
  };
}

/**
 * Verify partByPart[].sourceClause against originalRequest.
 * Any clause not found in originalRequest is downgraded to 'unclear' and marked unverified.
 */
export function verifyPartByPartClauses(partByPart, originalRequest) {
  const clauseFuse = buildClauseIndex(originalRequest);
  return (partByPart || []).map((part) => {
    const check = verifySingleQuote(part.sourceClause, originalRequest, clauseFuse);
    if (check.verified) {
      return {
        ...part,
        sourceClause: check.matchedText,
        verified: true
      };
    }
    return {
      ...part,
      status: part.status === 'confirmed' ? 'unclear' : part.status,
      verified: false
    };
  });
}
