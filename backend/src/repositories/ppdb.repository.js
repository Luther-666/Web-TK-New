const crypto = require('crypto');
const { query, withTransaction } = require('../config/database');
const { loadEnv } = require('../config/env');
const AppError = require('../utils/AppError');

const MAX_UNCLAIMED_UPLOAD_COUNT = 50;
const MAX_UNCLAIMED_UPLOAD_BYTES = 50 * 1024 * 1024;
let paymentGateSchemaReadyPromise = null;

async function ensurePaymentGateSchema() {
  if (!paymentGateSchemaReadyPromise) {
    paymentGateSchemaReadyPromise = (async () => {
      const checkRes = await query(`
        SELECT
          to_regclass('public.ppdb_payment_submissions') IS NOT NULL AS has_table,
          EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'ppdb_registrations'
              AND column_name = 'payment_submission_id'
          ) AS has_col
      `);

      const row = checkRes.rows[0] || {};
      if (row.has_table && row.has_col) {
        return true;
      }

      await withTransaction(async (client) => {
        await client.query("SELECT pg_advisory_xact_lock(hashtext('migrate_006_ppdb_payment_gate'))");
        await client.query(`
          CREATE SEQUENCE IF NOT EXISTS ppdb_pay_seq START WITH 1 INCREMENT BY 1;

          CREATE TABLE IF NOT EXISTS ppdb_payment_submissions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            payment_code VARCHAR(32) NOT NULL UNIQUE,
            academic_year VARCHAR(16) NOT NULL DEFAULT '2026/2027',
            nama_anak VARCHAR(150) NOT NULL,
            nama_orang_tua VARCHAR(150) NOT NULL,
            no_whatsapp VARCHAR(25) NOT NULL,
            rencana_bayar VARCHAR(60) NOT NULL,
            saluran_bayar VARCHAR(80) NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'menunggu'
              CHECK (status IN ('menunggu', 'disetujui', 'ditolak')),
            admin_notes TEXT,
            reviewed_by UUID REFERENCES admins(id) ON DELETE SET NULL,
            reviewed_at TIMESTAMPTZ,
            access_token_hash VARCHAR(64) NOT NULL,
            proof_document_id UUID NOT NULL UNIQUE REFERENCES ppdb_documents(id) ON DELETE RESTRICT,
            registration_id UUID UNIQUE REFERENCES ppdb_registrations(id) ON DELETE SET NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE INDEX IF NOT EXISTS idx_ppdb_pay_sub_status_created
            ON ppdb_payment_submissions (status, created_at DESC);

          CREATE INDEX IF NOT EXISTS idx_ppdb_pay_sub_code_upper
            ON ppdb_payment_submissions (UPPER(payment_code));

          ALTER TABLE ppdb_registrations
            ADD COLUMN IF NOT EXISTS payment_submission_id UUID UNIQUE REFERENCES ppdb_payment_submissions(id) ON DELETE SET NULL;
        `);

        const migTableRes = await client.query(
          "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS has_mig"
        );
        if (migTableRes.rows[0] && migTableRes.rows[0].has_mig) {
          await client.query(
            `INSERT INTO schema_migrations (filename)
             VALUES ('006_ppdb_payment_gate.sql')
             ON CONFLICT (filename) DO NOTHING`
          );
        }
      });

      return true;
    })().catch((err) => {
      paymentGateSchemaReadyPromise = null;
      throw err;
    });
  }

  return paymentGateSchemaReadyPromise;
}

const SORT_COLUMN_MAP = Object.freeze({
  created_at: 'r.created_at',
  nama_anak: 'r.nama_anak',
  reg_code: 'r.reg_code',
  status: 'r.status'
});

