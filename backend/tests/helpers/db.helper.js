process.env.NODE_ENV = 'test';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { loadEnv } = require('../../src/config/env');
const { getPool, closePool } = require('../../src/config/database');
const { runMigrations } = require('../../migrations/run-migrations');

async function ensureTestDbReady() {
  process.env.NODE_ENV = 'test';
  const pool = getPool();
  await runMigrations(pool);
  return pool;
}

async function truncateAllTables() {
  const pool = getPool();
  await pool.query(`
    TRUNCATE TABLE
      school_achievements,
      gallery_items,
      school_facilities,
      hero_slides,
      site_settings,
      media_assets,
      ppdb_payment_submissions,
      ppdb_documents,
      ppdb_disease_histories,
      ppdb_family_health,
      ppdb_parents,
      ppdb_registrations,
      news_articles,
      contact_messages,
      admins,
      rate_limit_counters
    RESTART IDENTITY CASCADE
  `);
  await pool.query('ALTER SEQUENCE ppdb_reg_seq RESTART WITH 1');
  await pool.query('ALTER SEQUENCE ppdb_pay_seq RESTART WITH 1');
}

async function createTestAdmin(overrides = {}) {
  const pool = getPool();
  const username = overrides.username || 'testadmin';
  const email = overrides.email || 'testadmin@abapacitan.sch.id';
  const password = overrides.password || 'AdminUji123!';
  const fullName = overrides.fullName || 'Admin Pengujian';
  const role = overrides.role || 'admin';
  const passwordHash = await bcrypt.hash(password, 10);

  const result = await pool.query(
    `INSERT INTO admins (username, email, password_hash, full_name, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, username, email, full_name, role, created_at, updated_at`,
    [username, email, passwordHash, fullName, role]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    password,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function signTestToken(admin, options = {}) {
  const env = loadEnv();
  return jwt.sign(
    {
      sub: admin.id,
      role: admin.role || 'admin',
      username: admin.username
    },
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: options.expiresIn || env.jwtExpiresIn
    }
  );
}

module.exports = {
  ensureTestDbReady,
  truncateAllTables,
  createTestAdmin,
  signTestToken,
  closePool
};
