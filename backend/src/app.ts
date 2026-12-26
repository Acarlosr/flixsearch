import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkJwt } from './middleware/auth.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { meRouter } from './routes/me.js';
import { searchRouter } from './routes/search.js';
import { indexersRouter } from './routes/indexers.js';
import { aiRouter } from './routes/ai.js';
import { tmdbRouter } from './routes/tmdb.js';
import { subtitlesRouter } from './routes/subtitles.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '256kb' }));

  // Rota pública
  app.use('/health', healthRouter);

  // Rotas protegidas por JWT Auth0
  app.use('/api', apiRateLimiter, checkJwt);
  app.use('/api/me', meRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/indexers', indexersRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/tmdb', tmdbRouter);
  app.use('/api/subtitles', subtitlesRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Rota não encontrada' });
  });

  app.use(errorHandler);

  return app;
}