const FAMILY_HEALTH_FIELDS = Object.freeze([
  { key: 'statusRumah', column: 'status_rumah', type: 'string' },
  { key: 'penghuniTotal', column: 'penghuni_total', type: 'int' },
  { key: 'penghuniDewasa', column: 'penghuni_dewasa', type: 'int' },
  { key: 'penghuniAnak', column: 'penghuni_anak', type: 'int' },
  { key: 'tempatBermain', column: 'tempat_bermain', type: 'string' },
  { key: 'pergaulanSebaya', column: 'pergaulan_sebaya', type: 'string' },
  { key: 'makanPagi', column: 'makan_pagi', type: 'string' },
  { key: 'makanSiang', column: 'makan_siang', type: 'string' },
  { key: 'makanSore', column: 'makan_sore', type: 'string' },
  { key: 'makanSela', column: 'makan_sela', type: 'string' },
  { key: 'hubunganAyah', column: 'hubungan_ayah', type: 'string' },
  { key: 'hubunganIbu', column: 'hubungan_ibu', type: 'string' },
  { key: 'hubunganSaudara', column: 'hubungan_saudara', type: 'string' },
  { key: 'bakMandiri', column: 'bak_mandiri', type: 'string' },
  { key: 'babMandiri', column: 'bab_mandiri', type: 'string' },
  { key: 'tidurMalamJam', column: 'tidur_malam_jam', type: 'string' },
  { key: 'bangunPagiJam', column: 'bangun_pagi_jam', type: 'string' },
  { key: 'tidurSiangMulai', column: 'tidur_siang_mulai', type: 'string' },
  { key: 'tidurSiangSelesai', column: 'tidur_siang_selesai', type: 'string' },
  { key: 'kualitasTidurMalam', column: 'kualitas_tidur_malam', type: 'string' },
  { key: 'frekuensiTidurSiang', column: 'frekuensi_tidur_siang', type: 'string' },
  { key: 'kencingTidur', column: 'kencing_tidur', type: 'string' },
  { key: 'mulutTidur', column: 'mulut_tidur', type: 'string' },
  { key: 'catatanTidur', column: 'catatan_tidur', type: 'string' },
  { key: 'kondisiKandungan', column: 'kondisi_kandungan', type: 'string' },
  { key: 'ketKandungan', column: 'ket_kandungan', type: 'string' },
  { key: 'perkembangan12bln', column: 'perkembangan_12bln', type: 'string' },
  { key: 'ketPerkembangan', column: 'ket_perkembangan', type: 'string' },
  { key: 'disusuiOleh', column: 'disusui_oleh', type: 'string' },
  { key: 'lamaAsi', column: 'lama_asi', type: 'int' },
  { key: 'jenisSusu', column: 'jenis_susu', type: 'string' },
  { key: 'makananTambahan', column: 'makanan_tambahan', type: 'string' },
  { key: 'kelainanTubuh', column: 'kelainan_tubuh', type: 'string' },
  { key: 'bakatAnak', column: 'bakat_anak', type: 'string' },
  { key: 'penyakitKeras', column: 'penyakit_keras', type: 'string' },
  { key: 'imunisasi', column: 'imunisasi', type: 'array', cast: '::text[]' },
  { key: 'imunisasiLainnya', column: 'imunisasi_lainnya', type: 'string' }
]);

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function verifyUploadToken(rawToken, storedHash) {
  if (typeof rawToken !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const computedBuf = Buffer.from(sha256Hex(rawToken), 'utf8');
  const storedBuf = Buffer.from(storedHash.trim().toLowerCase(), 'utf8');
  if (computedBuf.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(computedBuf, storedBuf);
}

function buildPaymentApprovalToken({ id, paymentCode, proofDocumentId }) {
  const { jwtSecret } = loadEnv();
  return crypto
    .createHmac('sha256', jwtSecret)
    .update(`ppdb-pay-acc:${id}:${String(paymentCode || '').toUpperCase()}:${proofDocumentId}`)
    .digest('hex');
}

function verifyPaymentApprovalToken(providedToken, { id, paymentCode, proofDocumentId }) {
  if (typeof providedToken !== 'string' || providedToken.trim().length < 32) {
    return false;
  }
  const expected = buildPaymentApprovalToken({ id, paymentCode, proofDocumentId });
  const providedBuf = Buffer.from(providedToken.trim().toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function escapeLikePattern(value) {
  return value.replace(/[!%_]/g, '!$&');
}

function toIsoString(val) {
  if (!val) {
    return null;
  }
  return val instanceof Date ? val.toISOString() : val;
}

function normalizePhoneForMatch(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) {
    return '';
  }
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

function phonesMatchTimingSafe(inputPhone, storedPhone) {
  const a = normalizePhoneForMatch(inputPhone);
  const b = normalizePhoneForMatch(storedPhone);
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function normalizeNameForMatch(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function mapRegistrationListItem(row) {
  return {
    id: row.id,
    regCode: row.reg_code,
    registrationMode: row.registration_mode || 'lengkap',
    academicYear: row.academic_year,
    status: row.status,
    kelompokBelajar: row.kelompok_belajar ?? null,
    programKelas: row.program_kelas ?? null,
    namaAnak: row.nama_anak,
    namaOrangTua: row.nama_orang_tua ?? null,
    nikAnak: row.nik_anak ?? null,
    jenisKelamin: row.jenis_kelamin ?? null,
    tanggalLahir: row.tanggal_lahir ?? null,
    alamatJalan: row.alamat_jalan ?? null,
    noWhatsapp: row.no_whatsapp,
    ayahName: row.ayah_name ?? null,
    ibuName: row.ibu_name ?? null,
    documentCount: Number(row.document_count || 0),
    hasPaymentProof: Boolean(row.has_payment_proof),
    hasDuplicateNik: Boolean(row.has_duplicate_nik),
    adminNotes: row.admin_notes ?? null,
    verifiedBy: row.verified_by ?? null,
    verifiedAt: toIsoString(row.verified_at),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at)
  };
}

function mapRegistrationDetail(row) {
  return {
    id: row.id,
    regCode: row.reg_code,
    registrationMode: row.registration_mode || 'lengkap',
    academicYear: row.academic_year,
    status: row.status,
    adminNotes: row.admin_notes ?? null,
    verifiedBy: row.verified_by ?? null,
    verifiedByName: row.verified_by_name ?? null,
    verifiedAt: toIsoString(row.verified_at),
    hasDuplicateNik: Boolean(row.has_duplicate_nik),
    kelompokBelajar: row.kelompok_belajar ?? null,
    programKelas: row.program_kelas ?? null,
    ukuranHijau: row.ukuran_hijau ?? null,
    ukuranBatik: row.ukuran_batik ?? null,
    ukuranOlga: row.ukuran_olga ?? null,
    penghasilanSebulan: row.penghasilan_sebulan ?? null,
    emailOrtu: row.email_ortu ?? null,
    rencanaBayar: row.rencana_bayar ?? null,
    saluranBayar: row.saluran_bayar ?? null,
    paymentSubmissionId: row.payment_submission_id ?? null,
    paymentCode: row.payment_code ?? null,
    penandatanganPernyataan: row.penandatangan_pernyataan ?? null,
    persetujuan: Boolean(row.persetujuan),
    namaAnak: row.nama_anak,
    namaOrangTua: row.nama_orang_tua ?? null,
    namaPanggilan: row.nama_panggilan ?? null,
    nikAnak: row.nik_anak ?? null,
    jenisKelamin: row.jenis_kelamin ?? null,
    agamaAnak: row.agama_anak ?? null,
    tempatLahir: row.tempat_lahir ?? null,
    tanggalLahir: row.tanggal_lahir ?? null,
    alamatJalan: row.alamat_jalan,
    alamatRt: row.alamat_rt ?? null,
    alamatRw: row.alamat_rw ?? null,
    desaKelurahan: row.desa_kelurahan ?? null,
    kecamatan: row.kecamatan ?? null,
    kabupaten: row.kabupaten ?? null,
    kodePos: row.kode_pos ?? null,
    noWhatsapp: row.no_whatsapp,
    jumlahSaudara: row.jumlah_saudara !== null && row.jumlah_saudara !== undefined ? Number(row.jumlah_saudara) : null,
    statusAnak: row.status_anak ?? null,
    asalSekolah: row.asal_sekolah ?? null,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at)
  };
}

function mapParent(row) {
  return {
    id: Number(row.id),
    parentRole: row.parent_role,
    relationStatus: row.relation_status,
    fullName: row.full_name,
    birthPlace: row.birth_place ?? null,
    birthDate: row.birth_date ?? null,
    nik: row.nik ?? null,
    education: row.education ?? null,
    occupation: row.occupation,
    phone: row.phone
  };
}

function mapFamilyHealth(row) {
  const mapped = {};
  for (const field of FAMILY_HEALTH_FIELDS) {
    const raw = row ? row[field.column] : undefined;
    if (field.type === 'array') {
      mapped[field.key] = Array.isArray(raw) ? raw : [];
    } else if (field.type === 'int') {
      mapped[field.key] = raw !== null && raw !== undefined ? Number(raw) : null;
    } else {
      mapped[field.key] = raw ?? null;
    }
  }
  return mapped;
}

function mapDiseaseHistory(row) {
  return {
    id: Number(row.id),
    jenisPenyakit: row.jenis_penyakit,
    waktuMenderita: row.waktu_menderita ?? null,
    lamaMenderita: row.lama_menderita ?? null,
    sortOrder: Number(row.sort_order)
  };
}

function mapDocumentMeta(row) {
  return {
    id: row.id,
    docType: row.doc_type,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    sha256Checksum: row.sha256_checksum,
    createdAt: toIsoString(row.created_at)
  };
}

function mapPaymentSubmissionPublic(row, { includeApprovalToken = false } = {}) {
  const isApproved = row.status === 'disetujui';
  const isCompleted = Boolean(row.registration_id);
  const mapped = {
    id: row.id,
    paymentCode: row.payment_code,
    academicYear: row.academic_year,
    namaAnak: row.nama_anak,
    namaOrangTua: row.nama_orang_tua,
    noWhatsapp: row.no_whatsapp,
    rencanaBayar: row.rencana_bayar,
    saluranBayar: row.saluran_bayar,
    status: row.status,
    adminNotes: row.admin_notes ?? null,
    reviewedAt: toIsoString(row.reviewed_at),
    registrationId: row.registration_id ?? null,
    regCode: row.reg_code ?? null,
    isRegistrationCompleted: isCompleted,
    proofDocument: {
      id: row.proof_document_id,
      originalName: row.proof_original_name ?? null,
      mimeType: row.proof_mime_type ?? null,
      sizeBytes: row.proof_size_bytes !== null && row.proof_size_bytes !== undefined ? Number(row.proof_size_bytes) : null
    },
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at)
  };

  if (includeApprovalToken && isApproved && !isCompleted) {
    mapped.approvalToken = buildPaymentApprovalToken({
      id: row.id,
      paymentCode: row.payment_code,
      proofDocumentId: row.proof_document_id
    });
  }

  return mapped;
}

function mapPaymentSubmissionAdmin(row) {
  return {
    ...mapPaymentSubmissionPublic(row, { includeApprovalToken: false }),
    reviewedBy: row.reviewed_by ?? null,
    reviewedByName: row.reviewed_by_name ?? null
  };
}

function buildListFilters({ search, status, kelompok, program }) {
  const whereClauses = [];
  const params = [];

  if (status) {
    params.push(status);
    whereClauses.push(`r.status = $${params.length}`);
  }

  if (kelompok) {
    params.push(kelompok);
    whereClauses.push(`r.kelompok_belajar = $${params.length}`);
  }

  if (program) {
    params.push(`%${escapeLikePattern(program)}%`);
    whereClauses.push(`r.program_kelas ILIKE $${params.length} ESCAPE '!'`);
  }

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    const placeholder = `$${params.length}`;
    whereClauses.push(
      `(r.reg_code ILIKE ${placeholder} ESCAPE '!' OR r.nama_anak ILIKE ${placeholder} ESCAPE '!' OR COALESCE(r.nama_orang_tua, '') ILIKE ${placeholder} ESCAPE '!' OR COALESCE(r.nik_anak, '') ILIKE ${placeholder} ESCAPE '!' OR r.no_whatsapp ILIKE ${placeholder} ESCAPE '!' OR r.alamat_jalan ILIKE ${placeholder} ESCAPE '!' OR COALESCE(ayah.full_name, '') ILIKE ${placeholder} ESCAPE '!' OR COALESCE(ibu.full_name, '') ILIKE ${placeholder} ESCAPE '!')`
    );
  }

  return {
    whereSql: whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '',
    params
  };
}

async function createUploadedDocument({
  docType,
  originalName,
  mimeType,
  sizeBytes,
  sha256Checksum,
  uploadTokenHash,
  fileData
}) {
  await ensurePaymentGateSchema();

  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ppdb_orphan_upload_quota'))");

    await client.query(
      `DELETE FROM ppdb_documents
       WHERE registration_id IS NULL
         AND created_at < NOW() - INTERVAL '2 hours'
         AND NOT EXISTS (
           SELECT 1
           FROM ppdb_payment_submissions ps
           WHERE ps.proof_document_id = ppdb_documents.id
         )`
    );

    const quotaSql = `
      SELECT COUNT(*)::int AS cnt, COALESCE(SUM(size_bytes), 0)::bigint AS bytes
      FROM ppdb_documents
      WHERE registration_id IS NULL
        AND NOT EXISTS (
          SELECT 1
          FROM ppdb_payment_submissions ps
          WHERE ps.proof_document_id = ppdb_documents.id
        )
    `;
    let quotaRes = await client.query(quotaSql);
    let cnt = Number(quotaRes.rows[0].cnt || 0);
    let bytes = Number(quotaRes.rows[0].bytes || 0);

    if (cnt >= MAX_UNCLAIMED_UPLOAD_COUNT || bytes + sizeBytes > MAX_UNCLAIMED_UPLOAD_BYTES) {
      await client.query(
        `DELETE FROM ppdb_documents
         WHERE registration_id IS NULL
           AND created_at < NOW() - INTERVAL '15 minutes'
           AND NOT EXISTS (
             SELECT 1
             FROM ppdb_payment_submissions ps
             WHERE ps.proof_document_id = ppdb_documents.id
           )`
      );
      quotaRes = await client.query(quotaSql);
      cnt = Number(quotaRes.rows[0].cnt || 0);
      bytes = Number(quotaRes.rows[0].bytes || 0);

      if (cnt >= MAX_UNCLAIMED_UPLOAD_COUNT || bytes + sizeBytes > MAX_UNCLAIMED_UPLOAD_BYTES) {
        throw new AppError(
          503,
          'Antrean unggah berkas sedang penuh. Silakan coba beberapa saat lagi.'
        );
      }
    }

    const result = await client.query(
      `INSERT INTO ppdb_documents (
        doc_type,
        original_name,
        mime_type,
        size_bytes,
        sha256_checksum,
        upload_token_hash,
        file_data
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, doc_type, original_name, mime_type, size_bytes, created_at`,
      [docType, originalName, mimeType, sizeBytes, sha256Checksum, uploadTokenHash, fileData]
    );

    const row = result.rows[0];
    return {
      id: row.id,
      docType: row.doc_type,
      originalName: row.original_name,
      mimeType: row.mime_type,
      sizeBytes: Number(row.size_bytes)
    };
  });
}

