const jwt = require('jsonwebtoken');
const request = require('supertest');
const { loadEnv } = require('../src/config/env');
const { query } = require('../src/config/database');
const { app, createApp } = require('../src/app');
const { authenticate, authorize } = require('../src/middlewares/auth.middleware');
const {
  ensureTestDbReady,
  truncateAllTables,
  createTestAdmin,
  signTestToken,
  closePool
} = require('./helpers/db.helper');

describe('Admin Authentication & Role-Based Authorization', () => {
  beforeAll(async () => {
    await ensureTestDbReady();
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterAll(async () => {
    await closePool();
  });

  it('POST /api/auth/login succeeds with valid username and password without leaking password_hash', async () => {
    const admin = await createTestAdmin({
      username: 'admin_tu',
      email: 'tu@abapacitan.sch.id',
      password: 'PasswordKuat123!',
      fullName: 'Staf Tata Usaha'
    });

    const res = await request(app).post('/api/auth/login').send({
      identifier: 'admin_tu',
      password: admin.password
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.data).toBeDefined();
    expect(typeof res.body.data.token).toBe('string');
    expect(res.body.data.token.split('.')).toHaveLength(3);
    expect(res.body.data.expiresIn).toBe(loadEnv().jwtExpiresIn);

    expect(res.body.data.admin).toEqual({
      id: admin.id,
      username: 'admin_tu',
      email: 'tu@abapacitan.sch.id',
      fullName: 'Staf Tata Usaha',
      role: 'admin'
    });
    expect(res.body.data.admin.password_hash).toBeUndefined();
    expect(res.body.data.admin.passwordHash).toBeUndefined();

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('password_hash');
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('$2a$');
    expect(serialized).not.toContain('$2b$');

    const decoded = jwt.verify(res.body.data.token, loadEnv().jwtSecret, {
      algorithms: ['HS256']
    });
    expect(decoded.sub).toBe(admin.id);
    expect(decoded.role).toBe('admin');
    expect(decoded.username).toBe('admin_tu');
  });

  it('POST /api/auth/login accepts case-insensitive email identifier with surrounding spaces', async () => {
    const admin = await createTestAdmin({
      username: 'kepsek',
      email: 'kepsek@abapacitan.sch.id',
      password: 'PasswordKepsek123!',
      fullName: 'Kepala Sekolah'
    });

    const res = await request(app).post('/api/auth/login').send({
      identifier: '  KEPSEK@ABAPACITAN.SCH.ID  ',
      password: admin.password
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.admin.id).toBe(admin.id);
    expect(res.body.data.admin.email).toBe('kepsek@abapacitan.sch.id');
    expect(res.body.data.admin.role).toBe('admin');
  });

  it('POST /api/auth/login returns 401 with identical generic Indonesian message on wrong password or unknown user', async () => {
    await createTestAdmin({
      username: 'admin_uji',
      email: 'uji@abapacitan.sch.id',
      password: 'BenarPassword123!'
    });

    const wrongPassRes = await request(app).post('/api/auth/login').send({
      identifier: 'admin_uji',
      password: 'SalahPassword123!'
    });

    const unknownUserRes = await request(app).post('/api/auth/login').send({
      identifier: 'tidak_terdaftar@abapacitan.sch.id',
      password: 'SalahPassword123!'
    });

    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body.success).toBe(false);
    expect(wrongPassRes.body.message).toBe('Username/email atau password salah.');

    expect(unknownUserRes.status).toBe(401);
    expect(unknownUserRes.body.success).toBe(false);
    expect(unknownUserRes.body.message).toBe(wrongPassRes.body.message);
  });

  it('POST /api/auth/login returns 400 with field errors when body is empty or invalid', async () => {
    const emptyRes = await request(app).post('/api/auth/login').send({});
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.success).toBe(false);
    expect(Array.isArray(emptyRes.body.errors)).toBe(true);
    expect(emptyRes.body.errors.length).toBeGreaterThanOrEqual(2);
    expect(emptyRes.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'identifier', message: expect.any(String) }),
        expect.objectContaining({ field: 'password', message: expect.any(String) })
      ])
    );

    const shortRes = await request(app).post('/api/auth/login').send({
      identifier: 'ab',
      password: ''
    });
    expect(shortRes.status).toBe(400);
    expect(shortRes.body.success).toBe(false);
    expect(Array.isArray(shortRes.body.errors)).toBe(true);
    expect(shortRes.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'identifier', message: expect.any(String) }),
        expect.objectContaining({ field: 'password', message: expect.any(String) })
      ])
    );
  });

  it('GET /api/auth/me returns 200 with admin profile for valid Bearer token', async () => {
    const admin = await createTestAdmin({
      username: 'admin_profil',
      email: 'profil@abapacitan.sch.id',
      fullName: 'Admin Profil'
    });
    const token = signTestToken(admin);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.admin).toEqual({
      id: admin.id,
      username: 'admin_profil',
      email: 'profil@abapacitan.sch.id',
      fullName: 'Admin Profil',
      role: 'admin'
    });
    expect(res.body.data.admin.password_hash).toBeUndefined();
    expect(res.body.data.admin.passwordHash).toBeUndefined();
  });

  it('GET /api/auth/me returns 401 when JWT is missing, malformed, tampered, alg=none, invalid sub, or expired', async () => {
    const admin = await createTestAdmin();
    const env = loadEnv();
    const validToken = signTestToken(admin);
    const parts = validToken.split('.');
    const tamperedSig = parts[2].slice(0, -1) + (parts[2].endsWith('A') ? 'B' : 'A');
    const tamperedToken = `${parts[0]}.${parts[1]}.${tamperedSig}`;
    const expiredToken = signTestToken(admin, { expiresIn: '-10s' });
    const algNoneToken = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${parts[1]}.`;
    const invalidSubToken = jwt.sign(
      { sub: 'not-a-uuid', role: 'admin', username: admin.username },
      env.jwtSecret,
      { algorithm: 'HS256', expiresIn: '1h' }
    );

    const missingRes = await request(app).get('/api/auth/me');
    expect(missingRes.status).toBe(401);
    expect(missingRes.body.success).toBe(false);

    const basicRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Basic dGVzdDp0ZXN0');
    expect(basicRes.status).toBe(401);

    const malformedRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer token-rusak');
    expect(malformedRes.status).toBe(401);

    const tamperedRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tamperedToken}`);
    expect(tamperedRes.status).toBe(401);

    const algNoneRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${algNoneToken}`);
    expect(algNoneRes.status).toBe(401);

    const invalidSubRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${invalidSubToken}`);
    expect(invalidSubRes.status).toBe(401);

    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
  });

  it('Review Focus #5: rejects valid signed JWT with 401 after admin row is deleted from PostgreSQL', async () => {
    const admin = await createTestAdmin({
      username: 'admin_akan_dihapus',
      email: 'hapus@abapacitan.sch.id'
    });
    const token = signTestToken(admin);

    const beforeDeleteRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(beforeDeleteRes.status).toBe(200);

    await query('DELETE FROM admins WHERE id = $1', [admin.id]);

    const afterDeleteRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterDeleteRes.status).toBe(401);
    expect(afterDeleteRes.body.success).toBe(false);
  });

  it('ignores client-spoofed role in body/headers and enforces authorize() using DB-loaded role', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const spoofWithoutTokenRes = await request(app)
      .get('/api/auth/me')
      .set('x-role', 'admin')
      .send({ role: 'admin' });
    expect(spoofWithoutTokenRes.status).toBe(401);
    expect(spoofWithoutTokenRes.body.success).toBe(false);

    const roleTestApp = createApp({
      registerExtraRoutes(instance) {
        instance.post(
          '/api/test-superadmin-only',
          authenticate,
          authorize('superadmin'),
          (req, res) => res.status(200).json({ success: true })
        );
        instance.get(
          '/api/test-authorize-without-auth',
          authorize('admin'),
          (req, res) => res.status(200).json({ success: true })
        );
      }
    });

    const spoofSuperadminRes = await request(roleTestApp)
      .post('/api/test-superadmin-only')
      .set('Authorization', `Bearer ${token}`)
      .set('x-role', 'superadmin')
      .send({ role: 'superadmin' });
    expect(spoofSuperadminRes.status).toBe(403);
    expect(spoofSuperadminRes.body.success).toBe(false);

    const missingAuthContextRes = await request(roleTestApp)
      .get('/api/test-authorize-without-auth')
      .send({ role: 'admin' });
    expect(missingAuthContextRes.status).toBe(401);
    expect(missingAuthContextRes.body.success).toBe(false);
  });

  it('fails closed (403) when authorize() is invoked with zero roles for an authenticated admin', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const failClosedApp = createApp({
      registerExtraRoutes(instance) {
        instance.get(
          '/api/test-authorize-empty-roles',
          authenticate,
          authorize(),
          (req, res) => res.status(200).json({ success: true })
        );
      }
    });

    const res = await request(failClosedApp)
      .get('/api/test-authorize-empty-roles')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('enforces loginRateLimiter deterministically with 429 JSON on the 4th consecutive request', async () => {
    const admin = await createTestAdmin();

    for (let i = 0; i < 3; i += 1) {
      const attempt = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '198.51.100.88')
        .set('x-test-enforce-rate-limit', '1')
        .send({
          identifier: admin.username,
          password: 'PasswordSalah123!'
        });
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.88')
      .set('x-test-enforce-rate-limit', '1')
      .send({
        identifier: admin.username,
        password: admin.password
      });

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      success: false,
      message: expect.any(String)
    });
  });
});
