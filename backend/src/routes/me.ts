import { Router, type Request } from 'express';

export const meRouter = Router();

type AuthRequest = Request & {
  auth?: {
    payload: Record<string, unknown>;
  };
};

meRouter.get('/', (req, res) => {
  const payload = (req as AuthRequest).auth?.payload ?? {};

  res.json({
    sub: payload.sub ?? null,
    email: payload.email ?? null,
    name: payload.name ?? null,
    permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
    scope: payload.scope ?? null,
  });
});
