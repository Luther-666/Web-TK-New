const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');
const ASSETS_SRC = path.join(PROJECT_ROOT, 'assets');
const ASSETS_DEST = path.join(DIST_DIR, 'assets');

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

function copyDirectoryRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Direktori sumber tidak ditemukan: ${srcDir}`);
  }

  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  let copiedCount = 0;

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copiedCount += copyDirectoryRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      copiedCount += 1;
    }
  }

  return copiedCount;
}

function buildStatic() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  let htmlCount = 0;
  for (const page of ALLOWED_HTML_PAGES) {
    const srcPath = path.join(PROJECT_ROOT, page);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Halaman HTML allowlist tidak ditemukan: ${page}`);
    }
    fs.copyFileSync(srcPath, path.join(DIST_DIR, page));
    htmlCount += 1;
  }

  const assetFileCount = copyDirectoryRecursive(ASSETS_SRC, ASSETS_DEST);

  console.log(
    `[build-static] Selesai: ${htmlCount} halaman HTML dan ${assetFileCount} file aset disalin ke dist/`
  );

  return {
    distDir: DIST_DIR,
    htmlCount,
    assetFileCount
  };
}

if (require.main === module) {
  try {
    buildStatic();
  } catch (err) {
    console.error(`[build-static] Gagal membangun output statis: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  ALLOWED_HTML_PAGES,
  buildStatic
};
