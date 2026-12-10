const path = require('path');
const multer = require('multer');
const AppError = require('../utils/AppError');

const MAX_PPDB_FILE_BYTES = 2 * 1024 * 1024;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const EXTENSION_MIME_MAP = Object.freeze({
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
});

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
]);

const PAYMENT_PROOF_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp'
]);

const multerUpload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8',
  limits: {
    fileSize: MAX_PPDB_FILE_BYTES,
    files: 1
  }
});

const multerSingleFile = multerUpload.single('file');

function detectMimeFromMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return null;
  }

  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'image/png';
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function sanitizeOriginalName(rawName) {
  const normalizedSlashes = String(rawName || '').replace(/\\/g, '/');
  const baseName = path.basename(normalizedSlashes);
  const cleaned = baseName
    .replace(/[\x00-\x1f\x7f-\x9f]/g, '')
    .replace(/[/"\\<>|:*?]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return 'dokumen';
  }

  if (cleaned.length <= 255) {
    return cleaned;
  }

  const ext = path.extname(cleaned);
  if (ext && ext.length < 255) {
    return `${cleaned.slice(0, 255 - ext.length)}${ext}`;
  }

  return cleaned.slice(0, 255);
}

function uploadSinglePpdbFile(req, res, next) {
  multerSingleFile(req, res, (err) => {
    if (err) {
      return next(err);
    }
    return next();
  });
}

function verifyPpdbFileBuffer(req, res, next) {
  if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.size <= 0 || req.file.buffer.length <= 0) {
    return next(
      new AppError(400, 'Berkas persyaratan wajib diunggah dan tidak boleh kosong.', [
        { field: 'file', message: 'Berkas persyaratan wajib diunggah.' }
      ])
    );
  }

  if (req.file.buffer.length > MAX_PPDB_FILE_BYTES) {
    return next(
      new AppError(413, 'Ukuran berkas melebihi batas maksimal 2 MB.', [
        { field: 'file', message: 'Ukuran berkas maksimal 2 MB.' }
      ])
    );
  }

  const ext = path.extname(req.file.originalname || '').toLowerCase();
  const expectedMimeFromExt = EXTENSION_MIME_MAP[ext];
  const clientMime = String(req.file.mimetype || '').toLowerCase().trim();
  const detectedMime = detectMimeFromMagicBytes(req.file.buffer);
  const isPaymentProof = req.body && req.body.docType === 'bukti_bayar';
  const allowedSet = isPaymentProof ? PAYMENT_PROOF_MIME_TYPES : ALLOWED_MIME_TYPES;

  if (
    !expectedMimeFromExt ||
    !allowedSet.has(clientMime) ||
    !detectedMime ||
    clientMime !== expectedMimeFromExt ||
    detectedMime !== expectedMimeFromExt
  ) {
    const errMsg = isPaymentProof
      ? 'Bukti pembayaran harus berupa foto atau gambar berformat JPG, PNG, atau WebP.'
      : 'Isi berkas tidak cocok dengan format PDF, JPG, PNG, atau WebP yang diizinkan.';
    return next(
      new AppError(415, errMsg, [
        {
          field: 'file',
          message: errMsg
        }
      ])
    );
  }

  req.validatedFile = {
    buffer: req.file.buffer,
    mimeType: detectedMime,
    sizeBytes: req.file.buffer.length,
    originalName: sanitizeOriginalName(req.file.originalname)
  };

  return next();
}

module.exports = {
  MAX_PPDB_FILE_BYTES,
  detectMimeFromMagicBytes,
  sanitizeOriginalName,
  uploadSinglePpdbFile,
  verifyPpdbFileBuffer
};
