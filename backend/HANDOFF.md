# BriefReady Backend — Ambiguity Meter & Mode 3 Handoff Guide

This folder contains the standalone backend for **BriefReady's Ambiguity Meter** (the centerpiece gatekeeper), **Mode 2 (Standard Analyzer: Local + JS + Gemini)**, and **Mode 3 (Deep Analyzer)**.
No existing frontend files were modified, and no database tables are created here—use this contract to integrate with the frontend and Supabase.

---

## 1. Quick Start

```bash
cd backend
npm install
cp .env.example .env   # Add GEMINI_API_KEY_MODE2 and GEMINI_API_KEY_MODE3
npm test               # Run unit tests
npm start              # Starts API on http://127.0.0.1:8787
```

---

## 2. Intended Pipeline Flow

1. **User pastes raw request text** in the frontend.
2. **Call `POST /api/ambiguity` FIRST** (before running Mode 1):
   - Inspects `level` (`1`, `2`, or `3`) and `recommendedMode`:
     - `level: 1` (`score 0–30`) → Run **Mode 1 (`Local + JS`)** in the browser.
     - `level: 2` (`score 31–65`) → Call **`POST /api/analyze/standard`** (**Mode 2: Local + JS + Gemini**).
     - `level: 3` (`score 66–100`) → Call **`POST /api/analyze/deep`** (**Mode 3: Deep Analyzer**).
   - Or simply call **`POST /api/analyze`**, which runs the Ambiguity Meter first and automatically routes Level 2 / Level 3 on the server (or returns `{ engine: "mode1_local_js", runLocally: true, ambiguity }` for Level 1).

---

## 3. API Endpoints

### `GET /health`
Returns `{ "ok": true, "service": "briefready-backend", "hasGeminiKey": true }`.

### `POST /api/ambiguity`
**Request Body:**
```json
{
  "originalRequest": "Build an e-commerce website... Make it modern and finish ASAP."
}
```
**Response (`200 OK`):**
```json
{
  "score": 82,
  "level": 3,
  "zone": "high",
  "recommendedMode": "mode3_deep_analyzer",
  "modeLabel": "Local + JS + Gemini + Deep Analyzer",
  "reasons": [
    "2 vague/subjective terms detected (\"modern\", \"ASAP\")",
    "Missing 4 key scoping anchors: Concrete timeline / deadline, Budget or pricing range, Target users / roles",
    "Complex scope detected: Online payments / checkout"
  ],
  "signals": {
    "vagueTerms": [{ "term": "modern", "match": "modern", "matchType": "exact" }],
    "missingAnchors": ["Concrete timeline / deadline", "Budget or pricing range"],
    "complexityHits": ["Online payments / checkout"],
    "wordCount": 13,
    "clauseCount": 2
  }
}
```

### `POST /api/analyze` (Unified Auto-Router)
Runs the **Ambiguity Meter first**:
- If `level === 1`, returns `{ engine: "mode1_local_js", runLocally: true, ambiguity }` so the frontend runs Mode 1 locally.
- If `level === 2`, runs **Mode 2 (`runStandardAnalysis`)** and returns the full response.
- If `level === 3`, runs **Mode 3 (`runDeepAnalysis`)** and returns the full response.

### `POST /api/analyze/standard` (Mode 2: Local + JS + Gemini)
**Request Body:**
```json
{
  "originalRequest": "...",
  "customTitle": "Optional Project Title",
  "localAnalysis": {
    "confirmed": [],
    "unclear": [],
    "missing": []
  }
}
```
**Response (`200 OK`):** Same structure as Mode 3 below, with `engine: "mode2_local_js_gemini"` and without `partByPart`.

### `POST /api/analyze/deep` (Mode 3: Deep Analyzer)
**Request Body:**
```json
{
  "originalRequest": "...",
  "customTitle": "Optional Project Title"
}
```
**Response (`200 OK`):**
- `engine`: `"mode3_deep_analyzer"`
- `ambiguity`: Same object as `/api/ambiguity`
- `projectTitle`: String
- `evidenceCards`: Array of `{ id, category, title, status, briefText, evidenceQuote, sourceType, downgraded, verificationStatus, whyUnclearOrMissing, question, priority }`
- `checklist`: Deliverables-only rows `{ id, done, deliverable, definitionOfDone, evidenceCardId }` (use `evidenceCardId` to power **"View source"**)
- `questions`: Prioritized client questions (`High` → `Medium` → `Low`)
- `partByPart`: Clause-by-clause breakdown `{ partIndex, sourceClause, summary, status, relatedItemIds }`
- `brief`: 9-section honest brief (`title`, `overview`, `objectives`, `confirmedText`, `unresolvedText`, `deliverablesText`, `clientResponsibilities`, `developerResponsibilities`, `questionsText`, `userEdited`)
- `verification`: `{ total, downgradedCount }`

---

## 4. Dev-Only Prompt Benchmarking
Promptfoo config lives in `backend/promptfoo/promptfooconfig.yaml` and is never shipped to production:
```bash
npx promptfoo@latest eval -c backend/promptfoo/promptfooconfig.yaml
```
