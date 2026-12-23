import 'dotenv/config';
import fs from 'fs';
import https from 'https';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const STUDY_ASSISTANT_INSTRUCTION = `You are the Study Assistant for Samiul Methods (SSC 2027 Final Revision & Practice Batch - FRPB-27 in Bangladesh).
Help SSC 2027 students clearly and concisely with:
- Physics, Chemistry, Biology, Higher Math, General Math, Bangla, English, ICT, BGS, and Religion concepts
- Formula explanations, CQ/MCQ problem solving step-by-step, and exam revision tips
- Study routine advice and motivation
Rules:
- Reply in the same language the student uses (Bangla, Banglish, or English).
- Keep answers clear, well-structured, and easy to read on mobile phones (avoid overly long walls of text).
- Do not mention underlying AI platforms, models, or API keys.
- If asked about account billing, payment approval, or admin secret codes, politely guide them to use the "Message Sir" section or wait for admin verification.`;

const PORT = Number(process.env.PORT) || 3000;
const SUPABASE_ORIGIN = (
  process.env.VITE_SUPABASE_URL || 'https://uwwkkefgovnrtezzljei.supabase.co'
)
  .trim()
  .replace(/\.supabase\.com(\/|$)/i, '.supabase.co$1')
  .replace(/\/+$/, '');

const ALLOWED_PROXY_PREFIXES = ['/rest/v1/', '/auth/v1/', '/storage/v1/', '/functions/v1/'];

const FORWARD_REQ_HEADERS = [
  'apikey',
  'authorization',
  'content-type',
  'accept',
  'prefer',
  'range',
  'x-client-info',
  'accept-profile',
  'content-profile',
];

const FORWARD_RES_HEADERS = ['content-type', 'content-range', 'x-total-count'];

