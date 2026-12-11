import { z } from 'zod';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@food-stack/shared';

const emptyToUndefined = (value: unknown): unknown => (value === '' ? undefined : value);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().positive().default(3000),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  // Quantos proxies reversos ficam na frente da API (Cloud Run = 1). Com 0 o IP vem do socket.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Pasta do front buildado; quando definida, a API o serve na mesma origem (produção).
  WEB_DIST_DIR: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  // Envio de e-mail (recuperação de senha) pelo Resend. Sem chave, nada é enviado.
  RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  MAIL_FROM: z.preprocess(emptyToUndefined, z.string().min(3).default('Food Stack <onboarding@resend.dev>')),
  SEED_MANAGER_NAME: z.preprocess(emptyToUndefined, z.string().min(1).default('Gerente')),
  SEED_MANAGER_EMAIL: z.preprocess(
    emptyToUndefined,
    z.string().trim().toLowerCase().email().optional(),
  ),
  SEED_MANAGER_PASSWORD: z.preprocess(
    emptyToUndefined,
    z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH).optional(),
  ),
  SEED_SUPER_ADMIN_NAME: z.preprocess(emptyToUndefined, z.string().min(1).default('Super admin')),
  SEED_SUPER_ADMIN_EMAIL: z.preprocess(
    emptyToUndefined,
    z.string().trim().toLowerCase().email().optional(),
  ),
  SEED_SUPER_ADMIN_PASSWORD: z.preprocess(
    emptyToUndefined,
    z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH).optional(),
  ),
});

export type Env = z.infer<typeof envSchema>;

export const parseEnv = (source: NodeJS.ProcessEnv): Env => envSchema.parse(source);
