import { env } from '../config/env.js';
import type { ClassifiedTorrent } from '../types/torrent.js';

export interface ClassifyInputItem {
  id: string;
  title: string;
  size?: number;
  seeders?: number;
}

const SYSTEM_PROMPT = `Você é um classificador especializado em títulos de torrents (filmes, séries, músicas, jogos, software, livros).
Receberá uma lista JSON de itens com { id, title, size, seeders }.
Retorne EXCLUSIVAMENTE um JSON válido no formato:
{
  "items": [
    {
      "id": "string (igual ao recebido)",
      "originalTitle": "string",
      "cleanTitle": "string (título limpo, sem tags técnicas)",
      "year": 2024 | null,
      "quality": "2160p | 1080p | 720p | WEB-DL | BluRay | CAM | null",
      "codec": "x265 | x264 | AV1 | FLAC | null",
      "audio": "Atmos | DTS | AAC | Dual Audio | null",
      "language": "PT-BR | EN | Multi | null",
      "category": "movies | tv | music | games | software | books | other",
      "isLikelyFake": false,
      "score": 0-100
    }
  ]
}
Marque isLikelyFake=true para nomes suspeitos (.exe em filme, tamanho incoerente, spam).`;

async function callOpenRouter(items: ClassifyInputItem[]): Promise<string> {
  if (!env.OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY não configurada no .env.');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': env.CORS_ORIGIN,
      'X-Title': 'FlixSearch',
    },
    body: JSON.stringify({
      model: env.OPENROUTER_MODEL,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: JSON.stringify(items) },
      ],
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenRouter HTTP ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return data.choices?.[0]?.message?.content ?? '{"items":[]}';
}

async function callGemini(items: ClassifyInputItem[]): Promise<string> {
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY não configurada no .env.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(items) }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini HTTP ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{"items":[]}';
}

export async function classifyTorrentsWithAI(
  items: ClassifyInputItem[],
  providerOverride?: 'openrouter' | 'gemini',
): Promise<{ provider: string; items: ClassifiedTorrent[] }> {
  const provider = providerOverride ?? env.AI_PROVIDER;
  const raw = provider === 'gemini' ? await callGemini(items) : await callOpenRouter(items);

  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as { items?: ClassifiedTorrent[] };

  return {
    provider,
    items: Array.isArray(parsed.items) ? parsed.items : [],
  };
}
