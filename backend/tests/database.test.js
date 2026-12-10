const { Client } = require('pg');
const { loadEnv } = require('../src/config/env');
const {
  getPool,
  resolveSslConfig,
  stripSslQueryParams,
  buildPgConnectionConfig,
  query,
  withTransaction
} = require('../src/config/database');
const { sanitizeCsvCell, buildCsv } = require('../src/utils/csv');
const { runMigrations } = require('../migrations/run-migrations');
const { seedNewsArticles, seedInitialAdmin } = require('../seeds/run-seed');
const { ensureTestDbReady, truncateAllTables, closePool } = require('./helpers/db.helper');

describe('Environment, SSL, and CSV unit utilities', () => {
  it('loadEnv enforces JWT_SECRET >= 32 chars in non-test mode and allows test mode defaults', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@localhost:5434/db',
        JWT_SECRET: 'too_short'
      })
    ).toThrow(/JWT_SECRET/);

    const testCfg = loadEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://u:p@localhost:5434/dev_db',
      DATABASE_URL_TEST: 'postgresql://u:p@localhost:5434/test_db',
      JWT_SECRET: 'test-secret',
      CORS_ORIGINS: 'http://localhost:3000, https://aba-pacitan.vercel.app'
    });
    expect(testCfg.activeDatabaseUrl).toBe('postgresql://u:p@localhost:5434/test_db');
    expect(testCfg.rateLimitDisabled).toBe(true);
    expect(testCfg.corsOrigins).toEqual(['http://localhost:3000', 'https://aba-pacitan.vercel.app']);
  });

  it('loadEnv rejects placeholder JWT_SECRET patterns when NODE_ENV is production', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@localhost:5434/db',
        JWT_SECRET: 'ganti_dengan_jwt_secret_acak_minimal_32_karakter'
      })
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@localhost:5434/db',
        JWT_SECRET: 'changeme_super_secret_key_for_prod_123456'
      })
    ).toThrow(/JWT_SECRET/);

    const validProd = loadEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@localhost:5434/db',
      JWT_SECRET: 'prod_k9xQ7mP2vR8wL4nZ6tB3yC5hJ1dF0sA9'
    });
    expect(validProd.nodeEnv).toBe('production');
  });

  it('resolveSslConfig disables SSL for local postgres when dbSsl is false', () => {
    expect(resolveSslConfig('postgresql://u:p@localhost:5434/db', false)).toBe(false);
  });

  it('resolveSslConfig enables SSL with rejectUnauthorized false when sslmode=require or dbSsl is true', () => {
    expect(
      resolveSslConfig('postgresql://u:p@db.example.co:6543/postgres?sslmode=require', false)
    ).toEqual({ rejectUnauthorized: false });
    expect(resolveSslConfig('postgresql://u:p@localhost:5434/db', true)).toEqual({
      rejectUnauthorized: false
    });
  });

  it('strips sslmode/ssl query params so pg Pool and Client keep ssl.rejectUnauthorized=false', async () => {
    const supabasePoolerUrl =
      'postgresql://postgres.ref:secret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true';

    expect(stripSslQueryParams(supabasePoolerUrl)).toBe(
      'postgresql://postgres.ref:secret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true'
    );

    const pgConfig = buildPgConnectionConfig(supabasePoolerUrl, false);
    expect(pgConfig.ssl).toEqual({ rejectUnauthorized: false });
    expect(pgConfig.connectionString).not.toMatch(/[?&]sslmode=/i);
    expect(pgConfig.connectionString).toContain('pgbouncer=true');

    loadEnv();
    const prevTestUrl = process.env.DATABASE_URL_TEST;
    const prevDbSsl = process.env.DB_SSL;
    try {
      await closePool();
      process.env.DATABASE_URL_TEST = supabasePoolerUrl;
      process.env.DB_SSL = 'true';

      const pool = getPool();
      expect(pool.options.ssl).toEqual({ rejectUnauthorized: false });
      expect(pool.options.connectionString).not.toMatch(/[?&]sslmode=/i);

      const client = new Client(pool.options);
      expect(client.connectionParameters.ssl).toEqual({ rejectUnauthorized: false });
    } finally {
      await closePool();
      if (prevTestUrl === undefined) {
        delete process.env.DATABASE_URL_TEST;
      } else {
        process.env.DATABASE_URL_TEST = prevTestUrl;
      }
      if (prevDbSsl === undefined) {
        delete process.env.DB_SSL;
      } else {
        process.env.DB_SSL = prevDbSsl;
      }
    }
  });

  it('sanitizeCsvCell neutralizes formula prefixes and buildCsv starts with UTF-8 BOM', () => {
    const neutralized = sanitizeCsvCell('=HYPERLINK("http://evil")');
    expect(neutralized.startsWith("'=")).toBe(true);
    expect(sanitizeCsvCell('+1+1').startsWith("'+")).toBe(true);
    expect(sanitizeCsvCell('-cmd').startsWith("'-")).toBe(true);
    expect(sanitizeCsvCell('@SUM(A1)').startsWith("'@")).toBe(true);
    expect(sanitizeCsvCell('\tcmd').startsWith("'\t")).toBe(true);
    expect(sanitizeCsvCell('\rcmd').startsWith("'\r")).toBe(true);

    const csv = buildCsv(['Nama', 'Rumus'], [['Aisyah', '=SUM(1,2)']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('\r\n');
    expect(csv).toContain("'=SUM(1,2)");
  });
});

