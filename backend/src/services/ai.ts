import { env } from '../config/env.js';
import type { ClassifiedTorrent } from '../types/torrent.js';

export type AIProvider = 'openrouter' | 'gemini' | '9router';

export interface ClassifyInputItem {
  id: string;
  title: string;
  size?: number;
  seeders?: number;
}

export interface ClassifyResult {
  provider: AIProvider;
  fallbackUsed: boolean;
  attempts: Array<{ provider: AIProvider; ok: boolean; error?: string }>;
  items: ClassifiedTorrent[];
}

const VALID_PROVIDERS = new Set<AIProvider>(['openrouter', 'gemini', '9router']);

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

async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  items: ClassifyInputItem[],
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  const endpoint = `${baseUrl.replace(/\/$/, '')}/chat/completions`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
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
    throw new Error(`HTTP ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Resposta vazia do modelo');
  }

  return content;
}

async function callOpenRouter(items: ClassifyInputItem[]): Promise<string> {
  if (!env.OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY não configurada');
  }

  return callOpenAICompatible(
    env.OPENROUTER_API_URL,
    env.OPENROUTER_API_KEY,
    env.OPENROUTER_MODEL,
    items,
    {
      'HTTP-Referer': env.CORS_ORIGIN,
      'X-Title': 'FlixSearch',
    },
  );
}

async function callNineRouter(items: ClassifyInputItem[]): Promise<string> {
  if (!env.NINEROUTER_API_URL) {
    throw new Error('NINEROUTER_API_URL não configurada');
  }
  if (!env.NINEROUTER_API_KEY) {
    throw new Error('NINEROUTER_API_KEY não configurada');
  }

  return callOpenAICompatible(
    env.NINEROUTER_API_URL,
    env.NINEROUTER_API_KEY,
    env.NINEROUTER_MODEL,
    items,
  );
}

async function callGemini(items: ClassifyInputItem[]): Promise<string> {
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY não configurada');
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
    throw new Error(`HTTP ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Resposta vazia do Gemini');
  }

  return text;
}

function isProviderConfigured(provider: AIProvider): boolean {
  switch (provider) {
    case '9router':
      return Boolean(env.NINEROUTER_API_URL && env.NINEROUTER_API_KEY);
    case 'openrouter':
      return Boolean(env.OPENROUTER_API_KEY);
    case 'gemini':
      return Boolean(env.GEMINI_API_KEY);
  }
}

export function buildProviderChain(providerOverride?: AIProvider): AIProvider[] {
  const primary = providerOverride ?? env.AI_PROVIDER;
  const fallbackList = env.AI_FALLBACK_ORDER.split(',')
    .map((p) => p.trim().toLowerCase() as AIProvider)
    .filter((p): p is AIProvider => VALID_PROVIDERS.has(p));

  const ordered = [primary, ...fallbackList.filter((p) => p !== primary)];
  const configured = ordered.filter(isProviderConfigured);

  return configured.length > 0 ? configured : ordered;
}

async function runProvider(provider: AIProvider, items: ClassifyInputItem[]): Promise<string> {
  switch (provider) {
    case '9router':
      return callNineRouter(items);
    case 'gemini':
      return callGemini(items);
    case 'openrouter':
    default:
      return callOpenRouter(items);
  }
}

export async function classifyTorrentsWithAI(
  items: ClassifyInputItem[],
  providerOverride?: AIProvider,
): Promise<ClassifyResult> {
  const chain = buildProviderChain(providerOverride);
  const attempts: ClassifyResult['attempts'] = [];

  for (let i = 0; i < chain.length; i++) {
    const provider = chain[i];
    try {
      const raw = await runProvider(provider, items);
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned) as { items?: ClassifiedTorrent[] };

      attempts.push({ provider, ok: true });

      return {
        provider,
        fallbackUsed: i > 0,
        attempts,
        items: Array.isArray(parsed.items) ? parsed.items : [],
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'erro desconhecido';
      console.warn(`[FlixSearch AI] Provedor '${provider}' falhou (${message}), tentando próximo...`);
      attempts.push({ provider, ok: false, error: message });
    }
  }

  const summary = attempts.map((a) => `${a.provider}: ${a.error}`).join(' | ');
  throw new Error(`Todos os provedores de IA falharam (${summary})`);
}
