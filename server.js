const path = require('path');
const express = require('express');
const helmet = require('helmet');
const { loadEnv } = require('./backend/src/config/env');
const { closePool } = require('./backend/src/config/database');
const { app, CSP_DIRECTIVES } = require('./backend/src/app');

const PROJECT_ROOT = __dirname;

const ALLOWED_HTML_PAGES = [
  'index.html',
  'profil.html',
  'akademik.html',
  'prestasi.html',
  'ppdb.html',
  'galeri.html',
  'berita.html',
  'detail-berita.html',
  'faq.html',
  'design-system.html',
  'admin.html'
];

const ADMIN_PAGE_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow'
};

function sendAllowedHtml(filename, extraHeaders = {}) {
  const filePath = path.join(PROJECT_ROOT, filename);
  const headerEntries = Object.entries(extraHeaders);
  return function serveHtmlPage(req, res, next) {
    for (const [key, value] of headerEntries) {
      res.setHeader(key, value);
    }
    res.sendFile(filePath, (err) => {
      if (!err) {
        return;
      }
      if (err.code === 'ENOENT') {
        res.status(404).send('Halaman belum tersedia.');
        return;
      }
      next(err);
    });
  };
}

function createDevServer() {
  const devApp = express();

  devApp.disable('x-powered-by');
  devApp.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: CSP_DIRECTIVES
      },
      crossOriginResourcePolicy: { policy: 'same-origin' }
    })
  );

  devApp.use(
    '/assets',
    express.static(path.join(PROJECT_ROOT, 'assets'), {
      dotfiles: 'ignore',
      index: false
    })
  );

  devApp.get('/', sendAllowedHtml('index.html'));
  for (const page of ALLOWED_HTML_PAGES) {
    const pageHeaders = page === 'admin.html' ? ADMIN_PAGE_HEADERS : undefined;
    devApp.get(`/${page}`, sendAllowedHtml(page, pageHeaders));
  }
  devApp.get(['/admin', '/admin/'], sendAllowedHtml('admin.html', ADMIN_PAGE_HEADERS));

  devApp.use(app);

  devApp.use((req, res) => {
    res.status(404).send('Halaman tidak ditemukan.');
  });

  return devApp;
}

function startServer() {
  const env = loadEnv();
  const devApp = createDevServer();
  let shuttingDown = false;

  const httpServer = devApp.listen(env.port, () => {
    console.log(`[server] Berjalan di http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`[server] Menerima ${signal}, menutup HTTP server dan pool PostgreSQL...`);

    const forceTimer = setTimeout(() => {
      process.exit(1);
    }, 5000);
    forceTimer.unref();

    httpServer.close(async (closeErr) => {
      if (closeErr) {
        console.error('[server] Gagal menutup HTTP server:', closeErr.message);
      }
      try {
        await closePool();
      } catch (poolErr) {
        console.error('[server] Gagal menutup pool PostgreSQL:', poolErr.message);
      }
      clearTimeout(forceTimer);
      process.exit(closeErr ? 1 : 0);
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return httpServer;
}

if (require.main === module) {
  startServer();
}

module.exports = {
  createDevServer,
  startServer
};
