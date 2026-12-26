import rateLimit from 'express-rate-limit';

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Limite de requisições excedido',
    message: 'Aguarde um momento antes de fazer novas buscas.',
  },
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Limite de requisições de IA excedido',
    message: 'Máximo de 10 classificações por minuto.',
  },
});
