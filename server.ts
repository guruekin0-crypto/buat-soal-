import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum tersedia. Periksa Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const maybeStatus =
      (err as { status?: number; statusCode?: number }).status ??
      (err as { statusCode?: number }).statusCode;
    if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 600) {
      return maybeStatus;
    }
  }
  return 500;
}

function formatReadableError(err: unknown, status: number): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Terjadi kesalahan pada server AI.');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      detail = parsed.error.message;
    }
  } catch {
    // Keep raw message if not JSON
  }

  if (status === 403 || status === 400 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(detail)) {
    return `API key tidak valid atau tidak memiliki izin. Periksa GEMINI_API_KEY di Settings > Secrets. (${detail})`;
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(detail)) {
    return `Kuota API sementara tercapai. Tunggu beberapa saat lalu coba lagi, atau periksa API key di Settings > Secrets.`;
  }
  if (status === 503 || /UNAVAILABLE|high demand/i.test(detail)) {
    return `Server AI sedang mengalami trafik tinggi. Silakan coba klik Generate kembali beberapa saat lagi.`;
  }
  return detail;
}

function extractResponseText(response: {
  text?: string;
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
  }>;
}): string {
  const direct = typeof response.text === 'string' ? response.text.trim() : '';
  if (direct) return direct;

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const joined = parts
    .filter((p) => typeof p.text === 'string' && !p.thought)
    .map((p) => p.text ?? '')
    .join('')
    .trim();
  return joined;
}

function cleanJsonText(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function generateWithFallback(
  ai: GoogleGenAI,
  parts: unknown[],
  responseMimeType?: string
): Promise<string> {
  const attempts: Array<{ model: string; useLowThinking: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayMs: 400 },
    { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayMs: 1500 },
    { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 2500 },
  ];

  let lastError: unknown = new Error('Respon AI kosong.');

  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }

    try {
      const config: Record<string, unknown> = {};
      if (responseMimeType) {
        config.responseMimeType = responseMimeType;
      }
      if (attempt.useLowThinking) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: [{ role: 'user', parts: parts as Array<Record<string, unknown>> }],
        config: Object.keys(config).length > 0 ? config : undefined,
      });

      const text = extractResponseText(response);
      if (!text) {
        const finishReason = response.candidates?.[0]?.finishReason || 'UNKNOWN';
        console.warn(`[Gemini] Empty text from ${attempt.model} (finishReason: ${finishReason})`);
        lastError = new Error(`Respon AI kosong dari model ${attempt.model}.`);
        continue;
      }

      if (responseMimeType === 'application/json') {
        const cleaned = cleanJsonText(text);
        try {
          JSON.parse(cleaned);
          return cleaned;
        } catch (parseErr) {
          console.warn(`[Gemini] Invalid/truncated JSON from ${attempt.model}, retrying...`, parseErr);
          lastError = new Error('Format JSON dari AI tidak lengkap, mencoba ulang.');
          continue;
        }
      }

      return text;
    } catch (err) {
      lastError = err;
      const status = getErrorStatus(err);
      console.warn(`[Gemini] Attempt ${attempt.model} failed (status ${status}):`, err instanceof Error ? err.message : err);
      // Do not retry authentication or bad-request errors
      if (status === 400 || status === 401 || status === 403) {
        throw err;
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '25mb' }));

  app.post('/api/gemini/generate', async (req: Request, res: Response) => {
    try {
      const { parts, responseMimeType } = req.body ?? {};
      if (!Array.isArray(parts) || parts.length === 0) {
        res.status(400).json({ error: 'Parameter parts wajib diisi.' });
        return;
      }

      const ai = getAI();
      const text = await generateWithFallback(ai, parts, responseMimeType);
      res.json({ text });
    } catch (err) {
      const status = getErrorStatus(err);
      const message = formatReadableError(err, status);
      console.error('[POST /api/gemini/generate]', err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/generate-image', async (req: Request, res: Response) => {
    try {
      const { prompt } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt gambar wajib diisi.' });
        return;
      }

      const ai = getAI();
      const svgPrompt = `Buatkan ilustrasi edukatif hitam-putih bergaya line art (sketsa lembar kerja siswa SD) dalam format SVG murni berdasarkan deskripsi berikut:
"${prompt}"

Aturan ketat:
- Output HANYA satu elemen <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">...</svg> yang valid, tanpa teks pembuka/penutup dan tanpa blok markdown.
- Latar belakang putih (<rect width="320" height="240" fill="#ffffff"/>).
- Gunakan garis hitam tegas (#111111), aksen abu-abu halus bila perlu, sederhana, rapi, dan mudah dipahami anak SD.
- Jangan gunakan tag <script>, <foreignObject>, atau tautan eksternal.
- Jika ada label teks singkat di dalam gambar, gunakan Bahasa Indonesia yang singkat dan terbaca jelas.`;

      const raw = await generateWithFallback(ai, [{ text: svgPrompt }]);
      const svgMatch = raw.match(/<svg[\s\S]*?<\/svg>/i);
      if (!svgMatch) {
        res.status(502).json({ error: 'Data ilustrasi tidak valid dari server AI.' });
        return;
      }

      const sanitizedSvg = svgMatch[0]
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '');

      const base64Svg = Buffer.from(sanitizedSvg, 'utf-8').toString('base64');
      res.json({ dataUrl: `data:image/svg+xml;base64,${base64Svg}` });
    } catch (err) {
      const status = getErrorStatus(err);
      const message = formatReadableError(err, status);
      console.error('[POST /api/gemini/generate-image]', err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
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
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
