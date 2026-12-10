const path = require('path');
const dotenv = require('dotenv');
const { Client } = require('pg');
const { buildPgConnectionConfig } = require('../src/config/database');

const DB_NAME_RE = /^[a-zA-Z0-9_]+$/;

async function ensureDatabaseExists(rawUrl, dbSsl) {
  const parsed = new URL(rawUrl);
  const dbName = decodeURIComponent(parsed.pathname.replace(/^\//, ''));

  if (!DB_NAME_RE.test(dbName)) {
    throw new Error(`Nama database tidak valid: "${dbName}". Hanya huruf, angka, dan garis bawah yang diizinkan.`);
  }

  const maintenanceUrl = new URL(rawUrl);
  maintenanceUrl.pathname = '/postgres';

  const adminClient = new Client(
    buildPgConnectionConfig(maintenanceUrl.toString(), dbSsl)
  );

  try {
    await adminClient.connect();
    const existsRes = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName]
    );

    if (existsRes.rowCount > 0) {
      console.log(`[db:setup] Database "${dbName}" sudah tersedia.`);
      return false;
    }

    await adminClient.query(`CREATE DATABASE "${dbName}"`);
    console.log(`[db:setup] Database "${dbName}" berhasil dibuat.`);
    return true;
  } catch (err) {
    if (err.code === '42501') {
      // Role tidak memiliki hak CREATEDB; cek apakah database target sudah dibuat manual
      const targetClient = new Client(buildPgConnectionConfig(rawUrl, dbSsl));
      try {
        await targetClient.connect();
        console.log(`[db:setup] Database "${dbName}" sudah dapat diakses.`);
        return false;
      } finally {
        await targetClient.end().catch(() => {});
      }
    }
    throw err;
  } finally {
    await adminClient.end().catch(() => {});
  }
}

async function setupDatabases() {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });

  const dbSsl = process.env.DB_SSL === 'true';
  const urls = Array.from(
    new Set([process.env.DATABASE_URL, process.env.DATABASE_URL_TEST].filter(Boolean))
  );

  if (urls.length === 0) {
    throw new Error('DATABASE_URL atau DATABASE_URL_TEST belum diisi di .env.');
  }

  for (const url of urls) {
    await ensureDatabaseExists(url, dbSsl);
  }
}

if (require.main === module) {
  setupDatabases()
    .then(() => {
      console.log('[db:setup] Penyiapan database selesai.');
    })
    .catch((err) => {
      console.error('[db:setup] Gagal menyiapkan database:', err.message);
      process.exitCode = 1;
    });
}

module.exports = {
  ensureDatabaseExists,
  setupDatabases
};
