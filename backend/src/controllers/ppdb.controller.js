const path = require('path');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const ppdbService = require('../services/ppdb.service');

function buildContentDisposition(dispositionType, rawName) {
  const disposition = dispositionType === 'inline' ? 'inline' : 'attachment';
  const normalized = typeof String.prototype.toWellFormed === 'function'
    ? String(rawName || '').toWellFormed()
    : String(rawName || '');
  const baseName = path.basename(normalized.replace(/\\/g, '/'));
  const utf8Name =
    baseName
      .replace(/[\x00-\x1f\x7f-\x9f]/g, '')
      .replace(/["\\/;]/g, '_')
      .replace(/\s+/g, ' ')
      .trim() || 'dokumen';

  const asciiFallback =
    utf8Name
      .replace(/[^\x20-\x7e]/g, '_')
      .replace(/["\\/;]/g, '_')
      .replace(/\s+/g, ' ')
      .trim() || 'dokumen';

  if (utf8Name === asciiFallback) {
    return `${disposition}; filename="${asciiFallback}"`;
  }

  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(utf8Name)}`;
}

const uploadDocument = asyncHandler(async (req, res) => {
  const uploaded = await ppdbService.uploadDocument(req.validatedFile, req.body.docType);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Berkas persyaratan berhasil diunggah.',
    data: uploaded
  });
});

const createRegistration = asyncHandler(async (req, res) => {
  const created = await ppdbService.createRegistration(req.body);
  const msg = created && created.hasPaymentProof
    ? 'Pendaftaran siswa dan bukti pembayaran berhasil dikirim.'
    : 'Formulir pendaftaran PPDB berhasil disimpan.';

  return sendSuccess(res, {
    statusCode: 201,
    message: msg,
    data: created
  });
});

const attachPaymentProof = asyncHandler(async (req, res) => {
  const linked = await ppdbService.attachPaymentProof(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Bukti pembayaran berhasil dikirim dan terhubung dengan data pendaftaran siswa.',
    data: linked
  });
});

const createPaymentSubmission = asyncHandler(async (req, res) => {
  const created = await ppdbService.createPaymentSubmission(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Bukti pembayaran berhasil dikirim ke dashboard admin. Silakan tunggu verifikasi (ACC) admin untuk membuka formulir Tahap 2.',
    data: created
  });
});

const checkPaymentSubmissionStatus = asyncHandler(async (req, res) => {
  const result = await ppdbService.checkPaymentSubmissionStatus(req.body);
  let msg = 'Bukti pembayaran sedang menunggu verifikasi admin sekolah.';
  if (result.isRegistrationCompleted) {
    msg = 'Pembayaran sudah disetujui dan formulir pendaftaran telah selesai dikirim.';
  } else if (result.status === 'disetujui') {
    msg = 'Bukti pembayaran telah disetujui (ACC) admin! Formulir pendaftaran Tahap 2 kini terbuka.';
  } else if (result.status === 'ditolak') {
    msg = 'Bukti pembayaran ditolak oleh admin. Silakan periksa catatan admin dan unggah ulang bukti transfer yang valid.';
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: msg,
    data: result
  });
});

const listAdminPaymentSubmissions = asyncHandler(async (req, res) => {
  const result = await ppdbService.listAdminPaymentSubmissions(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar verifikasi pembayaran PPDB berhasil dimuat.',
    data: result.items,
    meta: result.meta
  });
});

const reviewAdminPaymentSubmission = asyncHandler(async (req, res) => {
  const updated = await ppdbService.reviewAdminPaymentSubmission(
    req.params.id,
    req.body,
    req.admin
  );

  let msg = 'Status verifikasi pembayaran berhasil diperbarui.';
  if (updated.status === 'disetujui') {
    msg = 'Bukti pembayaran disetujui (ACC). Formulir pendaftaran Tahap 2 kini terbuka untuk orang tua.';
  } else if (updated.status === 'ditolak') {
    msg = 'Bukti pembayaran ditandai ditolak.';
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: msg,
    data: updated
  });
});

const deleteAdminPaymentSubmission = asyncHandler(async (req, res) => {
  const deleted = await ppdbService.deleteAdminPaymentSubmission(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Data verifikasi pembayaran berhasil dihapus.',
    data: deleted
  });
});

const listAdminRegistrations = asyncHandler(async (req, res) => {
  const result = await ppdbService.listAdminRegistrations(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar pendaftaran PPDB berhasil dimuat.',
    data: result.items,
    meta: result.meta
  });
});

const exportAdminRegistrationsCsv = asyncHandler(async (req, res) => {
  const csvContent = await ppdbService.exportAdminRegistrationsCsv(req.query);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rekap-ppdb-2026-2027.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  return res.status(200).send(csvContent);
});

const getAdminRegistrationDetail = asyncHandler(async (req, res) => {
  const detail = await ppdbService.getAdminRegistrationDetail(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail pendaftaran PPDB berhasil dimuat.',
    data: detail
  });
});

const updateAdminRegistrationStatus = asyncHandler(async (req, res) => {
  const updated = await ppdbService.updateAdminRegistrationStatus(
    req.params.id,
    req.body,
    req.admin
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Status pendaftaran PPDB berhasil diperbarui.',
    data: updated
  });
});

const deleteAdminRegistration = asyncHandler(async (req, res) => {
  const deleted = await ppdbService.deleteAdminRegistration(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Data pendaftaran PPDB berhasil dihapus.',
    data: deleted
  });
});

const getAdminDocumentBinary = asyncHandler(async (req, res) => {
  const doc = await ppdbService.getAdminDocumentBinary(req.params.docId);
  const dispositionType = req.query.download === '0' ? 'inline' : 'attachment';
  const contentDisposition = buildContentDisposition(dispositionType, doc.originalName);

  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('Content-Length', String(doc.sizeBytes));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', contentDisposition);

  return res.status(200).send(doc.fileData);
});

module.exports = {
  uploadDocument,
  createRegistration,
  attachPaymentProof,
  createPaymentSubmission,
  checkPaymentSubmissionStatus,
  listAdminPaymentSubmissions,
  reviewAdminPaymentSubmission,
  deleteAdminPaymentSubmission,
  listAdminRegistrations,
  exportAdminRegistrationsCsv,
  getAdminRegistrationDetail,
  updateAdminRegistrationStatus,
  deleteAdminRegistration,
  getAdminDocumentBinary
};
