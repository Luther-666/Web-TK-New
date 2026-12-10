const { Pool } = require('pg');
const { loadEnv } = require('./env');

const POOL_STORE_KEY = '__ABA_PG_POOL__';

function resolveSslConfig(url, dbSsl) {
  if (dbSsl === true || dbSsl === 'true') {
    return { rejectUnauthorized: false };
  }

  if (typeof url === 'string' && url.length > 0) {
    try {
      const parsed = new URL(url);
      const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
      const sslParam = (parsed.searchParams.get('ssl') || '').toLowerCase();
      if (
        sslMode === 'require' ||
        sslMode === 'verify-full' ||
        sslMode === 'verify-ca' ||
        sslParam === 'true' ||
        sslParam === '1'
      ) {
        return { rejectUnauthorized: false };
      }
    } catch (_) {
      if (/[?&]sslmode=(require|verify-full|verify-ca)\b/i.test(url)) {
        return { rejectUnauthorized: false };
      }
    }
  }

  return false;
}

function stripSslQueryParams(url) {
  if (typeof url !== 'string' || url.length === 0) {
    return url;
  }

  try {
    const parsed = new URL(url);
    for (const key of Array.from(parsed.searchParams.keys())) {
      const lower = key.toLowerCase();
      if (lower === 'sslmode' || lower === 'ssl') {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch (_) {
    return url
      .replace(/([?&])(sslmode|ssl)=[^&]*(&?)/gi, (_, sep, _key, trailing) => {
        if (sep === '?' && trailing) {
          return '?';
        }
        return sep === '&' && trailing ? '&' : '';
      })
      .replace(/[?&]$/, '');
  }
}

function buildPgConnectionConfig(rawUrl, dbSsl) {
  const ssl = resolveSslConfig(rawUrl, dbSsl);
  const connectionString =
    ssl && typeof ssl === 'object' ? stripSslQueryParams(rawUrl) : rawUrl;
  return {
    connectionString,
    ssl
  };
}

function getPool() {
  const env = loadEnv();
  const rawConnectionString = env.activeDatabaseUrl;
  const existing = globalThis[POOL_STORE_KEY];

  if (
    existing &&
    existing.connectionString === rawConnectionString &&
    existing.dbSsl === env.dbSsl
  ) {
    return existing.pool;
  }

  if (existing && existing.pool) {
    existing.pool.end().catch(() => {});
  }

  const pgConfig = buildPgConnectionConfig(rawConnectionString, env.dbSsl);
  const pool = new Pool({
    connectionString: pgConfig.connectionString,
    max: env.dbPoolMax,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    ssl: pgConfig.ssl
  });

  pool.on('error', (err) => {
    console.error('Kesalahan tak terduga pada pool PostgreSQL:', err.message);
  });

  globalThis[POOL_STORE_KEY] = {
    connectionString: rawConnectionString,
    dbSsl: env.dbSsl,
    pool
  };

  return pool;
}

function query(text, params = []) {
  return getPool().query(text, params);
}

async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {
      // Abaikan error rollback agar error asli tetap diteruskan
    }
    throw err;
  } finally {
    client.release();
  }
}

async function closePool() {
  const existing = globalThis[POOL_STORE_KEY];
  if (existing && existing.pool) {
    globalThis[POOL_STORE_KEY] = null;
    await existing.pool.end();
  }
}

module.exports = {
  getPool,
  query,
  withTransaction,
  closePool,
  resolveSslConfig,
  stripSslQueryParams,
  buildPgConnectionConfig
};