async function insertParentRow(client, registrationId, parentRole, parentData) {
  await client.query(
    `INSERT INTO ppdb_parents (
      registration_id,
      parent_role,
      relation_status,
      full_name,
      birth_place,
      birth_date,
      nik,
      education,
      occupation,
      phone
    )
    VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $10)`,
    [
      registrationId,
      parentRole,
      parentData.relationStatus,
      parentData.fullName,
      parentData.birthPlace ?? null,
      parentData.birthDate ?? null,
      parentData.nik ?? null,
      parentData.education ?? null,
      parentData.occupation,
      parentData.phone
    ]
  );
}

async function insertFamilyHealthRow(client, registrationId, familyHealth) {
  const columns = ['registration_id', ...FAMILY_HEALTH_FIELDS.map((f) => f.column)];
  const placeholders = ['$1'];
  const values = [registrationId];

  for (const field of FAMILY_HEALTH_FIELDS) {
    const rawValue = familyHealth ? familyHealth[field.key] : undefined;
    const normalized =
      field.type === 'array'
        ? (Array.isArray(rawValue) ? rawValue : [])
        : (rawValue ?? null);
    values.push(normalized);
    placeholders.push(`$${values.length}${field.cast || ''}`);
  }

  await client.query(
    `INSERT INTO ppdb_family_health (${columns.join(', ')})
     VALUES (${placeholders.join(', ')})`,
    values
  );
}

async function createSimpleRegistration(payload) {
  return withTransaction(async (client) => {
    const claim = payload.buktiBayar ? { slot: 'bukti_bayar', ...payload.buktiBayar } : null;

    if (claim) {
      const docRes = await client.query(
        `SELECT id, registration_id, doc_type, upload_token_hash
         FROM ppdb_documents
         WHERE id = $1
         FOR UPDATE`,
        [claim.id]
      );
      const docRow = docRes.rows[0] || null;
      if (!docRow) {
        throw new AppError(
          400,
          'Bukti pembayaran yang dilampirkan tidak ditemukan atau sudah kedaluwarsa. Silakan unggah ulang.'
        );
      }
      if (docRow.registration_id !== null) {
        throw new AppError(409, 'Bukti pembayaran tersebut sudah digunakan pada pendaftaran lain.');
      }
      if (docRow.doc_type !== 'bukti_bayar') {
        throw new AppError(400, 'Jenis berkas tidak sesuai untuk bukti pembayaran.');
      }
      if (!verifyUploadToken(claim.uploadToken, docRow.upload_token_hash)) {
        throw new AppError(403, 'Token verifikasi berkas tidak valid.');
      }
      const claimedBySubRes = await client.query(
        'SELECT id FROM ppdb_payment_submissions WHERE proof_document_id = $1 LIMIT 1',
        [claim.id]
      );
      if (claimedBySubRes.rows.length > 0) {
        throw new AppError(409, 'Bukti pembayaran tersebut sudah digunakan pada pengajuan verifikasi lain.');
      }
    }

    const seqRes = await client.query(
      "SELECT 'ABA-2026-' || LPAD(nextval('ppdb_reg_seq')::text, 4, '0') AS reg_code"
    );
    const regCode = seqRes.rows[0].reg_code;

    const regRes = await client.query(
      `INSERT INTO ppdb_registrations (
        reg_code,
        registration_mode,
        academic_year,
        status,
        persetujuan,
        nama_anak,
        nama_orang_tua,
        no_whatsapp,
        alamat_jalan
      )
      VALUES ($1, 'ringkas', $2, 'baru', true, $3, $4, $5, $6)
      RETURNING id, reg_code, registration_mode, academic_year, status, nama_anak, nama_orang_tua, no_whatsapp, alamat_jalan, created_at`,
      [
        regCode,
        payload.academicYear,
        payload.namaAnak,
        payload.namaOrangTua,
        payload.noTelepon,
        payload.alamat
      ]
    );

    const createdReg = regRes.rows[0];
    if (claim) {
      await client.query(
        'UPDATE ppdb_documents SET registration_id = $1 WHERE id = $2',
        [createdReg.id, claim.id]
      );
    }

    return {
      id: createdReg.id,
      regCode: createdReg.reg_code,
      registrationMode: createdReg.registration_mode,
      academicYear: createdReg.academic_year,
      status: createdReg.status,
      namaAnak: createdReg.nama_anak,
      namaOrangTua: createdReg.nama_orang_tua,
      noTelepon: createdReg.no_whatsapp,
      alamat: createdReg.alamat_jalan,
      hasPaymentProof: Boolean(claim),
      submittedAt: toIsoString(createdReg.created_at)
    };
  });
}