function forwardViaHttps(
  targetUrl: string,
  method: string,
  headers: Record<string, string>,
  body?: Buffer,
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; data: Buffer }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method,
        headers: {
          ...headers,
          ...(body ? { 'content-length': String(body.length) } : {}),
        },
        timeout: 15000,
      },
      (upstreamRes) => {
        const chunks: Buffer[] = [];
        upstreamRes.on('data', (chunk: Buffer) => chunks.push(chunk));
        upstreamRes.on('end', () => {
          resolve({
            status: upstreamRes.statusCode || 502,
            headers: upstreamRes.headers,
            data: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('Upstream Supabase request timed out'));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

const MEDIA_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const standaloneCache = new Map<string, string>();

function resolveMediaDataUri(assetPath: string): string | null {
  const clean = assetPath.replace(/^\/+/, '');
  const candidates = [
    path.resolve(__dirname, 'dist', clean),
    path.resolve(__dirname, 'public', clean),
    path.resolve(__dirname, clean),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const mime = MEDIA_MIME_MAP[ext];
      if (!mime) return null;
      const b64 = fs.readFileSync(filePath).toString('base64');
      return `data:${mime};base64,${b64}`;
    }
  }
  return null;
}

function buildStandaloneHtml(mode: 'student' | 'admin'): string {
  const distDir = path.resolve(__dirname, 'dist');
  const distHtmlPath = path.join(distDir, 'index.html');
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(distHtmlPath) || !fs.existsSync(assetsDir)) {
    throw new Error('Production build not found. Please compile first.');
  }

  const assetFiles = fs.readdirSync(assetsDir);
  const cssFile = assetFiles.find((f) => /^index-.*\.css$/i.test(f));
  const jsFile = assetFiles.find((f) => /^index-.*\.js$/i.test(f));
  if (!cssFile || !jsFile) {
    throw new Error('Compiled CSS/JS assets missing in dist/assets.');
  }

  const cacheKey = `${mode}:${cssFile}:${jsFile}`;
  const cached = standaloneCache.get(cacheKey);
  if (cached) return cached;

  let html = fs.readFileSync(distHtmlPath, 'utf8');
  let css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
  let js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  // Embed referenced images as data URIs so exported HTML works anywhere standalone
  const dataUriMemo = new Map<string, string>();
  const replaceAssetRefs = (input: string) =>
    input.replace(/\/(?:assets\/media|src\/assets\/images)\/[a-zA-Z0-9_.-]+/g, (match) => {
      if (dataUriMemo.has(match)) return dataUriMemo.get(match)!;
      const resolved = resolveMediaDataUri(match) || match;
      dataUriMemo.set(match, resolved);
      return resolved;
    });

  html = replaceAssetRefs(html);
  css = replaceAssetRefs(css).replace(/<\/style/gi, '<\\/style');
  js = replaceAssetRefs(js).replace(/<\/script/gi, '<\\/script');

  // Strip external stylesheet & module script tags from dist/index.html
  html = html
    .replace(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi, '')
    .replace(/<script[^>]+type=["']module["'][^>]+src=["'][^"']+["'][^>]*><\/script>/gi, '');

  const bootScript =
    mode === 'admin'
      ? `<script>window.__SM_STANDALONE__=true;try{if(window.location.hash!=='#admin'){window.history.replaceState(null,'','#admin');}}catch(e){window.location.hash='#admin';}</script>`
      : `<script>window.__SM_STANDALONE__=true;</script>`;

  if (mode === 'admin') {
    html = html.replace(
      /<title>[^<]*<\/title>/i,
      '<title>Admin Panel — Samiul Methods</title>',
    );
  }

  html = html.replace(
    /<\/head>/i,
    () => `${bootScript}\n    <style>${css}</style>\n  </head>`,
  );

  html = html.replace(
    /<\/body>/i,
    () => `  <script type="module">${js}</script>\n  </body>`,
  );

  standaloneCache.set(cacheKey, html);
  return html;
}

async function startServer() {
  const app = express();

  app.set('trust proxy', true);

  // Downloadable single-file HTML bundles (index.html & admin.html)
  app.get('/download/:file', (req: Request, res: Response) => {
    const file = String(req.params.file || '').toLowerCase();
    if (file !== 'index.html' && file !== 'admin.html') {
      res.status(404).send('Not found');
      return;
    }
    try {
      const mode = file === 'admin.html' ? 'admin' : 'student';
      const content = buildStandaloneHtml(mode);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${file}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(content);
    } catch (err) {
      res.status(500).send(err instanceof Error ? err.message : 'Export failed');
    }
  });

  // Server-side AI Study Assistant route (uses GEMINI_API_KEY securely on the server)
  app.post('/api/ai/chat', express.json({ limit: '512kb' }), async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'AI সেবাটি এখন কনফিগার করা হয়নি। অনুগ্রহ করে Settings > Secrets থেকে API key চেক করুন।',
        });
        return;
      }

      const rawMessages: unknown[] = Array.isArray(req.body?.messages) ? req.body.messages : [];
      const cleanMessages = rawMessages
        .filter(
          (m: unknown): m is { role: 'user' | 'assistant'; text: string } =>
            Boolean(m) &&
            typeof m === 'object' &&
            ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant') &&
            typeof (m as { text?: unknown }).text === 'string' &&
            (m as { text: string }).text.trim().length > 0,
        )
        .slice(-10)
        .map((m: { role: 'user' | 'assistant'; text: string }) => ({
          role: m.role,
          text: m.text.trim().slice(0, 2000),
        }));

      if (cleanMessages.length === 0) {
        res.status(400).json({ error: 'অনুগ্রহ করে একটি প্রশ্ন লিখুন।' });
        return;
      }

      const lastMsg = cleanMessages[cleanMessages.length - 1];
      const historyLines = cleanMessages
        .slice(0, -1)
        .map((m: { role: 'user' | 'assistant'; text: string }) => `${m.role === 'user' ? 'Student' : 'Assistant'}: ${m.text}`)
        .join('\n\n');

      const promptInput = historyLines
        ? `Previous conversation:\n${historyLines}\n\nStudent's latest question:\n${lastMsg.text}`
        : lastMsg.text;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptInput,
        system_instruction: STUDY_ASSISTANT_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'AI থেকে খালি উত্তর এসেছে। আবার চেষ্টা করুন।' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'AI request failed';
      const lower = errMsg.toLowerCase();
      if (lower.includes('429') || lower.includes('resource_exhausted')) {
        res.status(429).json({
          error: 'এই মুহূর্তে AI কোটা/রেট লিমিট শেষ হয়েছে। একটু পরে আবার চেষ্টা করুন।',
        });
        return;
      }
      if (lower.includes('403') || lower.includes('api_key_invalid') || lower.includes('permission_denied')) {
        res.status(403).json({
          error: 'AI API key যাচাই করা যায়নি। Settings > Secrets প্যানেল চেক করুন।',
        });
        return;
      }
      res.status(500).json({ error: errMsg });
    }
  });

  // Same-origin fallback proxy for Supabase in case client network/ISP blocks *.supabase.co
  app.use(
    '/api/supabase',
    express.raw({ type: '*/*', limit: '5mb' }),
    async (req: Request, res: Response) => {
      try {
        const subPath = req.originalUrl.replace(/^\/api\/supabase/, '') || '/';
        if (!ALLOWED_PROXY_PREFIXES.some((prefix) => subPath.startsWith(prefix))) {
          res.status(403).json({ message: 'Forbidden Supabase proxy path' });
          return;
        }

        const targetUrl = `${SUPABASE_ORIGIN}${subPath}`;
        const headers: Record<string, string> = {};
        for (const h of FORWARD_REQ_HEADERS) {
          const val = req.headers[h];
          if (typeof val === 'string' && val) {
            headers[h] = val;
          }
        }

        const hasBody =
          !['GET', 'HEAD'].includes(req.method.toUpperCase()) &&
          Buffer.isBuffer(req.body) &&
          req.body.length > 0;

        const upstream = await forwardViaHttps(
          targetUrl,
          req.method,
          headers,
          hasBody ? req.body : undefined,
        );

        res.status(upstream.status);
        for (const h of FORWARD_RES_HEADERS) {
          const val = upstream.headers[h];
          if (typeof val === 'string' && val) res.setHeader(h, val);
        }

        res.send(upstream.data);
      } catch (err) {
        const errObj = err as Error & { cause?: unknown; code?: string };
        res.status(502).json({
          message: errObj?.message || 'Supabase proxy failed',
          code: errObj?.code,
        });
      }
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
