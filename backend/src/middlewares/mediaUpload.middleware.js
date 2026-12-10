const path = require('path');
const multer = require('multer');
const AppError = require('../utils/AppError');
const { sanitizeOriginalName } = require('./upload.middleware');

const MAX_MEDIA_IMAGE_BYTES = 2 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const EXTENSION_IMAGE_MIME_MAP = Object.freeze({
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp'
]);

const multerImageUpload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8',
  limits: {
    fileSize: MAX_MEDIA_IMAGE_BYTES,
    files: 1
  }
});

const multerSingleImage = multerImageUpload.single('file');

function detectImageMimeFromMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) {
    return null;
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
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

function uploadSingleImageFile(req, res, next) {
  multerSingleImage(req, res, (err) => {
    if (err) {
      return next(err);
    }
    return next();
  });
}

function verifyImageFileBuffer(req, res, next) {
  if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.size <= 0 || req.file.buffer.length <= 0) {
    return next(
      new AppError(400, 'Berkas foto wajib diunggah dan tidak boleh kosong.', [
        { field: 'file', message: 'Berkas foto wajib diunggah.' }
      ])
    );
  }

  if (req.file.buffer.length > MAX_MEDIA_IMAGE_BYTES) {
    return next(
      new AppError(413, 'Ukuran foto melebihi batas maksimal 2 MB.', [
        { field: 'file', message: 'Ukuran foto maksimal 2 MB.' }
      ])
    );
  }

  const ext = path.extname(req.file.originalname || '').toLowerCase();
  const expectedMimeFromExt = EXTENSION_IMAGE_MIME_MAP[ext];
  const clientMime = String(req.file.mimetype || '').toLowerCase().trim();
  const detectedMime = detectImageMimeFromMagicBytes(req.file.buffer);

  if (
    !expectedMimeFromExt ||
    !ALLOWED_IMAGE_MIME_TYPES.has(clientMime) ||
    !detectedMime ||
    clientMime !== expectedMimeFromExt ||
    detectedMime !== expectedMimeFromExt
  ) {
    return next(
      new AppError(415, 'Format foto harus JPG, PNG, atau WebP yang valid.', [
        {
          field: 'file',
          message: 'Format foto harus JPG, PNG, atau WebP yang valid.'
        }
      ])
    );
  }

  req.validatedImage = {
    buffer: req.file.buffer,
    mimeType: detectedMime,
    sizeBytes: req.file.buffer.length,
    originalName: sanitizeOriginalName(req.file.originalname)
  };

  return next();
}

module.exports = {
  MAX_MEDIA_IMAGE_BYTES,
  detectImageMimeFromMagicBytes,
  uploadSingleImageFile,
  verifyImageFileBuffer
};