async function attachPaymentProofToRegistration({ regCode, noTelepon, buktiBayar }) {
  return withTransaction(async (client) => {
    const regRes = await client.query(
      `SELECT id, reg_code, nama_anak, nama_orang_tua, no_whatsapp, status
       FROM ppdb_registrations
       WHERE UPPER(reg_code) = UPPER($1)
       FOR UPDATE`,
      [regCode]
    );

    if (regRes.rows.length === 0) {
      throw new AppError(
        404,
        'Data pendaftaran tidak ditemukan. Pastikan kode pendaftaran dan nomor telepon sudah benar.'
      );
    }

    const reg = regRes.rows[0];
    if (!phonesMatchTimingSafe(noTelepon, reg.no_whatsapp)) {
      throw new AppError(
        404,
        'Data pendaftaran tidak ditemukan. Pastikan kode pendaftaran dan nomor telepon sudah benar.'
      );
    }

    const docRes = await client.query(
      `SELECT id, registration_id, doc_type, original_name, mime_type, size_bytes, upload_token_hash, created_at
       FROM ppdb_documents
       WHERE id = $1
       FOR UPDATE`,
      [buktiBayar.id]
    );
    const docRow = docRes.rows[0] || null;
    if (!docRow) {
      throw new AppError(
        400,
        'Bukti pembayaran tidak ditemukan atau sudah kedaluwarsa. Silakan unggah ulang.'
      );
    }
    if (docRow.registration_id !== null) {
      throw new AppError(409, 'Bukti pembayaran tersebut sudah digunakan pada pendaftaran lain.');
    }
    if (docRow.doc_type !== 'bukti_bayar') {
      throw new AppError(400, 'Jenis berkas tidak sesuai untuk bukti pembayaran.');
    }
    if (!verifyUploadToken(buktiBayar.uploadToken, docRow.upload_token_hash)) {
      throw new AppError(403, 'Token verifikasi berkas tidak valid.');
    }
    const claimedBySubRes = await client.query(
      'SELECT id FROM ppdb_payment_submissions WHERE proof_document_id = $1 LIMIT 1',
      [buktiBayar.id]
    );
    if (claimedBySubRes.rows.length > 0) {
      throw new AppError(409, 'Bukti pembayaran tersebut sudah digunakan pada pengajuan verifikasi lain.');
    }

    await client.query(
      'UPDATE ppdb_documents SET registration_id = $1 WHERE id = $2',
      [reg.id, docRow.id]
    );

    await client.query(
      'UPDATE ppdb_registrations SET updated_at = NOW() WHERE id = $1',
      [reg.id]
    );

    return {
      registrationId: reg.id,
      regCode: reg.reg_code,
      namaAnak: reg.nama_anak,
      document: {
        id: docRow.id,
        docType: docRow.doc_type,
        originalName: docRow.original_name,
        mimeType: docRow.mime_type,
        sizeBytes: Number(docRow.size_bytes)
      }
    };
  });
}

async function createPaymentSubmission({
  academicYear,
  namaAnak,
  namaOrangTua,
  noWhatsapp,
  rencanaBayar,
  saluranBayar,
  buktiBayar,
  accessTokenHash
}) {
  await ensurePaymentGateSchema();

  return withTransaction(async (client) => {
    const docRes = await client.query(
      `SELECT id, registration_id, doc_type, original_name, mime_type, size_bytes, upload_token_hash
       FROM ppdb_documents
       WHERE id = $1
       FOR UPDATE`,
      [buktiBayar.id]
    );
    const docRow = docRes.rows[0] || null;
    if (!docRow) {
      throw new AppError(
        400,
        'Bukti pembayaran tidak ditemukan atau sudah kedaluwarsa. Silakan unggah ulang.'
      );
    }
    if (docRow.registration_id !== null) {
      throw new AppError(409, 'Bukti pembayaran tersebut sudah digunakan pada pendaftaran lain.');
    }
    if (docRow.doc_type !== 'bukti_bayar') {
      throw new AppError(400, 'Jenis berkas tidak sesuai untuk bukti pembayaran.');
    }
    if (!verifyUploadToken(buktiBayar.uploadToken, docRow.upload_token_hash)) {
      throw new AppError(403, 'Token verifikasi berkas tidak valid.');
    }

    const existingSubRes = await client.query(
      'SELECT id FROM ppdb_payment_submissions WHERE proof_document_id = $1 LIMIT 1',
      [docRow.id]
    );
    if (existingSubRes.rows.length > 0) {
      throw new AppError(409, 'Bukti pembayaran tersebut sudah dikirim sebelumnya.');
    }

    const seqRes = await client.query(
      "SELECT 'PAY-2026-' || LPAD(nextval('ppdb_pay_seq')::text, 4, '0') AS payment_code"
    );
    const paymentCode = seqRes.rows[0].payment_code;

    const insertRes = await client.query(
      `INSERT INTO ppdb_payment_submissions (
        payment_code,
        academic_year,
        nama_anak,
        nama_orang_tua,
        no_whatsapp,
        rencana_bayar,
        saluran_bayar,
        status,
        access_token_hash,
        proof_document_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'menunggu', $8, $9)
      RETURNING *`,
      [
        paymentCode,
        academicYear,
        namaAnak,
        namaOrangTua,
        noWhatsapp,
        rencanaBayar,
        saluranBayar,
        accessTokenHash,
        docRow.id
      ]
    );

    const created = insertRes.rows[0];
    return mapPaymentSubmissionPublic(
      {
        ...created,
        reg_code: null,
        proof_original_name: docRow.original_name,
        proof_mime_type: docRow.mime_type,
        proof_size_bytes: docRow.size_bytes
      },
      { includeApprovalToken: false }
    );
  });
}

