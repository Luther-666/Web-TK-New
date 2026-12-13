const crypto = require('crypto');
const AppError = require('../utils/AppError');
const { buildCsv } = require('../utils/csv');
const ppdbRepository = require('../repositories/ppdb.repository');

const CSV_EXPORT_HEADERS = [
  'Kode Pendaftaran',
  'Tahun Ajaran',
  'Status',
  'Tanggal Daftar',
  'Kelompok Belajar',
  'Program Layanan',
  'Nama Lengkap Anak',
  'Nama Orang Tua',
  'Nama Panggilan',
  'NIK Anak',
  'Jenis Kelamin',
  'Agama',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Alamat Jalan',
  'RT',
  'RW',
  'Desa/Kelurahan',
  'Kecamatan',
  'Kabupaten',
  'Kode Pos',
  'No. WhatsApp',
  'Jumlah Saudara',
  'Status Anak',
  'Asal Sekolah',
  'Ukuran Seragam Hijau',
  'Ukuran Seragam Batik',
  'Ukuran Seragam Olahraga',
  'Nama Ayah',
  'NIK Ayah',
  'Pekerjaan Ayah',
  'Telepon Ayah',
  'Nama Ibu',
  'NIK Ibu',
  'Pekerjaan Ibu',
  'Telepon Ibu',
  'Nama Wali',
  'Hubungan Wali',
  'Telepon Wali',
  'Penghasilan Sebulan',
  'Email Orang Tua',
  'Skema Pembayaran',
  'Saluran Pembayaran',
  'Penanda Tangan Pernyataan',
  'Kondisi Kandungan',
  'Perkembangan 12 Bulan',
  'Imunisasi',
  'Jumlah Berkas',
  'Bukti Pembayaran',
  'Catatan Admin',
  'Waktu Verifikasi'
];

function formatExportTimestamp(val) {
  if (!val) {
    return '';
  }
  return val instanceof Date ? val.toISOString() : String(val);
}

async function uploadDocument(validatedFile, docType) {
  const uploadToken = crypto.randomBytes(32).toString('hex');
  const sha256Checksum = ppdbRepository.sha256Hex(validatedFile.buffer);
  const uploadTokenHash = ppdbRepository.sha256Hex(uploadToken);

  const saved = await ppdbRepository.createUploadedDocument({
    docType,
    originalName: validatedFile.originalName,
    mimeType: validatedFile.mimeType,
    sizeBytes: validatedFile.sizeBytes,
    sha256Checksum,
    uploadTokenHash,
    fileData: validatedFile.buffer
  });

  return {
    id: saved.id,
    uploadToken,
    docType: saved.docType,
    originalName: saved.originalName,
    mimeType: saved.mimeType,
    sizeBytes: saved.sizeBytes
  };
}

async function createRegistration(payload) {
  return ppdbRepository.createRegistration(payload);
}

async function attachPaymentProof(payload) {
  return ppdbRepository.attachPaymentProofToRegistration(payload);
}

async function createPaymentSubmission(payload) {
  const accessToken = crypto.randomBytes(32).toString('hex');
  const accessTokenHash = ppdbRepository.sha256Hex(accessToken);

  const saved = await ppdbRepository.createPaymentSubmission({
    ...payload,
    accessTokenHash
  });

  return {
    ...saved,
    accessToken
  };
}

async function checkPaymentSubmissionStatus(payload) {
  return ppdbRepository.findPaymentSubmissionStatus(payload);
}

async function listAdminPaymentSubmissions(filters) {
  const { items, total, summary } = await ppdbRepository.findAdminPaymentSubmissions(filters);
  const totalPages = total === 0 ? 0 : Math.ceil(total / filters.limit);

  return {
    items,
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages,
      summary
    }
  };
}

async function reviewAdminPaymentSubmission(id, { status, adminNotes }, admin) {
  const updated = await ppdbRepository.reviewPaymentSubmissionStatus(id, {
    status,
    adminNotes,
    adminId: admin.id
  });
  if (!updated) {
    throw new AppError(404, 'Data verifikasi pembayaran tidak ditemukan.');
  }
  return updated;
}

