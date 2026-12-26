import { Router } from 'express';
import { env } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'flixsearch-backend',
    timestamp: new Date().toISOString(),
    aiProvider: env.AI_PROVIDER,
    auth0Configured: Boolean(env.AUTH0_DOMAIN && env.AUTH0_AUDIENCE),
  });
});
