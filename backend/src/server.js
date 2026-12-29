import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { evaluateAmbiguity } from './ambiguity-meter.js';
import { AnalyzeRequestInputSchema } from './schemas.js';
import { runStandardAnalysis } from './standard-analyzer.js';
import { runDeepAnalysis } from './deep-analyzer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFile() {
  const envPath = path.resolve(__dirname, '../.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const PORT = Number(process.env.PORT || 8787);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 100_000) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function validateBasicInput(body) {
  const originalRequest = typeof body?.originalRequest === 'string' ? body.originalRequest.trim() : '';
  if (!originalRequest || originalRequest.length > 15000) {
    return { ok: false, error: 'originalRequest must be a non-empty string (max 15000 chars)' };
  }
  const customTitle = typeof body?.customTitle === 'string' ? body.customTitle.trim().slice(0, 120) : undefined;
  const localAnalysis =
    body?.localAnalysis && typeof body.localAnalysis === 'object' ? body.localAnalysis : undefined;
  return { ok: true, data: { originalRequest, customTitle, localAnalysis } };
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      });
      res.end();
      return;
    }

    if (req.url === '/health' && req.method === 'GET') {
      sendJson(res, 200, {
        ok: true,
        service: 'briefready-backend',
        hasMode2Key: Boolean(process.env.GEMINI_API_KEY_MODE2 || process.env.GEMINI_API_KEY),
        hasMode3Key: Boolean(process.env.GEMINI_API_KEY_MODE3 || process.env.GEMINI_API_KEY)
      });
      return;
    }

    // 1. Ambiguity Meter (Runs FIRST on raw text to route to Mode 1 / 2 / 3)
    if (req.url === '/api/ambiguity' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const parsed = validateBasicInput(body);
        if (!parsed.ok) {
          sendJson(res, 400, { error: parsed.error });
          return;
        }
        const ambiguity = evaluateAmbiguity(parsed.data.originalRequest);
        sendJson(res, 200, ambiguity);
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    // 2. Unified Auto-Router (Ambiguity Meter runs FIRST, then routes to Mode 1 / 2 / 3)
    if (req.url === '/api/analyze' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const parsed = validateBasicInput(body);
        if (!parsed.ok) {
          sendJson(res, 400, { error: parsed.error });
          return;
        }

        const ambiguity = evaluateAmbiguity(parsed.data.originalRequest);

        if (ambiguity.level === 1) {
          sendJson(res, 200, {
            engine: 'mode1_local_js',
            runLocally: true,
            ambiguity
          });
          return;
        }

        const isMode2 = ambiguity.level === 2;
        const runner = isMode2 ? runStandardAnalysis : runDeepAnalysis;
        const apiKey = isMode2
          ? process.env.GEMINI_API_KEY_MODE2 || process.env.GEMINI_API_KEY
          : process.env.GEMINI_API_KEY_MODE3 || process.env.GEMINI_API_KEY;
        const result = await runner({
          originalRequest: parsed.data.originalRequest,
          customTitle: parsed.data.customTitle,
          localAnalysis: parsed.data.localAnalysis,
          apiKey,
          model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
        });

        sendJson(res, 200, result);
      } catch (err) {
        const status = err.name === 'ZodError' ? 502 : 500;
        sendJson(res, status, { error: err.message || 'Analysis failed' });
      }
      return;
    }

    // 3. Mode 2 Standard Analyzer (Local + JS + Gemini, zero external repos)
    if (req.url === '/api/analyze/standard' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const parsed = validateBasicInput(body);
        if (!parsed.ok) {
          sendJson(res, 400, { error: parsed.error });
          return;
        }

        const result = await runStandardAnalysis({
          originalRequest: parsed.data.originalRequest,
          customTitle: parsed.data.customTitle,
          localAnalysis: parsed.data.localAnalysis,
          apiKey: process.env.GEMINI_API_KEY_MODE2 || process.env.GEMINI_API_KEY,
          model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
        });

        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 500, { error: err.message || 'Standard analysis failed' });
      }
      return;
    }

    // 4. Mode 3 Deep Analyzer (Gemini + Zod + Quote Verification + Part-by-Part)
    if (req.url === '/api/analyze/deep' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const parsed = validateBasicInput(body);
        if (!parsed.ok) {
          sendJson(res, 400, { error: parsed.error });
          return;
        }

        const result = await runDeepAnalysis({
          originalRequest: parsed.data.originalRequest,
          customTitle: parsed.data.customTitle,
          localAnalysis: parsed.data.localAnalysis,
          apiKey: process.env.GEMINI_API_KEY_MODE3 || process.env.GEMINI_API_KEY,
          model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
        });

        sendJson(res, 200, result);
      } catch (err) {
        const status = err.name === 'ZodError' ? 502 : 500;
        sendJson(res, status, {
          error: err.message || 'Deep analysis failed'
        });
      }
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const server = createAppServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`BriefReady Mode 3 & Ambiguity Meter API listening on http://127.0.0.1:${PORT}`);
  });
}
