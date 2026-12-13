const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { loadEnv } = require('../config/env');
const { query } = require('../config/database');
const { sendError } = require('../utils/response');

// Pastikan variabel lingkungan dari .env dimuat sekali saat inisialisasi modul
loadEnv();

const CLEANUP_INTERVAL_MS = 60 * 1000;

class PostgresRateLimitStore {
  constructor({ prefix, windowMs }) {
    this.prefix = prefix;
    this.windowMs = windowMs;
    this.localKeys = false;
    this.lastCleanupAt = 0;
  }

  init(options) {
    if (options && typeof options.windowMs === 'number') {
      this.windowMs = options.windowMs;
    }
  }

  buildBucketKey(key) {
    const rawKey = `${this.prefix}:${String(key || 'unknown')}`;
    if (rawKey.length <= 200) {
      return rawKey;
    }
    const hash = crypto.createHash('sha256').update(rawKey).digest('hex');
    return `${this.prefix}:h:${hash}`.slice(0, 200);
  }

  async maybeCleanupExpired() {
    const now = Date.now();
    if (now - this.lastCleanupAt < CLEANUP_INTERVAL_MS) {
      return;
    }
    this.lastCleanupAt = now;
    try {
      await query('DELETE FROM rate_limit_counters WHERE reset_at < NOW()');
    } catch (_) {
      // Abaikan kegagalan pembersihan oportunistik agar tidak mengganggu request utama
    }
  }

  async increment(key) {
    const bucketKey = this.buildBucketKey(key);
    const windowSeconds = Math.max(1, Math.ceil(this.windowMs / 1000));

    await this.maybeCleanupExpired();

    const result = await query(
      `INSERT INTO rate_limit_counters (bucket_key, hits, reset_at)
       VALUES ($1, 1, NOW() + make_interval(secs => $2::double precision))
       ON CONFLICT (bucket_key) DO UPDATE
       SET hits = CASE
                    WHEN rate_limit_counters.reset_at <= NOW() THEN 1
                    ELSE rate_limit_counters.hits + 1
                  END,
           reset_at = CASE
                        WHEN rate_limit_counters.reset_at <= NOW()
                          THEN NOW() + make_interval(secs => $2::double precision)
                        ELSE rate_limit_counters.reset_at
                      END
       RETURNING hits, reset_at`,
      [bucketKey, windowSeconds]
    );

    const row = result.rows[0];
    return {
      totalHits: Number(row.hits),
      resetTime: row.reset_at instanceof Date ? row.reset_at : new Date(row.reset_at)
    };
  }

  async decrement(key) {
    const bucketKey = this.buildBucketKey(key);
    await query(
      `UPDATE rate_limit_counters
       SET hits = GREATEST(hits - 1, 0)
       WHERE bucket_key = $1 AND reset_at > NOW()`,
      [bucketKey]
    );
  }

  async resetKey(key) {
    const bucketKey = this.buildBucketKey(key);
    await query('DELETE FROM rate_limit_counters WHERE bucket_key = $1', [bucketKey]);
  }

  async get(key) {
    const bucketKey = this.buildBucketKey(key);
    const result = await query(
      'SELECT hits, reset_at FROM rate_limit_counters WHERE bucket_key = $1 AND reset_at > NOW()',
      [bucketKey]
    );
    if (result.rows.length === 0) {
      return undefined;
    }
    const row = result.rows[0];
    return {
      totalHits: Number(row.hits),
      resetTime: row.reset_at instanceof Date ? row.reset_at : new Date(row.reset_at)
    };
  }
}

function isTestEnforced(req) {
  const env = loadEnv(process.env);
  return env.rateLimitDisabled && req.get('x-test-enforce-rate-limit') === '1';
}

function shouldSkipRateLimit(req) {
  const env = loadEnv(process.env);
  if (!env.rateLimitDisabled) {
    return false;
  }
  return req.get('x-test-enforce-rate-limit') !== '1';
}

function createLimiter({ prefix, windowMs, maxProd, maxTestEnforced, message }) {
  return rateLimit({
    windowMs,
    limit: (req) => (isTestEnforced(req) ? maxTestEnforced : maxProd),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    passOnStoreError: true,
    store: new PostgresRateLimitStore({ prefix, windowMs }),
    skip: shouldSkipRateLimit,
    handler: (req, res) => sendError(res, { statusCode: 429, message })
  });
}

const loginRateLimiter = createLimiter({
  prefix: 'login',
  windowMs: 15 * 60 * 1000,
  maxProd: 15,
  maxTestEnforced: 3,
  message: 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit sebelum mencoba lagi.'
});

const publicWriteRateLimiter = createLimiter({
  prefix: 'public-write',
  windowMs: 60 * 60 * 1000,
  maxProd: 20,
  maxTestEnforced: 3,
  message: 'Terlalu banyak permintaan pengiriman data. Silakan tunggu beberapa saat sebelum mencoba lagi.'
});

const uploadRateLimiter = createLimiter({
  prefix: 'upload',
  windowMs: 60 * 60 * 1000,
  maxProd: 30,
  maxTestEnforced: 3,
  message: 'Terlalu banyak permintaan unggah berkas. Silakan tunggu beberapa saat sebelum mencoba lagi.'
});

const adminCmsRateLimiter = createLimiter({
  prefix: 'admin-cms',
  windowMs: 15 * 60 * 1000,
  maxProd: 120,
  maxTestEnforced: 3,
  message: 'Terlalu banyak permintaan perubahan konten admin. Silakan tunggu beberapa menit.'
});

const paymentStatusRateLimiter = createLimiter({
  prefix: 'payment-status',
  windowMs: 15 * 60 * 1000,
  maxProd: 120,
  maxTestEnforced: 3,
  message: 'Terlalu banyak permintaan cek status pembayaran. Silakan tunggu beberapa menit.'
});

module.exports = {
  PostgresRateLimitStore,
  loginRateLimiter,
  publicWriteRateLimiter,
  uploadRateLimiter,
  adminCmsRateLimiter,
  paymentStatusRateLimiter
};