async function findPaymentSubmissionStatus({ paymentCode, noWhatsapp, namaAnak, accessToken }) {
  await ensurePaymentGateSchema();

  const notFoundMessage =
    'Data verifikasi pembayaran tidak ditemukan. Pastikan data yang dimasukkan sesuai dengan saat mengirim bukti pembayaran.';

  if (paymentCode) {
    const res = await query(
      `SELECT
         ps.*,
         d.original_name AS proof_original_name,
         d.mime_type AS proof_mime_type,
         d.size_bytes AS proof_size_bytes,
         r.reg_code AS reg_code
       FROM ppdb_payment_submissions ps
       JOIN ppdb_documents d ON d.id = ps.proof_document_id
       LEFT JOIN ppdb_registrations r ON r.id = ps.registration_id
       WHERE UPPER(ps.payment_code) = UPPER($1)
       LIMIT 1`,
      [paymentCode]
    );

    if (res.rows.length === 0) {
      throw new AppError(404, notFoundMessage);
    }

    const row = res.rows[0];
    const tokenOk = accessToken ? verifyUploadToken(accessToken, row.access_token_hash) : false;
    const phoneOk = noWhatsapp ? phonesMatchTimingSafe(noWhatsapp, row.no_whatsapp) : false;

    if (!tokenOk && !phoneOk) {
      throw new AppError(404, notFoundMessage);
    }

    return mapPaymentSubmissionPublic(row, { includeApprovalToken: true });
  }

  const normalizedPhone = normalizePhoneForMatch(noWhatsapp);
  const normalizedInputName = normalizeNameForMatch(namaAnak);
  if (!normalizedPhone || normalizedInputName.length < 2) {
    throw new AppError(404, notFoundMessage);
  }

  const candidatesRes = await query(
    `SELECT
       ps.*,
       d.original_name AS proof_original_name,
       d.mime_type AS proof_mime_type,
       d.size_bytes AS proof_size_bytes,
       r.reg_code AS reg_code
     FROM ppdb_payment_submissions ps
     JOIN ppdb_documents d ON d.id = ps.proof_document_id
     LEFT JOIN ppdb_registrations r ON r.id = ps.registration_id
     WHERE (
       CASE
         WHEN REGEXP_REPLACE(ps.no_whatsapp, '[^0-9]', '', 'g') LIKE '0%'
           THEN '62' || SUBSTRING(REGEXP_REPLACE(ps.no_whatsapp, '[^0-9]', '', 'g') FROM 2)
         ELSE REGEXP_REPLACE(ps.no_whatsapp, '[^0-9]', '', 'g')
       END
     ) = $1
     ORDER BY ps.created_at DESC, ps.id DESC
     LIMIT 20`,
    [normalizedPhone]
  );

  if (candidatesRes.rows.length === 0) {
    throw new AppError(404, notFoundMessage);
  }

  let matchedRow = candidatesRes.rows.find(
    (r) =>
      phonesMatchTimingSafe(noWhatsapp, r.no_whatsapp) &&
      normalizeNameForMatch(r.nama_anak) === normalizedInputName
  );

  if (!matchedRow && normalizedInputName.length >= 3) {
    matchedRow = candidatesRes.rows.find(
      (r) =>
        phonesMatchTimingSafe(noWhatsapp, r.no_whatsapp) &&
        normalizeNameForMatch(r.nama_anak).includes(normalizedInputName)
    );
  }

  if (!matchedRow) {
    throw new AppError(404, notFoundMessage);
  }

  return mapPaymentSubmissionPublic(matchedRow, { includeApprovalToken: true });
}

