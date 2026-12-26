import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { searchProwlarr } from '../services/prowlarr.js';
import { searchBitmagnet } from '../services/bitmagnet.js';
import { searchPublicSources } from '../services/publicSources.js';
import type { TorrentResult } from '../types/torrent.js';

export const searchRouter = Router();

const querySchema = z.object({
  q: z.string().trim().min(2, 'A busca precisa ter pelo menos 2 caracteres').max(120),
  category: z
    .enum(['all', 'movies', 'tv', 'music', 'games', 'software', 'books', 'xxx'])
    .default('all'),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

function deduplicateAndSort(results: TorrentResult[]): TorrentResult[] {
  const byHash = new Map<string, TorrentResult>();
  const withoutHash: TorrentResult[] = [];

  for (const item of results) {
    if (!item.infoHash) {
      withoutHash.push(item);
      continue;
    }

    const key = item.infoHash.toLowerCase();
    const existing = byHash.get(key);
    if (!existing || item.seeders > existing.seeders) {
      byHash.set(key, item);
    }
  }

  return [...byHash.values(), ...withoutHash].sort((a, b) => b.seeders - a.seeders);
}

searchRouter.get('/', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Parâmetros inválidos',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { q, category, limit } = parsed.data;

    const [prowlarrRes, bitmagnetRes, publicRes] = await Promise.allSettled([
      searchProwlarr(q, category, limit),
      env.BITMAGNET_ENABLED
        ? searchBitmagnet(q, category, Math.min(limit, 30))
        : Promise.resolve([]),
      env.PUBLIC_SOURCES_ENABLED
        ? searchPublicSources(q, category)
        : Promise.resolve({ results: [], warnings: [] }),
    ]);

    const warnings: string[] = [];
    const combined: TorrentResult[] = [];

    if (prowlarrRes.status === 'fulfilled') {
      combined.push(...prowlarrRes.value);
    } else {
      warnings.push(`Prowlarr indisponível: ${prowlarrRes.reason?.message ?? 'erro desconhecido'}`);
    }

    if (bitmagnetRes.status === 'fulfilled') {
      combined.push(...bitmagnetRes.value);
    } else {
      warnings.push(`bitmagnet indisponível: ${bitmagnetRes.reason?.message ?? 'erro desconhecido'}`);
    }

    let publicCount = 0;
    if (publicRes.status === 'fulfilled') {
      publicCount = publicRes.value.results.length;
      combined.push(...publicRes.value.results);
      warnings.push(...publicRes.value.warnings);
    }

    const results = deduplicateAndSort(combined).slice(0, limit);

    res.json({
      query: q,
      category,
      total: results.length,
      sources: {
        prowlarr: prowlarrRes.status === 'fulfilled' ? prowlarrRes.value.length : 0,
        bitmagnet: bitmagnetRes.status === 'fulfilled' ? bitmagnetRes.value.length : 0,
        public: publicCount,
      },
      warnings,
      results,
    });
  } catch (err) {
    next(err);
  }
});
