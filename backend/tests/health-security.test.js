const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');
const { z } = require('zod');
const { MulterError } = require('multer');
const { loadEnv } = require('../src/config/env');
const { query } = require('../src/config/database');
const { ensureTestDbReady, closePool } = require('./helpers/db.helper');
const { app, createApp } = require('../src/app');
const { errorHandler } = require('../src/middlewares/error.middleware');
const { validate } = require('../src/middlewares/validate.middleware');
const { loginRateLimiter } = require('../src/middlewares/rateLimit.middleware');
const apiEntry = require('../../api/index.js');
const { createDevServer } = require('../../server.js');

describe('Express App Core, Security Middlewares, Health & Entry Points', () => {
  beforeAll(async () => {
    await ensureTestDbReady();
  });

  afterAll(async () => {
    await closePool();
  });

  it('GET /api/health returns 200 with ok status, connected database, and ISO timestamp', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.data).toMatchObject({
      status: 'ok',
      database: 'connected'
    });
    expect(typeof res.body.data.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(res.body.data.timestamp))).toBe(false);
  });

  it('sets Helmet security headers including CSP and hides x-powered-by', async () => {
    const res = await request(app).get('/api/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("connect-src 'self'");
    expect(res.headers['content-security-policy']).toContain("object-src 'none'");
    expect(res.headers['content-security-policy']).not.toContain('unpkg.com');
  });

  it('enforces strict CORS allowlist and permits requests without Origin header', async () => {
    const env = loadEnv();
    const allowedOrigin = env.corsOrigins[0] || 'http://localhost:3000';

    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', allowedOrigin);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe(allowedOrigin);

    const preflightRes = await request(app)
      .options('/api/health')
      .set('Origin', allowedOrigin)
      .set('Access-Control-Request-Method', 'GET');
    expect([200, 204]).toContain(preflightRes.status);
    expect(preflightRes.headers['access-control-allow-origin']).toBe(allowedOrigin);

    const blockedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example');
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.success).toBe(false);
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows same-origin mutating POST when corsOrigins is empty while rejecting cross-origin requests with 403', async () => {
    const emptyCorsApp = createApp({
      env: {
        ...loadEnv(),
        corsOrigins: []
      },
      registerExtraRoutes(instance) {
        instance.post('/api/test-cors-same-origin', (req, res) => {
          res.status(200).json({ success: true });
        });
      }
    });

    const server = await new Promise((resolve, reject) => {
      const s = emptyCorsApp.listen(0, '127.0.0.1', () => resolve(s));
      s.once('error', reject);
    });
    try {
      const { port } = server.address();
      const sameOrigin = `http://127.0.0.1:${port}`;

      const sameOriginRes = await request(server)
        .post('/api/test-cors-same-origin')
        .set('Origin', sameOrigin)
        .send({ ok: true });
      expect(sameOriginRes.status).toBe(200);
      expect(sameOriginRes.body.success).toBe(true);
      expect(sameOriginRes.headers['access-control-allow-origin']).toBe(sameOrigin);
      expect(sameOriginRes.headers['access-control-allow-credentials']).toBe('true');

      const previewSameOriginRes = await request(server)
        .post('/api/test-cors-same-origin')
        .set('Host', 'aba-pacitan-git-feat.vercel.app')
        .set('X-Forwarded-Proto', 'https')
        .set('Origin', 'https://aba-pacitan-git-feat.vercel.app')
        .send({ ok: true });
      expect(previewSameOriginRes.status).toBe(200);
      expect(previewSameOriginRes.headers['access-control-allow-origin']).toBe(
        'https://aba-pacitan-git-feat.vercel.app'
      );

      const crossOriginRes = await request(server)
        .post('/api/test-cors-same-origin')
        .set('Origin', 'https://evil.example')
        .send({ ok: true });
      expect(crossOriginRes.status).toBe(403);
      expect(crossOriginRes.body.success).toBe(false);
      expect(crossOriginRes.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('returns 400 JSON when receiving malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{bad-json');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(typeof res.body.message).toBe('string');
  });

  it('returns 404 JSON on unknown /api routes', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: expect.any(String)
    });
  });

  it('sanitizes unhandled internal DB errors on 500 without leaking table names or stack traces', async () => {
    const testApp = createApp({
      registerExtraRoutes(instance) {
        instance.get('/api/test-internal-error', () => {
          throw new Error('relation "secret_table" failed');
        });
      }
    });

    const res = await request(testApp).get('/api/test-internal-error');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(typeof res.body.message).toBe('string');
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('secret_table');
    expect(serialized).not.toContain('relation');
    expect(serialized).not.toContain('stack');
  });

  it('errorHandler maps MulterError and PostgreSQL error codes accurately', async () => {
    const unitApp = express();
    unitApp.get('/multer-size', (req, res, next) => next(new MulterError('LIMIT_FILE_SIZE')));
    unitApp.get('/multer-other', (req, res, next) => next(new MulterError('LIMIT_UNEXPECTED_FILE')));
    unitApp.get('/pg-22p02', (req, res, next) => next(Object.assign(new Error('invalid uuid'), { code: '22P02' })));
    unitApp.get('/pg-23505', (req, res, next) => next(Object.assign(new Error('duplicate key'), { code: '23505' })));
    unitApp.get('/pg-23503', (req, res, next) => next(Object.assign(new Error('fk violation'), { code: '23503' })));
    unitApp.use(errorHandler);

    const sizeRes = await request(unitApp).get('/multer-size');
    expect(sizeRes.status).toBe(413);
    expect(sizeRes.body.success).toBe(false);

    const otherMulterRes = await request(unitApp).get('/multer-other');
    expect(otherMulterRes.status).toBe(400);
    expect(otherMulterRes.body.success).toBe(false);

    const uuidRes = await request(unitApp).get('/pg-22p02');
    expect(uuidRes.status).toBe(400);
    expect(uuidRes.body.success).toBe(false);

    const dupRes = await request(unitApp).get('/pg-23505');
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);

    const fkRes = await request(unitApp).get('/pg-23503');
    expect(fkRes.status).toBe(400);
    expect(fkRes.body.success).toBe(false);
  });

  it('validate middleware coerces valid inputs and formats Zod errors into 400 AppError', async () => {
    const valApp = express();
    valApp.use(express.json());
    valApp.post(
      '/items/:id',
      validate({
        params: z.object({ id: z.coerce.number().int().positive() }),
        query: z.object({ page: z.coerce.number().int().min(1).default(1) }),
        body: z.object({
          name: z.string().trim().min(3, 'Nama minimal 3 karakter.')
        })
      }),
      (req, res) => {
        res.status(200).json({
          success: true,
          params: req.params,
          query: req.query,
          body: req.body
        });
      }
    );
    valApp.use(errorHandler);

    const validRes = await request(valApp)
      .post('/items/42?page=2')
      .send({ name: '  Aisyiyah  ' });
    expect(validRes.status).toBe(200);
    expect(validRes.body.params).toEqual({ id: 42 });
    expect(validRes.body.query).toEqual({ page: 2 });
    expect(validRes.body.body).toEqual({ name: 'Aisyiyah' });

    const invalidRes = await request(valApp)
      .post('/items/abc?page=0')
      .send({ name: 'ab' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);
    expect(Array.isArray(invalidRes.body.errors)).toBe(true);
    expect(invalidRes.body.errors.length).toBeGreaterThanOrEqual(2);
    expect(invalidRes.body.errors[0]).toEqual({
      field: expect.any(String),
      message: expect.any(String)
    });
  });

  it('rateLimit middleware persists counters in PostgreSQL, skips by default in test mode, and enforces 429 when x-test-enforce-rate-limit is 1', async () => {
    await query('DELETE FROM rate_limit_counters');
    try {
      const rlApp = express();
      rlApp.set('trust proxy', 1);
      rlApp.post('/login', loginRateLimiter, (req, res) => {
        res.status(200).json({ success: true });
      });

      for (let i = 0; i < 5; i += 1) {
        const skipped = await request(rlApp).post('/login');
        expect(skipped.status).toBe(200);
      }

      for (let i = 0; i < 3; i += 1) {
        const allowed = await request(rlApp)
          .post('/login')
          .set('X-Forwarded-For', '198.51.100.77')
          .set('x-test-enforce-rate-limit', '1');
        expect(allowed.status).toBe(200);
      }

      const blocked = await request(rlApp)
        .post('/login')
        .set('X-Forwarded-For', '198.51.100.77')
        .set('x-test-enforce-rate-limit', '1');
      expect(blocked.status).toBe(429);
      expect(blocked.body).toEqual({
        success: false,
        message: expect.any(String)
      });

      const counterRes = await query(
        'SELECT bucket_key, hits FROM rate_limit_counters WHERE bucket_key LIKE $1',
        ['login:%198.51.100.77%']
      );
      expect(counterRes.rows).toHaveLength(1);
      expect(Number(counterRes.rows[0].hits)).toBe(4);
    } finally {
      await query('DELETE FROM rate_limit_counters');
    }
  });

  it('api/index.js exports a callable Express handler without opening a listening socket', async () => {
    expect(typeof apiEntry).toBe('function');

    const res = await request(apiEntry).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('server.js serves /assets and allowlisted HTML pages while blocking .env, package.json, and backend files', async () => {
    const devServer = createDevServer();

    const homeRes = await request(devServer).get('/');
    expect(homeRes.status).toBe(200);
    expect(homeRes.headers['content-type']).toContain('text/html');

    const ppdbRes = await request(devServer).get('/ppdb.html');
    expect(ppdbRes.status).toBe(200);
    expect(ppdbRes.headers['content-type']).toContain('text/html');

    const prestasiRes = await request(devServer).get('/prestasi.html');
    expect(prestasiRes.status).toBe(200);
    expect(prestasiRes.headers['content-type']).toContain('text/html');

    const assetRes = await request(devServer).get('/assets/js/main.js');
    expect(assetRes.status).toBe(200);

    const envRes = await request(devServer).get('/.env');
    expect(envRes.status).toBe(404);

    const traversalRes = await request(devServer).get('/assets/%2e%2e/.env');
    expect(traversalRes.status).toBe(404);

    const pkgRes = await request(devServer).get('/package.json');
    expect(pkgRes.status).toBe(404);

    const backendRes = await request(devServer).get('/backend/src/config/env.js');
    expect(backendRes.status).toBe(404);

    const apiNotFoundThroughDev = await request(devServer).get('/api/does-not-exist');
    expect(apiNotFoundThroughDev.status).toBe(404);
    expect(apiNotFoundThroughDev.body.success).toBe(false);
  });

  it('server.js serves /admin, /admin/, and /admin.html with admin HTML, Helmet headers, and X-Robots-Tag', async () => {
    const devServer = createDevServer();
    const expectedHtml = fs.readFileSync(path.resolve(__dirname, '../../admin.html'), 'utf8');

    for (const adminPath of ['/admin', '/admin/', '/admin.html']) {
      const res = await request(devServer).get(adminPath);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBeDefined();
      expect(res.headers['content-security-policy']).toContain("default-src 'self'");
      expect(res.headers['content-security-policy']).not.toContain('unpkg.com');
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.text).toBe(expectedHtml);
    }
  });

  it('vercel.json configures /admin and /admin/ rewrites plus CSP and X-Robots-Tag headers for all admin paths', () => {
    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../../vercel.json'), 'utf8')
    );

    expect(vercelConfig.rewrites).toEqual(
      expect.arrayContaining([
        { source: '/admin', destination: '/admin.html' },
        { source: '/admin/', destination: '/admin.html' },
        { source: '/api/(.*)', destination: '/api/index.js' }
      ])
    );

    const globalRule = vercelConfig.headers.find((item) => item.source === '/(.*)');
    expect(globalRule).toBeDefined();
    const cspHeader = globalRule.headers.find((h) => h.key === 'Content-Security-Policy');
    expect(cspHeader).toBeDefined();
    expect(cspHeader.value).toContain("script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com");
    expect(cspHeader.value).toContain("frame-src 'self' blob: https://www.google.com https://maps.google.com");
    expect(cspHeader.value).toContain("connect-src 'self'");
    expect(cspHeader.value).not.toContain('unpkg.com');

    for (const adminSource of ['/admin', '/admin/', '/admin.html']) {
      const rule = vercelConfig.headers.find((item) => item.source === adminSource);
      expect(rule).toBeDefined();
      expect(rule.headers).toEqual(
        expect.arrayContaining([
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' }
        ])
      );
    }
  });
});