async function findAdminPaymentSubmissions({ page, limit, search, status }) {
  await ensurePaymentGateSchema();

  const whereClauses = [];
  const params = [];

  if (status) {
    params.push(status);
    whereClauses.push(`ps.status = $${params.length}`);
  }

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    const placeholder = `$${params.length}`;
    whereClauses.push(
      `(ps.payment_code ILIKE ${placeholder} ESCAPE '!' OR ps.nama_anak ILIKE ${placeholder} ESCAPE '!' OR ps.nama_orang_tua ILIKE ${placeholder} ESCAPE '!' OR ps.no_whatsapp ILIKE ${placeholder} ESCAPE '!' OR ps.saluran_bayar ILIKE ${placeholder} ESCAPE '!' OR COALESCE(r.reg_code, '') ILIKE ${placeholder} ESCAPE '!')`
    );
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const rowParams = [...params, limit, offset];

  const joinSql = `
    FROM ppdb_payment_submissions ps
    JOIN ppdb_documents d ON d.id = ps.proof_document_id
    LEFT JOIN admins ra ON ra.id = ps.reviewed_by
    LEFT JOIN ppdb_registrations r ON r.id = ps.registration_id
  `;

  const [countRes, summaryRes, rowsRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total ${joinSql} ${whereSql}`, params),
    query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'menunggu')::int AS menunggu,
         COUNT(*) FILTER (WHERE status = 'disetujui')::int AS disetujui,
         COUNT(*) FILTER (WHERE status = 'ditolak')::int AS ditolak
       FROM ppdb_payment_submissions`
    ),
    query(
      `SELECT
         ps.*,
         d.original_name AS proof_original_name,
         d.mime_type AS proof_mime_type,
         d.size_bytes AS proof_size_bytes,
         ra.full_name AS reviewed_by_name,
         r.reg_code AS reg_code
       ${joinSql}
       ${whereSql}
       ORDER BY
         CASE ps.status WHEN 'menunggu' THEN 0 WHEN 'disetujui' THEN 1 ELSE 2 END ASC,
         ps.created_at DESC,
         ps.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      rowParams
    )
  ]);

  const summaryRow = summaryRes.rows[0];
  return {
    items: rowsRes.rows.map(mapPaymentSubmissionAdmin),
    total: Number(countRes.rows[0].total),
    summary: {
      total: Number(summaryRow.total),
      menunggu: Number(summaryRow.menunggu),
      disetujui: Number(summaryRow.disetujui),
      ditolak: Number(summaryRow.ditolak)
    }
  };
}

async function reviewPaymentSubmissionStatus(id, { status, adminNotes, adminId }) {
  await ensurePaymentGateSchema();

  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT id, registration_id
       FROM ppdb_payment_submissions
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (existingRes.rows.length === 0) {
      return null;
    }

    const existing = existingRes.rows[0];
    if (existing.registration_id !== null && status !== 'disetujui') {
      throw new AppError(
        409,
        'Pembayaran ini sudah digunakan untuk menyelesaikan formulir pendaftaran sehingga status tidak dapat diubah menjadi menunggu atau ditolak.'
      );
    }

    const setClauses = [
      'status = $2',
      'reviewed_by = $3',
      'reviewed_at = NOW()',
      'updated_at = NOW()'
    ];
    const params = [id, status, adminId];

    if (adminNotes !== undefined) {
      params.push(adminNotes);
      setClauses.push(`admin_notes = $${params.length}`);
    }

    await client.query(
      `UPDATE ppdb_payment_submissions
       SET ${setClauses.join(', ')}
       WHERE id = $1`,
      params
    );

    const updatedRes = await client.query(
      `SELECT
         ps.*,
         d.original_name AS proof_original_name,
         d.mime_type AS proof_mime_type,
         d.size_bytes AS proof_size_bytes,
         ra.full_name AS reviewed_by_name,
         r.reg_code AS reg_code
       FROM ppdb_payment_submissions ps
       JOIN ppdb_documents d ON d.id = ps.proof_document_id
       LEFT JOIN admins ra ON ra.id = ps.reviewed_by
       LEFT JOIN ppdb_registrations r ON r.id = ps.registration_id
       WHERE ps.id = $1
       LIMIT 1`,
      [id]
    );

    return mapPaymentSubmissionAdmin(updatedRes.rows[0]);
  });
}

async function deletePaymentSubmissionById(id) {
  await ensurePaymentGateSchema();

  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT id, payment_code, proof_document_id, registration_id
       FROM ppdb_payment_submissions
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (existingRes.rows.length === 0) {
      return null;
    }

    const existing = existingRes.rows[0];
    if (existing.registration_id !== null) {
      throw new AppError(
        409,
        'Data verifikasi pembayaran yang sudah terhubung dengan pendaftaran siswa tidak dapat dihapus.'
      );
    }

    await client.query('DELETE FROM ppdb_payment_submissions WHERE id = $1', [id]);
    await client.query(
      'DELETE FROM ppdb_documents WHERE id = $1 AND registration_id IS NULL',
      [existing.proof_document_id]
    );

    return {
      id: existing.id,
      paymentCode: existing.payment_code
    };
  });
}

async function createRegistration(payload) {
  await ensurePaymentGateSchema();

  if (payload && payload.registrationMode === 'ringkas') {
    return createSimpleRegistration(payload);
  }
  return withTransaction(async (client) => {
    const payClaim = payload.paymentSubmission;
    const subRes = await client.query(
      `SELECT id, payment_code, status, proof_document_id, registration_id
       FROM ppdb_payment_submissions
       WHERE id = $1
       FOR UPDATE`,
      [payClaim.id]
    );
    const subRow = subRes.rows[0] || null;
    if (!subRow || subRow.payment_code.toUpperCase() !== payClaim.paymentCode.toUpperCase()) {
      throw new AppError(
        404,
        'Data verifikasi pembayaran tidak ditemukan. Silakan cek kembali status pembayaran Anda.'
      );
    }
    if (subRow.status === 'ditolak') {
      throw new AppError(
        403,
        'Bukti pembayaran Anda ditolak oleh admin. Silakan unggah ulang bukti pembayaran yang valid terlebih dahulu.'
      );
    }
    if (subRow.status !== 'disetujui') {
      throw new AppError(
        403,
        'Bukti pembayaran belum disetujui (ACC) oleh admin. Formulir Tahap 2 baru dapat dikirim setelah ACC admin.'
      );
    }
    if (subRow.registration_id !== null) {
      throw new AppError(
        409,
        'Kode pembayaran yang telah disetujui ini sudah digunakan untuk pendaftaran sebelumnya.'
      );
    }
    if (
      !verifyPaymentApprovalToken(payClaim.approvalToken, {
        id: subRow.id,
        paymentCode: subRow.payment_code,
        proofDocumentId: subRow.proof_document_id
      })
    ) {
      throw new AppError(
        403,
        'Token persetujuan pembayaran tidak valid. Silakan muat ulang status verifikasi pembayaran Anda.'
      );
    }

    const claims = [
      { slot: 'akta', ...payload.documents.akta },
      { slot: 'kk', ...payload.documents.kk }
    ];
    if (payload.documents.foto) {
      claims.push({ slot: 'foto', ...payload.documents.foto });
    }

    const claimIds = claims.map((c) => c.id);
    if (claimIds.includes(subRow.proof_document_id)) {
      throw new AppError(400, 'Berkas Akta atau KK tidak boleh sama dengan file bukti pembayaran.');
    }
    if (new Set(claimIds).size !== claimIds.length) {
      throw new AppError(400, 'Berkas yang dilampirkan tidak boleh sama antar kolom unggahan.');
    }

    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('ppdb_nik:' || $1 || ':' || $2))",
      [payload.anak.nikAnak, payload.academicYear]
    );

    const dupAcceptedRes = await client.query(
      `SELECT id
       FROM ppdb_registrations
       WHERE nik_anak = $1 AND academic_year = $2 AND status = 'diterima'
       LIMIT 1`,
      [payload.anak.nikAnak, payload.academicYear]
    );
    if (dupAcceptedRes.rows.length > 0) {
      throw new AppError(409, 'NIK anak tersebut sudah tercatat diterima pada tahun ajaran ini.');
    }

    const allDocIdsToLock = [...claimIds, subRow.proof_document_id].sort((a, b) => a.localeCompare(b));
    const lockedDocs = new Map();
    for (const docId of allDocIdsToLock) {
      const docRes = await client.query(
        `SELECT id, registration_id, doc_type, upload_token_hash
         FROM ppdb_documents
         WHERE id = $1
         FOR UPDATE`,
        [docId]
      );
      lockedDocs.set(docId, docRes.rows[0] || null);
    }

    const proofDocRow = lockedDocs.get(subRow.proof_document_id);
    if (!proofDocRow || proofDocRow.doc_type !== 'bukti_bayar') {
      throw new AppError(400, 'Berkas bukti pembayaran yang diverifikasi tidak ditemukan.');
    }
    if (proofDocRow.registration_id !== null) {
      throw new AppError(409, 'Berkas bukti pembayaran tersebut sudah terhubung dengan pendaftaran lain.');
    }

    for (const claim of claims) {
      const docRow = lockedDocs.get(claim.id);
      if (!docRow) {
        throw new AppError(
          400,
          'Berkas yang dilampirkan tidak ditemukan atau sudah kedaluwarsa. Silakan unggah ulang.'
        );
      }
      if (docRow.registration_id !== null) {
        throw new AppError(409, 'Berkas tersebut sudah digunakan pada pendaftaran lain.');
      }
      if (docRow.doc_type !== claim.slot) {
        throw new AppError(400, 'Jenis berkas tidak sesuai dengan kolom unggahan.');
      }
      if (!verifyUploadToken(claim.uploadToken, docRow.upload_token_hash)) {
        throw new AppError(403, 'Token verifikasi berkas tidak valid.');
      }
    }

    const seqRes = await client.query(
      "SELECT 'ABA-2026-' || LPAD(nextval('ppdb_reg_seq')::text, 4, '0') AS reg_code"
    );
    const regCode = seqRes.rows[0].reg_code;

    const { anak } = payload;
    const regRes = await client.query(
      `INSERT INTO ppdb_registrations (
        reg_code,
        academic_year,
        status,
        kelompok_belajar,
        program_kelas,
        ukuran_hijau,
        ukuran_batik,
        ukuran_olga,
        penghasilan_sebulan,
        email_ortu,
        rencana_bayar,
        saluran_bayar,
        penandatangan_pernyataan,
        persetujuan,
        nama_anak,
        nama_panggilan,
        nik_anak,
        jenis_kelamin,
        agama_anak,
        tempat_lahir,
        tanggal_lahir,
        alamat_jalan,
        alamat_rt,
        alamat_rw,
        desa_kelurahan,
        kecamatan,
        kabupaten,
        kode_pos,
        no_whatsapp,
        jumlah_saudara,
        status_anak,
        asal_sekolah,
        payment_submission_id
      )
      VALUES (
        $1, $2, 'baru', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18, $19, $20::date, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32
      )
      RETURNING id, reg_code, academic_year, status, created_at`,
      [
        regCode,
        payload.academicYear,
        payload.kelompokBelajar,
        payload.programKelas,
        payload.ukuranHijau,
        payload.ukuranBatik,
        payload.ukuranOlga,
        payload.penghasilanSebulan,
        payload.emailOrtu,
        payload.rencanaBayar,
        payload.saluranBayar,
        payload.penandatanganPernyataan,
        payload.persetujuan,
        anak.namaAnak,
        anak.namaPanggilan,
        anak.nikAnak,
        anak.jenisKelamin,
        anak.agamaAnak,
        anak.tempatLahir,
        anak.tanggalLahir,
        anak.alamatJalan,
        anak.alamatRt,
        anak.alamatRw,
        anak.desaKelurahan,
        anak.kecamatan,
        anak.kabupaten,
        anak.kodePos,
        anak.noWhatsapp,
        anak.jumlahSaudara,
        anak.statusAnak,
        anak.asalSekolah,
        subRow.id
      ]
    );

    const createdReg = regRes.rows[0];
    const registrationId = createdReg.id;

    await insertParentRow(client, registrationId, 'ayah', payload.ayah);
    await insertParentRow(client, registrationId, 'ibu', payload.ibu);
    if (payload.wali) {
      await insertParentRow(client, registrationId, 'wali', payload.wali);
    }

    await insertFamilyHealthRow(client, registrationId, payload.keluargaKesehatan);

    if (Array.isArray(payload.riwayatPenyakit) && payload.riwayatPenyakit.length > 0) {
      for (let i = 0; i < payload.riwayatPenyakit.length; i += 1) {
        const disease = payload.riwayatPenyakit[i];
        await client.query(
          `INSERT INTO ppdb_disease_histories (
            registration_id,
            jenis_penyakit,
            waktu_menderita,
            lama_menderita,
            sort_order
          )
          VALUES ($1, $2, $3, $4, $5)`,
          [
            registrationId,
            disease.jenisPenyakit,
            disease.waktuMenderita ?? null,
            disease.lamaMenderita ?? null,
            i
          ]
        );
      }
    }

    await client.query(
      'UPDATE ppdb_documents SET registration_id = $1 WHERE id = ANY($2::uuid[])',
      [registrationId, allDocIdsToLock]
    );

    await client.query(
      'UPDATE ppdb_payment_submissions SET registration_id = $1, updated_at = NOW() WHERE id = $2',
      [registrationId, subRow.id]
    );

    return {
      id: createdReg.id,
      regCode: createdReg.reg_code,
      paymentCode: subRow.payment_code,
      academicYear: createdReg.academic_year,
      status: createdReg.status,
      hasPaymentProof: true,
      submittedAt: toIsoString(createdReg.created_at)
    };
  });
}

async function findAdminRegistrations({
  page,
  limit,
  search,
  status,
  kelompok,
  program,
  sortBy,
  sortOrder
}) {
  const { whereSql, params } = buildListFilters({ search, status, kelompok, program });
  const offset = (page - 1) * limit;
  const rowParams = [...params, limit, offset];

  const sortColumn = SORT_COLUMN_MAP[sortBy] || 'r.created_at';
  const sortDirection = sortOrder === 'asc' ? 'ASC' : 'DESC';

  const joinSql = `
    FROM ppdb_registrations r
    LEFT JOIN ppdb_parents ayah ON ayah.registration_id = r.id AND ayah.parent_role = 'ayah'
    LEFT JOIN ppdb_parents ibu ON ibu.registration_id = r.id AND ibu.parent_role = 'ibu'
  `;

  const [countRes, summaryRes, rowsRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total ${joinSql} ${whereSql}`, params),
    query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'baru')::int AS baru,
         COUNT(*) FILTER (WHERE status = 'verifikasi')::int AS verifikasi,
         COUNT(*) FILTER (WHERE status = 'diterima')::int AS diterima,
         COUNT(*) FILTER (WHERE status = 'ditolak')::int AS ditolak
       FROM ppdb_registrations`
    ),
    query(
      `SELECT
         r.id,
         r.reg_code,
         r.registration_mode,
         r.academic_year,
         r.status,
         r.kelompok_belajar,
         r.program_kelas,
         r.nama_anak,
         r.nama_orang_tua,
         r.nik_anak,
         r.jenis_kelamin,
         TO_CHAR(r.tanggal_lahir, 'YYYY-MM-DD') AS tanggal_lahir,
         r.alamat_jalan,
         r.no_whatsapp,
         ayah.full_name AS ayah_name,
         ibu.full_name AS ibu_name,
         (SELECT COUNT(*)::int FROM ppdb_documents d WHERE d.registration_id = r.id) AS document_count,
         EXISTS (
           SELECT 1
           FROM ppdb_documents d
           WHERE d.registration_id = r.id
             AND d.doc_type = 'bukti_bayar'
         ) AS has_payment_proof,
         EXISTS (
           SELECT 1
           FROM ppdb_registrations dup
           WHERE r.nik_anak IS NOT NULL
             AND dup.nik_anak = r.nik_anak
             AND dup.academic_year = r.academic_year
             AND dup.id <> r.id
         ) AS has_duplicate_nik,
         r.admin_notes,
         r.verified_by,
         r.verified_at,
         r.created_at,
         r.updated_at
       ${joinSql}
       ${whereSql}
       ORDER BY ${sortColumn} ${sortDirection}, r.created_at DESC, r.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      rowParams
    )
  ]);

  const summaryRow = summaryRes.rows[0];
  return {
    items: rowsRes.rows.map(mapRegistrationListItem),
    total: Number(countRes.rows[0].total),
    summary: {
      total: Number(summaryRow.total),
      baru: Number(summaryRow.baru),
      verifikasi: Number(summaryRow.verifikasi),
      diterima: Number(summaryRow.diterima),
      ditolak: Number(summaryRow.ditolak)
    }
  };
}