describe('PostgreSQL connection, migrations, transactions, and seeds', () => {
  let pool;

  beforeAll(async () => {
    pool = await ensureTestDbReady();
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterAll(async () => {
    await closePool();
  });

  it('executes parameterized SELECT 1 query against real PostgreSQL test DB', async () => {
    const result = await query('SELECT $1::int AS ok', [1]);
    expect(result.rows[0].ok).toBe(1);
  });

  it('runs migrations idempotently and verifies all 10 tables and sequence ppdb_reg_seq exist', async () => {
    const secondRun = await runMigrations(pool);
    expect(secondRun).toEqual([]);

    const expectedTables = [
      'schema_migrations',
      'admins',
      'ppdb_registrations',
      'ppdb_parents',
      'ppdb_family_health',
      'ppdb_disease_histories',
      'ppdb_documents',
      'news_articles',
      'contact_messages',
      'rate_limit_counters'
    ];

    const tablesRes = await pool.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
      [expectedTables]
    );
    const foundTables = tablesRes.rows.map((r) => r.table_name).sort();
    expect(foundTables).toEqual([...expectedTables].sort());

    const seqRes = await pool.query(
      `SELECT sequence_name
       FROM information_schema.sequences
       WHERE sequence_schema = 'public' AND sequence_name = $1`,
      ['ppdb_reg_seq']
    );
    expect(seqRes.rows).toHaveLength(1);
  });

  it('withTransaction rolls back inserted row when callback throws', async () => {
    await expect(
      withTransaction(async (client) => {
        await client.query(
          `INSERT INTO contact_messages (sender_name, sender_contact, topic, message)
           VALUES ($1, $2, $3, $4)`,
          ['Budi Santoso', '081234567890', 'PPDB', 'Pesan pengujian rollback transaksi database.']
        );
        throw new Error('Simulated transaction error');
      })
    ).rejects.toThrow('Simulated transaction error');

    const countRes = await query('SELECT COUNT(*)::int AS total FROM contact_messages');
    expect(countRes.rows[0].total).toBe(0);
  });

  it('seedNewsArticles inserts 9 published articles idempotently', async () => {
    const firstInserted = await seedNewsArticles(pool);
    expect(firstInserted).toBe(9);

    const secondInserted = await seedNewsArticles(pool);
    expect(secondInserted).toBe(0);

    const countRes = await pool.query(
      'SELECT COUNT(*)::int AS total FROM news_articles WHERE is_published = true'
    );
    expect(countRes.rows[0].total).toBe(9);
  });

  it('seedInitialAdmin refuses placeholder or short passwords and upserts valid admin', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const refusedPlaceholder = await seedInitialAdmin(pool, {
        username: 'admin_tu',
        email: 'admin@abapacitan.sch.id',
        password: 'ganti_password',
        fullName: 'Tata Usaha'
      });
      expect(refusedPlaceholder).toBe(false);

      const refusedShort = await seedInitialAdmin(pool, {
        username: 'admin_tu',
        email: 'admin@abapacitan.sch.id',
        password: 'short',
        fullName: 'Tata Usaha'
      });
      expect(refusedShort).toBe(false);
      expect(warnSpy).toHaveBeenCalledTimes(2);
    } finally {
      warnSpy.mockRestore();
    }

    const seeded = await seedInitialAdmin(pool, {
      username: 'admin_tu',
      email: 'admin@abapacitan.sch.id',
      password: 'ValidPassword123!',
      fullName: 'Tata Usaha'
    });
    expect(seeded).toBe(true);

    const updated = await seedInitialAdmin(pool, {
      username: 'admin_tu',
      email: 'tu.baru@abapacitan.sch.id',
      password: 'UpdatedPassword123!',
      fullName: 'Tata Usaha Baru'
    });
    expect(updated).toBe(true);

    const adminRes = await pool.query(
      'SELECT username, email, full_name FROM admins WHERE username = $1',
      ['admin_tu']
    );
    expect(adminRes.rows).toHaveLength(1);
    expect(adminRes.rows[0].email).toBe('tu.baru@abapacitan.sch.id');
    expect(adminRes.rows[0].full_name).toBe('Tata Usaha Baru');
  });
});
