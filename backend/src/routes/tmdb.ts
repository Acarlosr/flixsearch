import { Router } from 'express';
import { z } from 'zod';
import { searchTmdbMedia } from '../services/tmdb.js';

export const tmdbRouter = Router();

const querySchema = z.object({
  q: z.string().trim().min(2).max(120),
});

tmdbRouter.get('/', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Parâmetro q inválido' });
      return;
    }

    const media = await searchTmdbMedia(parsed.data.q);
    res.json({ media });
  } catch (err) {
    next(err);
  }
});
