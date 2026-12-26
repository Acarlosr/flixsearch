import { Router } from 'express';
import { env } from '../config/env.js';
import { getProwlarrIndexers } from '../services/prowlarr.js';
import { getBitmagnetStatus } from '../services/bitmagnet.js';
import type { IndexerInfo } from '../types/torrent.js';

export const indexersRouter = Router();

indexersRouter.get('/', async (_req, res, next) => {
  try {
    const [prowlarrRes, bitmagnetRes] = await Promise.allSettled([
      getProwlarrIndexers(),
      env.BITMAGNET_ENABLED ? getBitmagnetStatus() : Promise.resolve(null),
    ]);

    const indexers: IndexerInfo[] = [];
    const warnings: string[] = [];

    if (prowlarrRes.status === 'fulfilled') {
      indexers.push(...prowlarrRes.value);
    } else {
      warnings.push(`Prowlarr: ${prowlarrRes.reason?.message ?? 'indisponível'}`);
    }

    if (bitmagnetRes.status === 'fulfilled' && bitmagnetRes.value) {
      indexers.push(bitmagnetRes.value);
    }

    res.json({
      total: indexers.length,
      active: indexers.filter((i) => i.enabled).length,
      warnings,
      indexers,
    });
  } catch (err) {
    next(err);
  }
});