async function findRegistrationDetailById(id) {
  await ensurePaymentGateSchema();

  const regRes = await query(
    `SELECT
       r.id,
       r.reg_code,
       r.registration_mode,
       r.academic_year,
       r.status,
       r.admin_notes,
       r.verified_by,
       va.full_name AS verified_by_name,
       r.verified_at,
       EXISTS (
         SELECT 1
         FROM ppdb_registrations dup
         WHERE r.nik_anak IS NOT NULL
           AND dup.nik_anak = r.nik_anak
           AND dup.academic_year = r.academic_year
           AND dup.id <> r.id
       ) AS has_duplicate_nik,
       r.kelompok_belajar,
       r.program_kelas,
       r.ukuran_hijau,
       r.ukuran_batik,
       r.ukuran_olga,
       r.penghasilan_sebulan,
       r.email_ortu,
       r.rencana_bayar,
       r.saluran_bayar,
       r.payment_submission_id,
       ps.payment_code AS payment_code,
       r.penandatangan_pernyataan,
       r.persetujuan,
       r.nama_anak,
       r.nama_orang_tua,
       r.nama_panggilan,
       r.nik_anak,
       r.jenis_kelamin,
       r.agama_anak,
       r.tempat_lahir,
       TO_CHAR(r.tanggal_lahir, 'YYYY-MM-DD') AS tanggal_lahir,
       r.alamat_jalan,
       r.alamat_rt,
       r.alamat_rw,
       r.desa_kelurahan,
       r.kecamatan,
       r.kabupaten,
       r.kode_pos,
       r.no_whatsapp,
       r.jumlah_saudara,
       r.status_anak,
       r.asal_sekolah,
       r.created_at,
       r.updated_at
     FROM ppdb_registrations r
     LEFT JOIN admins va ON va.id = r.verified_by
     LEFT JOIN ppdb_payment_submissions ps ON ps.id = r.payment_submission_id
     WHERE r.id = $1
     LIMIT 1`,
    [id]
  );

  if (regRes.rows.length === 0) {
    return null;
  }

  const [parentsRes, healthRes, diseasesRes, docsRes] = await Promise.all([
    query(
      `SELECT
         id,
         parent_role,
         relation_status,
         full_name,
         birth_place,
         TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
         nik,
         education,
         occupation,
         phone
       FROM ppdb_parents
       WHERE registration_id = $1
       ORDER BY id ASC`,
      [id]
    ),
    query('SELECT * FROM ppdb_family_health WHERE registration_id = $1 LIMIT 1', [id]),
    query(
      `SELECT id, jenis_penyakit, waktu_menderita, lama_menderita, sort_order
       FROM ppdb_disease_histories
       WHERE registration_id = $1
       ORDER BY sort_order ASC, id ASC`,
      [id]
    ),
    query(
      `SELECT id, doc_type, original_name, mime_type, size_bytes, sha256_checksum, created_at
       FROM ppdb_documents
       WHERE registration_id = $1
       ORDER BY created_at ASC`,
      [id]
    )
  ]);

  const parents = {
    ayah: null,
    ibu: null,
    wali: null
  };
  for (const row of parentsRes.rows) {
    parents[row.parent_role] = mapParent(row);
  }

  return {
    registration: mapRegistrationDetail(regRes.rows[0]),
    parents,
    familyHealth: mapFamilyHealth(healthRes.rows[0] || null),
    diseaseHistories: diseasesRes.rows.map(mapDiseaseHistory),
    documents: docsRes.rows.map(mapDocumentMeta)
  };
}

