import type { Request, Response, NextFunction } from 'express';

interface HttpError extends Error {
  status?: number;
  statusCode?: number;
  code?: string;
}

export function errorHandler(
  err: HttpError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const status = err.status || err.statusCode || 500;

  if (status === 401 || err.name === 'UnauthorizedError' || err.name === 'InvalidTokenError') {
    res.status(401).json({
      error: 'Não autorizado',
      message: 'Token JWT inválido, ausente ou expirado.',
    });
    return;
  }

  if (status >= 500) {
    console.error('[FlixSearch Error]', err);
  }

  res.status(status).json({
    error: err.name || 'Erro interno',
    message: status >= 500 ? 'Erro interno no servidor.' : err.message,
  });
}
