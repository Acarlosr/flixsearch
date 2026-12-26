import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  // Prowlarr
  PROWLARR_URL: z.string().url().default('http://flixsearch-prowlarr:9696'),
  PROWLARR_API_KEY: z.string().default(''),

  // bitmagnet
  BITMAGNET_ENABLED: z
    .string()
    .transform((v) => v !== 'false')
    .default('true'),
  BITMAGNET_URL: z.string().url().default('http://flixsearch-bitmagnet:3333'),

  // Auth0
  AUTH0_DOMAIN: z.string().default(''),
  AUTH0_AUDIENCE: z.string().default(''),
  AUTH0_DEV_BYPASS: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),

  // AI providers
  AI_PROVIDER: z.enum(['openrouter', 'gemini']).default('openrouter'),
  OPENROUTER_API_KEY: z.string().default(''),
  OPENROUTER_MODEL: z.string().default('google/gemini-2.0-flash-001'),
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Variáveis de ambiente inválidas:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