async function updateRegistrationStatus(id, { status, adminNotes, adminId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT id, nik_anak, academic_year
       FROM ppdb_registrations
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (existingRes.rows.length === 0) {
      return null;
    }

    const existing = existingRes.rows[0];
    if (status === 'diterima' && existing.nik_anak) {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('ppdb_nik:' || $1 || ':' || $2))",
        [existing.nik_anak, existing.academic_year]
      );
      const dupRes = await client.query(
        `SELECT id
         FROM ppdb_registrations
         WHERE nik_anak = $1
           AND academic_year = $2
           AND status = 'diterima'
           AND id <> $3
         LIMIT 1`,
        [existing.nik_anak, existing.academic_year, id]
      );
      if (dupRes.rows.length > 0) {
        throw new AppError(409, 'NIK anak tersebut sudah tercatat diterima pada tahun ajaran ini.');
      }
    }

    const setClauses = [
      'status = $2',
      'verified_by = $3',
      'verified_at = NOW()',
      'updated_at = NOW()'
    ];
    const params = [id, status, adminId];

    if (adminNotes !== undefined) {
      params.push(adminNotes);
      setClauses.push(`admin_notes = $${params.length}`);
    }

    const updateRes = await client.query(
      `UPDATE ppdb_registrations
       SET ${setClauses.join(', ')}
       WHERE id = $1
       RETURNING
         id,
         reg_code,
         academic_year,
         status,
         admin_notes,
         verified_by,
         verified_at,
         kelompok_belajar,
         program_kelas,
         nama_anak,
         nik_anak,
         TO_CHAR(tanggal_lahir, 'YYYY-MM-DD') AS tanggal_lahir,
         created_at,
         updated_at`,
      params
    );

    const row = updateRes.rows[0];
    return {
      id: row.id,
      regCode: row.reg_code,
      academicYear: row.academic_year,
      status: row.status,
      adminNotes: row.admin_notes ?? null,
      verifiedBy: row.verified_by ?? null,
      verifiedAt: toIsoString(row.verified_at),
      kelompokBelajar: row.kelompok_belajar,
      programKelas: row.program_kelas,
      namaAnak: row.nama_anak,
      nikAnak: row.nik_anak,
      tanggalLahir: row.tanggal_lahir,
      createdAt: toIsoString(row.created_at),
      updatedAt: toIsoString(row.updated_at)
    };
  });
}

async function deleteRegistrationById(id) {
  await ensurePaymentGateSchema();

  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT id, payment_submission_id
       FROM ppdb_registrations
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (existingRes.rows.length === 0) {
      return null;
    }

    const paymentSubmissionId = existingRes.rows[0].payment_submission_id;
    if (paymentSubmissionId) {
      await client.query(
        'UPDATE ppdb_registrations SET payment_submission_id = NULL WHERE id = $1',
        [id]
      );
      await client.query(
        'DELETE FROM ppdb_payment_submissions WHERE id = $1',
        [paymentSubmissionId]
      );
    }

    const result = await client.query(
      `DELETE FROM ppdb_registrations
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    return { id: result.rows[0].id };
  });
}

async function findRegistrationsForExport({ search, status, kelompok, program }) {
  const { whereSql, params } = buildListFilters({ search, status, kelompok, program });

  const result = await query(
    `SELECT
       r.id,
       r.reg_code,
       r.registration_mode,
       r.academic_year,
       r.status,
       r.kelompok_belajar,
       r.program_kelas,
       r.nama_anak,
       r.nama_orang_tua,
       r.nama_panggilan,
       r.nik_anak,
       r.jenis_kelamin,
       r.agama_anak,
       r.tempat_lahir,
       TO_CHAR(r.tanggal_lahir, 'YYYY-MM-DD') AS tanggal_lahir,
       r.alamat_jalan,
       r.alamat_rt,
       r.alamat_rw,
       r.desa_kelurahan,
       r.kecamatan,
       r.kabupaten,
       r.kode_pos,
       r.no_whatsapp,
       r.jumlah_saudara,
       r.status_anak,
       r.asal_sekolah,
       r.ukuran_hijau,
       r.ukuran_batik,
       r.ukuran_olga,
       r.penghasilan_sebulan,
       r.email_ortu,
       r.rencana_bayar,
       r.saluran_bayar,
       r.penandatangan_pernyataan,
       r.admin_notes,
       r.verified_at,
       r.created_at,
       ayah.relation_status AS ayah_relation_status,
       ayah.full_name AS ayah_name,
       ayah.nik AS ayah_nik,
       ayah.occupation AS ayah_occupation,
       ayah.phone AS ayah_phone,
       ibu.relation_status AS ibu_relation_status,
       ibu.full_name AS ibu_name,
       ibu.nik AS ibu_nik,
       ibu.occupation AS ibu_occupation,
       ibu.phone AS ibu_phone,
       wali.relation_status AS wali_relation_status,
       wali.full_name AS wali_name,
       wali.occupation AS wali_occupation,
       wali.phone AS wali_phone,
       fh.kondisi_kandungan,
       fh.perkembangan_12bln,
       fh.imunisasi,
       (SELECT COUNT(*)::int FROM ppdb_documents d WHERE d.registration_id = r.id) AS document_count,
       EXISTS (
         SELECT 1 FROM ppdb_documents d WHERE d.registration_id = r.id AND d.doc_type = 'bukti_bayar'
       ) AS has_payment_proof
     FROM ppdb_registrations r
     LEFT JOIN ppdb_parents ayah ON ayah.registration_id = r.id AND ayah.parent_role = 'ayah'
     LEFT JOIN ppdb_parents ibu ON ibu.registration_id = r.id AND ibu.parent_role = 'ibu'
     LEFT JOIN ppdb_parents wali ON wali.registration_id = r.id AND wali.parent_role = 'wali'
     LEFT JOIN ppdb_family_health fh ON fh.registration_id = r.id
     ${whereSql}
     ORDER BY r.created_at DESC, r.id DESC`,
    params
  );

  return result.rows;
}

async function findDocumentBinaryById(docId) {
  const result = await query(
    `SELECT
       id,
       registration_id,
       doc_type,
       original_name,
       mime_type,
       size_bytes,
       sha256_checksum,
       file_data,
       created_at
     FROM ppdb_documents
     WHERE id = $1
     LIMIT 1`,
    [docId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const row = result.rows[0];
  return {
    id: row.id,
    registrationId: row.registration_id ?? null,
    docType: row.doc_type,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    sha256Checksum: row.sha256_checksum,
    fileData: row.file_data,
    createdAt: toIsoString(row.created_at)
  };
}

module.exports = {
  sha256Hex,
  verifyUploadToken,
  buildPaymentApprovalToken,
  verifyPaymentApprovalToken,
  ensurePaymentGateSchema,
  createUploadedDocument,
  createPaymentSubmission,
  findPaymentSubmissionStatus,
  findAdminPaymentSubmissions,
  reviewPaymentSubmissionStatus,
  deletePaymentSubmissionById,
  createRegistration,
  attachPaymentProofToRegistration,
  findAdminRegistrations,
  findRegistrationDetailById,
  updateRegistrationStatus,
  deleteRegistrationById,
  findRegistrationsForExport,
  findDocumentBinaryById
};
