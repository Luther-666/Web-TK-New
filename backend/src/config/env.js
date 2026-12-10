const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

const ENV_FILE_PATH = path.resolve(__dirname, '../../../.env');
const PLACEHOLDER_JWT_SECRET_PATTERN = /^(ganti_|changeme|change_me|your[_-])/i;
let dotenvLoaded = false;

function parseBooleanFlag(val, defaultValue) {
  if (val === undefined || val === null || val === '') {
    return defaultValue;
  }
  if (typeof val === 'boolean') {
    return val;
  }
  const normalized = String(val).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  return defaultValue;
}

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  DATABASE_URL: z.string().trim().optional().default(''),
  DATABASE_URL_TEST: z.string().trim().optional().default(''),
  DB_SSL: z.union([z.boolean(), z.string()]).optional(),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  JWT_SECRET: z.string().trim().optional().default(''),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('8h'),
  CORS_ORIGINS: z.string().optional().default(''),
  RATE_LIMIT_DISABLED: z.union([z.boolean(), z.string()]).optional()
});

function loadEnv(sourceEnv) {
  if (sourceEnv === undefined && !dotenvLoaded) {
    dotenv.config({ path: ENV_FILE_PATH });
    dotenvLoaded = true;
  }

  const raw = sourceEnv || process.env;
  const parsed = rawEnvSchema.safeParse(raw);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Konfigurasi environment tidak valid: ${details}`);
  }

  const data = parsed.data;
  const nodeEnv = data.NODE_ENV;
  const activeDatabaseUrl =
    nodeEnv === 'test'
      ? data.DATABASE_URL_TEST || data.DATABASE_URL
      : data.DATABASE_URL;

  const errors = [];

  if (!activeDatabaseUrl) {
    errors.push(
      nodeEnv === 'test'
        ? 'DATABASE_URL_TEST atau DATABASE_URL wajib diisi pada mode test.'
        : 'DATABASE_URL wajib diisi.'
    );
  }

  if (nodeEnv === 'test') {
    if (!data.JWT_SECRET) {
      errors.push('JWT_SECRET wajib diisi.');
    }
  } else {
    if (data.JWT_SECRET.length < 32) {
      errors.push('JWT_SECRET wajib minimal 32 karakter pada mode non-test.');
    }
    if (nodeEnv === 'production' && PLACEHOLDER_JWT_SECRET_PATTERN.test(data.JWT_SECRET)) {
      errors.push('JWT_SECRET tidak boleh menggunakan nilai placeholder pada mode production.');
    }
  }

  if (errors.length > 0) {
    throw new Error(`Konfigurasi environment tidak valid: ${errors.join(' ')}`);
  }

  const corsOrigins = data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv,
    port: data.PORT,
    databaseUrl: data.DATABASE_URL,
    databaseUrlTest: data.DATABASE_URL_TEST,
    activeDatabaseUrl,
    dbSsl: parseBooleanFlag(data.DB_SSL, false),
    dbPoolMax: data.DB_POOL_MAX,
    jwtSecret: data.JWT_SECRET,
    jwtExpiresIn: data.JWT_EXPIRES_IN,
    corsOrigins,
    rateLimitDisabled: parseBooleanFlag(data.RATE_LIMIT_DISABLED, nodeEnv === 'test')
  };
}

module.exports = {
  loadEnv
};
