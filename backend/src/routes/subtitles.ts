import { Router } from 'express';
import { z } from 'zod';
import { requestSubtitleDownload, searchSubtitles } from '../services/subtitles.js';

export const subtitlesRouter = Router();

const searchSchema = z.object({
  q: z.string().trim().min(2).max(200),
  imdbId: z.string().trim().optional(),
  lang: z.string().trim().default('pt-br'),
});

const downloadSchema = z.object({
  fileId: z.number().int().positive(),
});

subtitlesRouter.get('/', async (req, res, next) => {
  try {
    const parsed = searchSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Parâmetros inválidos para busca de legendas' });
      return;
    }

    const data = await searchSubtitles({
      query: parsed.data.q,
      imdbId: parsed.data.imdbId,
      language: parsed.data.lang,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

subtitlesRouter.post('/download', async (req, res, next) => {
  try {
    const parsed = downloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'fileId inválido' });
      return;
    }

    const download = await requestSubtitleDownload(parsed.data.fileId);
    res.json(download);
  } catch (err) {
    next(err);
  }
});
