const fs = require('fs');
const path = require('path');
const { getPool, closePool } = require('../src/config/database');

async function runMigrations(poolArg) {
  const pool = poolArg || getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const migrationFiles = fs
    .readdirSync(__dirname)
    .filter((name) => name.endsWith('.sql'))
    .sort();

  const appliedRes = await pool.query('SELECT filename FROM schema_migrations');
  const appliedSet = new Set(appliedRes.rows.map((row) => row.filename));
  const newlyApplied = [];

  for (const filename of migrationFiles) {
    if (appliedSet.has(filename)) {
      continue;
    }

    const sql = fs.readFileSync(path.join(__dirname, filename), 'utf8');
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (filename) VALUES ($1)',
        [filename]
      );
      await client.query('COMMIT');
      newlyApplied.push(filename);
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (_) {
        // Abaikan error rollback agar error migrasi utama tetap muncul
      }
      throw err;
    } finally {
      client.release();
    }
  }

  return newlyApplied;
}

if (require.main === module) {
  (async () => {
    try {
      const pool = getPool();
      const applied = await runMigrations(pool);
      if (applied.length === 0) {
        console.log('[db:migrate] Semua migrasi sudah diterapkan sebelumnya.');
      } else {
        console.log(`[db:migrate] Migrasi diterapkan: ${applied.join(', ')}`);
      }
    } catch (err) {
      console.error('[db:migrate] Gagal menjalankan migrasi:', err.message);
      process.exitCode = 1;
    } finally {
      await closePool();
    }
  })();
}

module.exports = {
  runMigrations
};
