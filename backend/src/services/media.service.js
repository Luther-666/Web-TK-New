const crypto = require('crypto');
const AppError = require('../utils/AppError');
const mediaRepository = require('../repositories/media.repository');

async function uploadImageAsset(validatedImage, admin) {
  const sha256Checksum = crypto
    .createHash('sha256')
    .update(validatedImage.buffer)
    .digest('hex');

  return mediaRepository.createMediaAsset({
    originalName: validatedImage.originalName,
    mimeType: validatedImage.mimeType,
    sizeBytes: validatedImage.sizeBytes,
    sha256Checksum,
    fileData: validatedImage.buffer,
    uploadedBy: admin ? admin.id : null
  });
}

async function getPublicMedia(id) {
  const media = await mediaRepository.findMediaById(id);
  if (!media) {
    throw new AppError(404, 'Berkas gambar tidak ditemukan.');
  }
  return media;
}

async function deleteUnusedMedia(id) {
  const exists = await mediaRepository.mediaExists(id);
  if (!exists) {
    throw new AppError(404, 'Berkas gambar tidak ditemukan.');
  }

  const result = await mediaRepository.deleteMediaIfUnreferenced(id);
  if (result.referenced) {
    throw new AppError(409, 'Gambar ini masih digunakan pada konten website sehingga tidak dapat dihapus.');
  }

  return { id, deleted: result.deleted };
}

module.exports = {
  uploadImageAsset,
  getPublicMedia,
  deleteUnusedMedia
};