async function deleteAdminPaymentSubmission(id) {
  const deleted = await ppdbRepository.deletePaymentSubmissionById(id);
  if (!deleted) {
    throw new AppError(404, 'Data verifikasi pembayaran tidak ditemukan.');
  }
  return deleted;
}

async function listAdminRegistrations(filters) {
  const { items, total, summary } = await ppdbRepository.findAdminRegistrations(filters);
  const totalPages = total === 0 ? 0 : Math.ceil(total / filters.limit);

  return {
    items,
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages,
      summary
    }
  };
}

async function exportAdminRegistrationsCsv(filters) {
  const rows = await ppdbRepository.findRegistrationsForExport(filters);

  const csvRows = rows.map((r) => [
    r.reg_code,
    r.academic_year,
    r.status,
    formatExportTimestamp(r.created_at),
    r.kelompok_belajar || '',
    r.program_kelas || '',
    r.nama_anak || '',
    r.nama_orang_tua || [r.ayah_name, r.ibu_name].filter(Boolean).join(' & ') || '',
    r.nama_panggilan || '',
    r.nik_anak || '',
    r.jenis_kelamin || '',
    r.agama_anak || '',
    r.tempat_lahir || '',
    r.tanggal_lahir || '',
    r.alamat_jalan || '',
    r.alamat_rt || '',
    r.alamat_rw || '',
    r.desa_kelurahan || '',
    r.kecamatan || '',
    r.kabupaten || '',
    r.kode_pos || '',
    r.no_whatsapp || '',
    r.jumlah_saudara !== null && r.jumlah_saudara !== undefined ? r.jumlah_saudara : '',
    r.status_anak || '',
    r.asal_sekolah || '',
    r.ukuran_hijau || '',
    r.ukuran_batik || '',
    r.ukuran_olga || '',
    r.ayah_name || '',
    r.ayah_nik || '',
    r.ayah_occupation || '',
    r.ayah_phone || '',
    r.ibu_name || '',
    r.ibu_nik || '',
    r.ibu_occupation || '',
    r.ibu_phone || '',
    r.wali_name || '',
    r.wali_relation_status || '',
    r.wali_phone || '',
    r.penghasilan_sebulan || '',
    r.email_ortu || '',
    r.rencana_bayar || '',
    r.saluran_bayar || '',
    r.penandatangan_pernyataan || '',
    r.kondisi_kandungan || '',
    r.perkembangan_12bln || '',
    Array.isArray(r.imunisasi) ? r.imunisasi.join(', ') : '',
    Number(r.document_count || 0),
    r.has_payment_proof ? 'Sudah Unggah' : 'Belum Unggah',
    r.admin_notes || '',
    formatExportTimestamp(r.verified_at)
  ]);

  return buildCsv(CSV_EXPORT_HEADERS, csvRows);
}

async function getAdminRegistrationDetail(id) {
  const detail = await ppdbRepository.findRegistrationDetailById(id);
  if (!detail) {
    throw new AppError(404, 'Data pendaftaran PPDB tidak ditemukan.');
  }
  return detail;
}

async function updateAdminRegistrationStatus(id, { status, adminNotes }, admin) {
  const updated = await ppdbRepository.updateRegistrationStatus(id, {
    status,
    adminNotes,
    adminId: admin.id
  });
  if (!updated) {
    throw new AppError(404, 'Data pendaftaran PPDB tidak ditemukan.');
  }
  return updated;
}

async function deleteAdminRegistration(id) {
  const deleted = await ppdbRepository.deleteRegistrationById(id);
  if (!deleted) {
    throw new AppError(404, 'Data pendaftaran PPDB tidak ditemukan.');
  }
  return deleted;
}

async function getAdminDocumentBinary(docId) {
  const doc = await ppdbRepository.findDocumentBinaryById(docId);
  if (!doc) {
    throw new AppError(404, 'Berkas dokumen tidak ditemukan.');
  }
  return doc;
}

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
