import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  HOST: z.string().min(1).default('0.0.0.0'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGINS: z
    .string()
    .min(1)
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),
  DATABASE_URL: z.string().url(),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
  OAUTH_CALLBACK_URL: z.string().url().default('http://localhost:8080/auth/github/callback'),
  PISTON_BASE_URL: z.string().url().default('http://localhost:2000/api/v2'),
  // Absent simply disables the GitHub integration; tokens are never stored in
  // the clear.
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, {
      message: 'TOKEN_ENCRYPTION_KEY must be 32 bytes encoded as base64',
    })
    .optional(),
  SHAREDB_STORAGE: z.enum(['memory', 'postgres']).default('postgres'),
  // The terminal is an unsandboxed shell on this host, so it stays off in
  // production unless someone deliberately turns it on.
  TERMINAL_ENABLED: z.enum(['true', 'false']).optional(),
});

export type AppConfig = {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  host: string;
  logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  corsOrigins: string[];
  databaseUrl: string;
  frontendUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  githubClientId: string;
  githubClientSecret: string;
  oauthCallbackUrl: string;
  pistonBaseUrl: string;
  sharedbStorage: 'memory' | 'postgres';
  terminalEnabled: boolean;
  tokenEncryptionKey: string | null;
  githubIntegrationEnabled: boolean;
  isProduction: boolean;
  isDevelopment: boolean;
};

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${formatted}`);
}

const env = parsed.data;

export const config: AppConfig = {
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  host: env.HOST,
  logLevel: env.LOG_LEVEL,
  corsOrigins: env.CORS_ORIGINS,
  databaseUrl: env.DATABASE_URL,
  frontendUrl: env.FRONTEND_URL,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  githubClientId: env.GITHUB_CLIENT_ID,
  githubClientSecret: env.GITHUB_CLIENT_SECRET,
  oauthCallbackUrl: env.OAUTH_CALLBACK_URL,
  pistonBaseUrl: env.PISTON_BASE_URL,
  sharedbStorage: env.SHAREDB_STORAGE,
  terminalEnabled: env.TERMINAL_ENABLED
    ? env.TERMINAL_ENABLED === 'true'
    : env.NODE_ENV !== 'production',
  tokenEncryptionKey: env.TOKEN_ENCRYPTION_KEY ?? null,
  githubIntegrationEnabled: Boolean(env.TOKEN_ENCRYPTION_KEY),
  isProduction: env.NODE_ENV === 'production',
  isDevelopment: env.NODE_ENV === 'development',
};
