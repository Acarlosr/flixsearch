import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.hoisted(() => {
  process.env.AI_PROVIDER = '9router';
  process.env.AI_FALLBACK_ORDER = '9router,openrouter,gemini';
  process.env.NINEROUTER_API_URL = 'http://localhost:20128/v1';
  process.env.NINEROUTER_API_KEY = 'sk-9router-test';
  process.env.NINEROUTER_MODEL = 'ag/gemini-3-flash';
  process.env.OPENROUTER_API_KEY = 'sk-or-test';
  process.env.OPENROUTER_MODEL = 'openrouter/free';
});

import { classifyTorrentsWithAI } from '../services/ai.js';

describe('AI Provider Fallback (9Router -> OpenRouter)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('faz fallback automático do 9router para openrouter quando 9router falha', async () => {
    const fetchMock = vi
      .fn()
      // 1ª chamada: 9router falha com 503
      .mockResolvedValueOnce(new Response('Service Unavailable', { status: 503 }))
      // 2ª chamada: openrouter responde com sucesso
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    items: [
                      {
                        id: '1',
                        originalTitle: 'Interstellar.2014.1080p',
                        cleanTitle: 'Interstellar',
                        year: 2014,
                        quality: '1080p',
                        codec: null,
                        audio: null,
                        language: 'EN',
                        category: 'movies',
                        isLikelyFake: false,
                        score: 95,
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await classifyTorrentsWithAI([{ id: '1', title: 'Interstellar.2014.1080p' }]);

    expect(result.provider).toBe('openrouter');
    expect(result.fallbackUsed).toBe(true);
    expect(result.attempts).toHaveLength(2);
    expect(result.attempts[0]).toMatchObject({ provider: '9router', ok: false });
    expect(result.attempts[1]).toMatchObject({ provider: 'openrouter', ok: true });
    expect(result.items[0].cleanTitle).toBe('Interstellar');

    // Confirma que a 1ª tentativa usou o endpoint e modelo corretos do 9Router
    const [firstUrl, firstInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(firstUrl).toBe('http://localhost:20128/v1/chat/completions');
    expect(JSON.parse(firstInit.body as string).model).toBe('ag/gemini-3-flash');
  });
});
