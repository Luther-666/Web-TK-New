const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const mediaService = require('../services/media.service');

const uploadAdminMedia = asyncHandler(async (req, res) => {
  const media = await mediaService.uploadImageAsset(req.validatedImage, req.admin);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Foto berhasil diunggah.',
    data: media
  });
});

const servePublicMedia = asyncHandler(async (req, res) => {
  const media = await mediaService.getPublicMedia(req.params.id);
  const etag = `"${media.sha256Checksum}"`;

  res.setHeader('Content-Type', media.mimeType);
  res.setHeader('Content-Length', String(media.sizeBytes));
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

  const ifNoneMatch = req.get('if-none-match');
  if (ifNoneMatch && ifNoneMatch.split(',').map((s) => s.trim()).includes(etag)) {
    return res.status(304).end();
  }

  return res.status(200).send(media.fileData);
});

const deleteAdminMedia = asyncHandler(async (req, res) => {
  const result = await mediaService.deleteUnusedMedia(req.params.id);
  return sendSuccess(res, {
    message: 'Berkas foto yang tidak terpakai berhasil dihapus.',
    data: result
  });
});

module.exports = {
  uploadAdminMedia,
  servePublicMedia,
  deleteAdminMedia
};
