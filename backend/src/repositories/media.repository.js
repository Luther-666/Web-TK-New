const { query } = require('../config/database');

const MEDIA_URL_UUID_REGEX = /^\/api\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

function extractMediaIdFromUrl(url) {
  if (typeof url !== 'string') {
    return null;
  }
  const match = MEDIA_URL_UUID_REGEX.exec(url.trim());
  return match ? match[1].toLowerCase() : null;
}

function buildMediaUrl(id) {
  return `/api/media/${id}`;
}

async function createMediaAsset({
  originalName,
  mimeType,
  sizeBytes,
  sha256Checksum,
  fileData,
  uploadedBy
}) {
  const result = await query(
    `INSERT INTO media_assets (
      original_name,
      mime_type,
      size_bytes,
      sha256_checksum,
      file_data,
      uploaded_by
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, original_name, mime_type, size_bytes, sha256_checksum, created_at`,
    [originalName, mimeType, sizeBytes, sha256Checksum, fileData, uploadedBy || null]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    url: buildMediaUrl(row.id),
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    sha256Checksum: row.sha256_checksum,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

async function findMediaById(id) {
  const result = await query(
    `SELECT id, original_name, mime_type, size_bytes, sha256_checksum, file_data, created_at
     FROM media_assets
     WHERE id = $1
     LIMIT 1`,
    [id]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const row = result.rows[0];
  return {
    id: row.id,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    sha256Checksum: row.sha256_checksum,
    fileData: row.file_data,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

async function mediaExists(id, clientArg) {
  const exec = clientArg ? clientArg.query.bind(clientArg) : query;
  const result = await exec('SELECT 1 FROM media_assets WHERE id = $1 LIMIT 1', [id]);
  return result.rows.length > 0;
}

async function countMediaReferences(mediaId, clientArg) {
  const exec = clientArg ? clientArg.query.bind(clientArg) : query;
  const mediaUrl = buildMediaUrl(mediaId);
  const result = await exec(
    `SELECT (
      (SELECT COUNT(*)::int FROM hero_slides WHERE media_id = $1::uuid OR image_url = $2) +
      (SELECT COUNT(*)::int FROM school_facilities WHERE media_id = $1::uuid OR image_url = $2) +
      (SELECT COUNT(*)::int FROM gallery_items WHERE media_id = $1::uuid OR image_url = $2) +
      (SELECT COUNT(*)::int FROM school_achievements WHERE media_id = $1::uuid OR image_url = $2) +
      (SELECT COUNT(*)::int FROM site_settings WHERE value->>'photoMediaId' = $1::text OR value->>'photoUrl' = $2 OR value::text LIKE '%' || $1::text || '%') +
      (SELECT COUNT(*)::int FROM news_articles WHERE image_url = $2)
    ) AS ref_count`,
    [mediaId, mediaUrl]
  );

  return Number(result.rows[0]?.ref_count || 0);
}

async function deleteMediaIfUnreferenced(mediaId, clientArg) {
  if (!mediaId) {
    return { deleted: false, referenced: false };
  }

  const normalizedId = String(mediaId).trim().toLowerCase();
  const exec = clientArg ? clientArg.query.bind(clientArg) : query;

  const refCount = await countMediaReferences(normalizedId, clientArg);
  if (refCount > 0) {
    return { deleted: false, referenced: true };
  }

  const res = await exec('DELETE FROM media_assets WHERE id = $1::uuid RETURNING id', [
    normalizedId
  ]);
  return { deleted: res.rowCount > 0, referenced: false };
}

module.exports = {
  MEDIA_URL_UUID_REGEX,
  extractMediaIdFromUrl,
  buildMediaUrl,
  createMediaAsset,
  findMediaById,
  mediaExists,
  countMediaReferences,
  deleteMediaIfUnreferenced
};
