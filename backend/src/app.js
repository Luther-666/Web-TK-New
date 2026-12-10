const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { loadEnv } = require('./config/env');
const AppError = require('./utils/AppError');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');

const CSP_DIRECTIVES = Object.freeze({
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
  styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
  imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
  frameSrc: ["'self'", 'blob:', 'https://www.google.com', 'https://maps.google.com'],
  connectSrc: ["'self'"],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  frameAncestors: ["'self'"]
});

function createApp(options = {}) {
  const env = options.env || loadEnv();
  const allowedOrigins = new Set(env.corsOrigins || []);
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: CSP_DIRECTIVES
      },
      crossOriginResourcePolicy: { policy: 'same-origin' }
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.get('origin');
      const host = req.get('host');
      const selfOrigin = host ? `${req.protocol}://${host}` : null;

      // Izinkan request same-origin (termasuk Vercel preview), tools server tanpa Origin, dan origin di CORS_ORIGINS
      if (!origin || (selfOrigin && origin === selfOrigin) || allowedOrigins.has(origin)) {
        return callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-test-enforce-rate-limit']
        });
      }

      return callback(new AppError(403, 'Origin tidak diizinkan oleh kebijakan CORS.'));
    })
  );

  app.use(express.json({ limit: '512kb' }));
  app.use(express.urlencoded({ extended: false, limit: '512kb' }));

  app.use('/api', apiRoutes);

  if (typeof options.registerExtraRoutes === 'function') {
    options.registerExtraRoutes(app);
  }

  app.use('/api/*', notFoundHandler);
  app.use('/api', notFoundHandler);
  app.use((req, res) => {
    res.status(404).type('text/plain; charset=utf-8').send('Halaman tidak ditemukan.');
  });
  app.use(errorHandler);

  return app;
}

const app = createApp();

module.exports = {
  app,
  createApp,
  CSP_DIRECTIVES
};
