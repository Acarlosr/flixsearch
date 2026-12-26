import { Router } from 'express';
import { z } from 'zod';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { classifyTorrentsWithAI } from '../services/ai.js';

export const aiRouter = Router();

const classifyBodySchema = z.object({
  provider: z.enum(['openrouter', 'gemini', '9router']).optional(),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1).max(300),
        size: z.number().nonnegative().optional(),
        seeders: z.number().int().nonnegative().optional(),
      }),
    )
    .min(1, 'Envie pelo menos 1 item para classificação')
    .max(25, 'Máximo de 25 itens por requisição'),
});

aiRouter.post('/classify', aiRateLimiter, async (req, res, next) => {
  try {
    const parsed = classifyBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Payload inválido',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await classifyTorrentsWithAI(parsed.data.items, parsed.data.provider);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
