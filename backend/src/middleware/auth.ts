import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { auth } from 'express-oauth2-jwt-bearer';
import { env } from '../config/env.js';

const isAuth0Configured = Boolean(env.AUTH0_DOMAIN && env.AUTH0_AUDIENCE);

const jwtMiddleware = isAuth0Configured
  ? auth({
      audience: env.AUTH0_AUDIENCE,
      issuerBaseURL: `https://${env.AUTH0_DOMAIN}/`,
      tokenSigningAlg: 'RS256',
    })
  : null;

export const checkJwt: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  if (env.AUTH0_DEV_BYPASS && env.NODE_ENV !== 'production') {
    req.auth = {
      header: { alg: 'RS256' },
      token: 'dev-bypass',
      payload: {
        sub: 'dev|local-user',
        email: 'dev@flixsearch.local',
        name: 'Desenvolvedor Local',
        permissions: ['flixsearch:user'],
      },
    };
    return next();
  }

  if (!jwtMiddleware) {
    res.status(503).json({
      error: 'Auth0 não configurado',
      message: 'Defina AUTH0_DOMAIN e AUTH0_AUDIENCE no ficheiro .env.',
    });
    return;
  }

  return jwtMiddleware(req, res, next);
};
