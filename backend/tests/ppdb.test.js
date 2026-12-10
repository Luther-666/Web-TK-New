const request = require('supertest');
const { query } = require('../src/config/database');
const { app } = require('../src/app');
const {
  ensureTestDbReady,
  truncateAllTables,
  createTestAdmin,
  signTestToken,
  closePool
} = require('./helpers/db.helper');

function createPdfBuffer(label = 'Test PDF') {
  return Buffer.from(`%PDF-1.4\n% ${label}\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n`, 'utf8');
}

function createPngBuffer() {
  return Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
    0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
    0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
    0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
    0x42, 0x60, 0x82
  ]);
}

function createJpegBuffer() {
  return Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
    0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
    0x00, 0x48, 0x00, 0x00, 0xff, 0xd9
  ]);
}

function buildValidRegistrationPayload(documents, overrides = {}) {
  const base = {
    academicYear: '2026/2027',
    kelompokBelajar: 'kelompok-a',
    programKelas: 'Full Day + MBG (s.d. 12.30 WIB)',
    ukuranHijau: 'M',
    ukuranBatik: 'M',
    ukuranOlga: 'L',
    penghasilanSebulan: 'Rp 1.500.000 - Rp 3.000.000',
    emailOrtu: 'ortu.pacitan@example.com',
    rencanaBayar: 'Transfer Lunas',
    saluranBayar: 'Transfer Bank BSI',
    penandatanganPernyataan: 'Ayah',
    persetujuan: true,
    anak: {
      namaAnak: 'Muhammad Zaidan Alfarizi',
      namaPanggilan: 'Zaidan',
      nikAnak: '3501012205210001',
      jenisKelamin: 'Laki-laki',
      agamaAnak: 'Islam',
      tempatLahir: 'Pacitan',
      tanggalLahir: '2021-05-22',
      alamatJalan: 'Jl. Cut Nyak Dien No. 14',
      alamatRt: '002',
      alamatRw: '004',
      desaKelurahan: 'Baleharjo',
      kecamatan: 'Pacitan',
      kabupaten: 'Pacitan',
      kodePos: '63511',
      noWhatsapp: '0812-3456-7890',
      jumlahSaudara: 1,
      statusAnak: 'Orang Tua Lengkap',
      asalSekolah: 'KB Tunas Harapan'
    },
    ayah: {
      relationStatus: 'Ayah Kandung',
      fullName: 'Ahmad Fauzan',
      birthPlace: 'Pacitan',
      birthDate: '1990-03-14',
      nik: '3501011403900002',
      education: 'Sarjana (S1/D4)',
      occupation: 'Wiraswasta',
      phone: '081234567891'
    },
    ibu: {
      relationStatus: 'Ibu Kandung',
      fullName: 'Siti Rahmawati',
      birthPlace: 'Ponorogo',
      birthDate: '1992-08-19',
      nik: '3501015908920003',
      education: 'SMA / SMK / MA',
      occupation: 'Ibu Rumah Tangga',
      phone: '081234567892'
    },
    wali: null,
    keluargaKesehatan: {
      statusRumah: 'Rumah keluarga sendiri',
      penghuniTotal: 4,
      penghuniDewasa: 2,
      penghuniAnak: 2,
      tempatBermain: 'Ada',
      pergaulanSebaya: 'Cukup',
      makanPagi: 'Baik',
      makanSiang: 'Baik',
      makanSore: 'Cukup',
      makanSela: 'Sedikit',
      hubunganAyah: 'Erat sekali',
      hubunganIbu: 'Erat sekali',
      hubunganSaudara: 'Erat sekali',
      bakMandiri: 'Tidak (sudah mandiri)',
      babMandiri: 'Tidak (sudah mandiri)',
      tidurMalamJam: '20:30',
      bangunPagiJam: '05:30',
      tidurSiangMulai: '13:00',
      tidurSiangSelesai: '14:30',
      kualitasTidurMalam: 'Nyenyak sekali',
      frekuensiTidurSiang: 'Setiap hari',
      kencingTidur: 'Tidak',
      mulutTidur: 'Tidak',
      catatanTidur: 'Tidur nyenyak tanpa lampu terang',
      kondisiKandungan: 'Normal',
      ketKandungan: '',
      perkembangan12bln: 'Normal',
      ketPerkembangan: '',
      disusuiOleh: 'Ibunya',
      lamaAsi: 24,
      jenisSusu: 'ASI saja',
      makananTambahan: 'Bubur tim dan buah',
      kelainanTubuh: 'Tidak ada',
      bakatAnak: 'Mewarnai dan menghafal doa',
      penyakitKeras: 'Tidak ada',
      imunisasi: ['BCG', 'Polio', 'DPT-HB-Hib'],
      imunisasiLainnya: 'PCV'
    },
    riwayatPenyakit: [
      {
        jenisPenyakit: 'Demam Berdarah',
        waktuMenderita: 'Usia 3 tahun',
        lamaMenderita: '5 hari'
      },
      {
        jenisPenyakit: '',
        waktuMenderita: '',
        lamaMenderita: ''
      }
    ],
    documents
  };

  return {
    ...base,
    ...overrides,
    anak: { ...base.anak, ...(overrides.anak || {}) },
    ayah: { ...base.ayah, ...(overrides.ayah || {}) },
    ibu: { ...base.ibu, ...(overrides.ibu || {}) },
    keluargaKesehatan: { ...base.keluargaKesehatan, ...(overrides.keluargaKesehatan || {}) },
    documents: overrides.documents ? overrides.documents : base.documents
  };
}

async function uploadDoc(docType, buffer, filename, contentType) {
  const attachOptions = contentType ? { filename, contentType } : filename;
  const res = await request(app)
    .post('/api/ppdb/uploads')
    .field('docType', docType)
    .attach('file', buffer, attachOptions);
  return res;
}

describe('PPDB Secure Uploads, Transactional Registration & Admin Management', () => {
  beforeAll(async () => {
    await ensureTestDbReady();
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterAll(async () => {
    await closePool();
  });

  it('1. POST /api/ppdb/uploads accepts valid PDF/PNG/JPEG, returns metadata + uploadToken, and cleans stale orphan docs (>2h)', async () => {
    const staleRes = await query(
      `INSERT INTO ppdb_documents (
        registration_id, doc_type, original_name, mime_type, size_bytes,
        sha256_checksum, upload_token_hash, file_data, created_at
      ) VALUES (
        NULL, 'akta', 'yatim-lama.pdf', 'application/pdf', 12,
        $1, $2, $3, NOW() - INTERVAL '3 hours'
      ) RETURNING id`,
      ['a'.repeat(64), 'b'.repeat(64), Buffer.from('%PDF-1.4\nstale')]
    );
    const staleId = staleRes.rows[0].id;

    const recentOrphanRes = await query(
      `INSERT INTO ppdb_documents (
        registration_id, doc_type, original_name, mime_type, size_bytes,
        sha256_checksum, upload_token_hash, file_data, created_at
      ) VALUES (
        NULL, 'kk', 'yatim-baru.pdf', 'application/pdf', 12,
        $1, $2, $3, NOW() - INTERVAL '10 minutes'
      ) RETURNING id`,
      ['c'.repeat(64), 'd'.repeat(64), Buffer.from('%PDF-1.4\nfresh')]
    );
    const recentOrphanId = recentOrphanRes.rows[0].id;

    const aktaRes = await uploadDoc('akta', createPdfBuffer('Akta'), 'akta-anak.pdf', 'application/pdf');
    expect(aktaRes.status).toBe(201);
    expect(aktaRes.body.success).toBe(true);
    expect(aktaRes.body.data).toMatchObject({
      id: expect.any(String),
      uploadToken: expect.stringMatching(/^[0-9a-f]{64}$/),
      docType: 'akta',
      originalName: 'akta-anak.pdf',
      mimeType: 'application/pdf'
    });
    expect(aktaRes.body.data.sizeBytes).toBeGreaterThan(0);

    const kkRes = await uploadDoc('kk', createPngBuffer(), 'kartu-keluarga.png', 'image/png');
    expect(kkRes.status).toBe(201);
    expect(kkRes.body.data).toMatchObject({
      docType: 'kk',
      originalName: 'kartu-keluarga.png',
      mimeType: 'image/png'
    });

    const fotoRes = await uploadDoc('foto', createJpegBuffer(), 'pas-foto.jpg', 'image/jpeg');
    expect(fotoRes.status).toBe(201);
    expect(fotoRes.body.data).toMatchObject({
      docType: 'foto',
      originalName: 'pas-foto.jpg',
      mimeType: 'image/jpeg'
    });

    const staleCheck = await query('SELECT id FROM ppdb_documents WHERE id = $1', [staleId]);
    expect(staleCheck.rows).toHaveLength(0);

    const recentCheck = await query('SELECT id FROM ppdb_documents WHERE id = $1', [recentOrphanId]);
    expect(recentCheck.rows).toHaveLength(1);
  });

  it('2. POST /api/ppdb/uploads rejects spoofed magic bytes (415), >2MB (413), invalid docType (400), and missing/empty file (400)', async () => {
    const fakePdfRes = await uploadDoc(
      'akta',
      Buffer.from('not a real pdf payload', 'utf8'),
      'akta.pdf',
      'application/pdf'
    );
    expect(fakePdfRes.status).toBe(415);
    expect(fakePdfRes.body.success).toBe(false);

    const spoofedPngAsPdfRes = await uploadDoc(
      'akta',
      createPngBuffer(),
      'akta.pdf',
      'application/pdf'
    );
    expect(spoofedPngAsPdfRes.status).toBe(415);
    expect(spoofedPngAsPdfRes.body.success).toBe(false);

    const wrongClientMimeRes = await uploadDoc(
      'akta',
      createPdfBuffer(),
      'akta.pdf',
      'text/plain'
    );
    expect(wrongClientMimeRes.status).toBe(415);

    const oversizedBuffer = Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.alloc(2 * 1024 * 1024 + 10, 0x41)
    ]);
    const bigRes = await uploadDoc('akta', oversizedBuffer, 'terlalu-besar.pdf', 'application/pdf');
    expect(bigRes.status).toBe(413);
    expect(bigRes.body.success).toBe(false);

    const badDocTypeRes = await uploadDoc('ijazah', createPdfBuffer(), 'akta.pdf', 'application/pdf');
    expect(badDocTypeRes.status).toBe(400);
    expect(badDocTypeRes.body.success).toBe(false);

    const missingFileRes = await request(app)
      .post('/api/ppdb/uploads')
      .field('docType', 'akta');
    expect(missingFileRes.status).toBe(400);
    expect(missingFileRes.body.success).toBe(false);

    const emptyFileRes = await uploadDoc('akta', Buffer.alloc(0), 'kosong.pdf', 'application/pdf');
    expect(emptyFileRes.status).toBe(400);
    expect(emptyFileRes.body.success).toBe(false);

    for (let i = 0; i < 3; i += 1) {
      const okRl = await request(app)
        .post('/api/ppdb/uploads')
        .set('X-Forwarded-For', '198.51.100.205')
        .set('x-test-enforce-rate-limit', '1')
        .field('docType', 'akta')
        .attach('file', createPdfBuffer(`RL-${i}`), {
          filename: `rl-${i}.pdf`,
          contentType: 'application/pdf'
        });
      expect(okRl.status).toBe(201);
    }

    const blockedRl = await request(app)
      .post('/api/ppdb/uploads')
      .set('X-Forwarded-For', '198.51.100.205')
      .set('x-test-enforce-rate-limit', '1')
      .field('docType', 'akta')
      .attach('file', createPdfBuffer('RL-4'), {
        filename: 'rl-4.pdf',
        contentType: 'application/pdf'
      });
    expect(blockedRl.status).toBe(429);
    expect(blockedRl.body.success).toBe(false);
  });

  it('3. Review Focus #1: rejects wrong uploadToken (403), cross-type doc slot (400), missing doc (400), duplicate slot ID (400) with atomic rollback', async () => {
    const aktaRes = await uploadDoc('akta', createPdfBuffer('Akta'), 'akta.pdf', 'application/pdf');
    const kkRes = await uploadDoc('kk', createPngBuffer(), 'kk.png', 'image/png');
    const buktiRes = await uploadDoc('bukti_bayar', createPngBuffer(), 'bukti.png', 'image/png');
    const akta = aktaRes.body.data;
    const kk = kkRes.body.data;
    const bukti = buktiRes.body.data;

    const wrongTokenPayload = buildValidRegistrationPayload({
      akta: { id: akta.id, uploadToken: '0'.repeat(64) },
      kk: { id: kk.id, uploadToken: kk.uploadToken },
      buktiBayar: { id: bukti.id, uploadToken: bukti.uploadToken }
    });
    const wrongTokenRes = await request(app)
      .post('/api/ppdb/registrations')
      .send(wrongTokenPayload);
    expect(wrongTokenRes.status).toBe(403);
    expect(wrongTokenRes.body.success).toBe(false);

    const crossTypePayload = buildValidRegistrationPayload({
      akta: { id: kk.id, uploadToken: kk.uploadToken },
      kk: { id: akta.id, uploadToken: akta.uploadToken },
      buktiBayar: { id: bukti.id, uploadToken: bukti.uploadToken }
    });
    const crossTypeRes = await request(app)
      .post('/api/ppdb/registrations')
      .send(crossTypePayload);
    expect(crossTypeRes.status).toBe(400);
    expect(crossTypeRes.body.success).toBe(false);

    const missingDocPayload = buildValidRegistrationPayload({
      akta: { id: '11111111-1111-4111-8111-111111111111', uploadToken: akta.uploadToken },
      kk: { id: kk.id, uploadToken: kk.uploadToken },
      buktiBayar: { id: bukti.id, uploadToken: bukti.uploadToken }
    });
    const missingDocRes = await request(app)
      .post('/api/ppdb/registrations')
      .send(missingDocPayload);
    expect(missingDocRes.status).toBe(400);

    const dupSlotPayload = buildValidRegistrationPayload({
      akta: { id: akta.id, uploadToken: akta.uploadToken },
      kk: { id: akta.id, uploadToken: akta.uploadToken },
      buktiBayar: { id: bukti.id, uploadToken: bukti.uploadToken }
    });
    const dupSlotRes = await request(app)
      .post('/api/ppdb/registrations')
      .send(dupSlotPayload);
    expect(dupSlotRes.status).toBe(400);

    const missingWaliPayload = buildValidRegistrationPayload(
      {
        akta: { id: akta.id, uploadToken: akta.uploadToken },
        kk: { id: kk.id, uploadToken: kk.uploadToken },
        buktiBayar: { id: bukti.id, uploadToken: bukti.uploadToken }
      },
      {
        penandatanganPernyataan: 'Wali Lainnya',
        wali: null
      }
    );
    const missingWaliRes = await request(app)
      .post('/api/ppdb/registrations')
      .send(missingWaliPayload);
    expect(missingWaliRes.status).toBe(400);
    expect(missingWaliRes.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'wali' })])
    );

    const regCount = await query('SELECT COUNT(*)::int AS total FROM ppdb_registrations');
    const parentCount = await query('SELECT COUNT(*)::int AS total FROM ppdb_parents');
    const healthCount = await query('SELECT COUNT(*)::int AS total FROM ppdb_family_health');
    const diseaseCount = await query('SELECT COUNT(*)::int AS total FROM ppdb_disease_histories');
    const linkedDocs = await query('SELECT COUNT(*)::int AS total FROM ppdb_documents WHERE registration_id IS NOT NULL');

    expect(Number(regCount.rows[0].total)).toBe(0);
    expect(Number(parentCount.rows[0].total)).toBe(0);
    expect(Number(healthCount.rows[0].total)).toBe(0);
    expect(Number(diseaseCount.rows[0].total)).toBe(0);
    expect(Number(linkedDocs.rows[0].total)).toBe(0);
  });

  it('4. POST /api/ppdb/registrations persists full registration, wali, family health, disease histories, and claims documents atomically', async () => {
    const aktaRes = await uploadDoc('akta', createPdfBuffer('AktaValid'), 'akta.pdf', 'application/pdf');
    const kkRes = await uploadDoc('kk', createPngBuffer(), 'kk.png', 'image/png');
    const fotoRes = await uploadDoc('foto', createJpegBuffer(), 'foto.jpg', 'image/jpeg');
    const buktiRes = await uploadDoc('bukti_bayar', createPngBuffer(), 'bukti.png', 'image/png');

    const payload = buildValidRegistrationPayload(
      {
        akta: { id: aktaRes.body.data.id, uploadToken: aktaRes.body.data.uploadToken },
        kk: { id: kkRes.body.data.id, uploadToken: kkRes.body.data.uploadToken },
        foto: { id: fotoRes.body.data.id, uploadToken: fotoRes.body.data.uploadToken },
        buktiBayar: { id: buktiRes.body.data.id, uploadToken: buktiRes.body.data.uploadToken }
      },
      {
        penandatanganPernyataan: 'Wali Lainnya',
        wali: {
          relationStatus: 'Kakek',
          fullName: 'H. Sulaiman',
          occupation: 'Pensiunan',
          phone: '081234567899'
        }
      }
    );

    const res = await request(app).post('/api/ppdb/registrations').send(payload);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      id: expect.any(String),
      regCode: expect.stringMatching(/^ABA-2026-\d{4}$/),
      academicYear: '2026/2027',
      status: 'baru'
    });
    expect(res.body.data.regCode).toBe('ABA-2026-0001');
    expect(res.body.data.submittedAt).toBeDefined();

    const regId = res.body.data.id;

    const regDb = await query(
      "SELECT id, reg_code, TO_CHAR(tanggal_lahir, 'YYYY-MM-DD') AS tanggal_lahir, penandatangan_pernyataan FROM ppdb_registrations WHERE id = $1",
      [regId]
    );
    expect(regDb.rows).toHaveLength(1);
    expect(regDb.rows[0].tanggal_lahir).toBe('2021-05-22');
    expect(regDb.rows[0].penandatangan_pernyataan).toBe('Wali Lainnya');

    const parentsDb = await query(
      'SELECT parent_role, full_name FROM ppdb_parents WHERE registration_id = $1 ORDER BY parent_role ASC',
      [regId]
    );
    expect(parentsDb.rows.map((r) => r.parent_role)).toEqual(['ayah', 'ibu', 'wali']);
    expect(parentsDb.rows.find((r) => r.parent_role === 'wali').full_name).toBe('H. Sulaiman');

    const healthDb = await query(
      'SELECT status_rumah, lama_asi, imunisasi FROM ppdb_family_health WHERE registration_id = $1',
      [regId]
    );
    expect(healthDb.rows).toHaveLength(1);
    expect(healthDb.rows[0].lama_asi).toBe(24);
    expect(healthDb.rows[0].imunisasi).toEqual(['BCG', 'Polio', 'DPT-HB-Hib']);

    const diseaseDb = await query(
      'SELECT jenis_penyakit, sort_order FROM ppdb_disease_histories WHERE registration_id = $1 ORDER BY sort_order ASC',
      [regId]
    );
    expect(diseaseDb.rows).toHaveLength(1);
    expect(diseaseDb.rows[0].jenis_penyakit).toBe('Demam Berdarah');

    const docsDb = await query(
      'SELECT id, registration_id FROM ppdb_documents WHERE registration_id = $1',
      [regId]
    );
    expect(docsDb.rows).toHaveLength(4);
  });

  it('5. Review Focus #1 (reuse): rejects re-submission with already-claimed documents (409 Conflict)', async () => {
    const aktaRes = await uploadDoc('akta', createPdfBuffer('Akta'), 'akta.pdf', 'application/pdf');
    const kkRes = await uploadDoc('kk', createPngBuffer(), 'kk.png', 'image/png');
    const buktiRes = await uploadDoc('bukti_bayar', createPngBuffer(), 'bukti.png', 'image/png');

    const docs = {
      akta: { id: aktaRes.body.data.id, uploadToken: aktaRes.body.data.uploadToken },
      kk: { id: kkRes.body.data.id, uploadToken: kkRes.body.data.uploadToken },
      buktiBayar: { id: buktiRes.body.data.id, uploadToken: buktiRes.body.data.uploadToken }
    };

    const firstRes = await request(app)
      .post('/api/ppdb/registrations')
      .send(buildValidRegistrationPayload(docs));
    expect(firstRes.status).toBe(201);

    const reuseRes = await request(app)
      .post('/api/ppdb/registrations')
      .send(
        buildValidRegistrationPayload(docs, {
          anak: {
            namaAnak: 'Calon Kedua Pakai Berkas Lama',
            nikAnak: '3501012205210099'
          }
        })
      );
    expect(reuseRes.status).toBe(409);
    expect(reuseRes.body.success).toBe(false);

    const regCount = await query('SELECT COUNT(*)::int AS total FROM ppdb_registrations');
    expect(Number(regCount.rows[0].total)).toBe(1);
  });

  it('6. Rejects unauthenticated requests to admin PPDB list, export, detail, and document stream with 401', async () => {
    const fakeUuid = '22222222-2222-4222-8222-222222222222';

    const listRes = await request(app).get('/api/admin/ppdb');
    expect(listRes.status).toBe(401);

    const exportRes = await request(app).get('/api/admin/ppdb/export');
    expect(exportRes.status).toBe(401);

    const detailRes = await request(app).get(`/api/admin/ppdb/${fakeUuid}`);
    expect(detailRes.status).toBe(401);

    const docRes = await request(app).get(`/api/admin/ppdb/documents/${fakeUuid}`);
    expect(docRes.status).toBe(401);
  });

  it('7. GET /api/admin/ppdb returns summary counts, pagination, filters, sorting, hasDuplicateNik, and blocks SQLi/invalid sortBy', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const uploadPair = async (label) => {
      const a = await uploadDoc('akta', createPdfBuffer(label), `akta-${label}.pdf`, 'application/pdf');
      const k = await uploadDoc('kk', createPngBuffer(), `kk-${label}.png`, 'image/png');
      const b = await uploadDoc('bukti_bayar', createPngBuffer(), `bukti-${label}.png`, 'image/png');
      return {
        akta: { id: a.body.data.id, uploadToken: a.body.data.uploadToken },
        kk: { id: k.body.data.id, uploadToken: k.body.data.uploadToken },
        buktiBayar: { id: b.body.data.id, uploadToken: b.body.data.uploadToken }
      };
    };

    const r1 = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(await uploadPair('1'), {
        kelompokBelajar: 'kelompok-a',
        programKelas: 'Reguler (07.00-10.30 WIB)',
        anak: { namaAnak: 'Aisyah Putri 100%', nikAnak: '3501012205210010' }
      })
    );
    const r2 = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(await uploadPair('2'), {
        kelompokBelajar: 'kelompok-b',
        programKelas: 'Full Day + MBG (s.d. 12.30 WIB)',
        anak: { namaAnak: 'Bilal Hakim', nikAnak: '3501012205210010' }
      })
    );
    const r3 = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(await uploadPair('3'), {
        kelompokBelajar: 'kelompok-b',
        programKelas: 'Full Day Non MBG (s.d. 12.30 WIB)',
        anak: { namaAnak: 'Citra Kirana', nikAnak: '3501012205210020' }
      })
    );

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(201);

    await request(app)
      .patch(`/api/admin/ppdb/${r2.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'verifikasi', adminNotes: 'Berkas lengkap' });

    const listRes = await request(app)
      .get('/api/admin/ppdb?page=1&limit=2&sortBy=nama_anak&sortOrder=asc')
      .set('Authorization', `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(listRes.body.data).toHaveLength(2);
    expect(listRes.body.data[0].namaAnak).toBe('Aisyah Putri 100%');
    expect(listRes.body.data[0].hasDuplicateNik).toBe(true);
    expect(listRes.body.data[0].documentCount).toBe(3);
    expect(listRes.body.data[1].namaAnak).toBe('Bilal Hakim');
    expect(listRes.body.data[1].hasDuplicateNik).toBe(true);
    expect(listRes.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      summary: {
        total: 3,
        baru: 2,
        verifikasi: 1,
        diterima: 0,
        ditolak: 0
      }
    });

    const filteredRes = await request(app)
      .get('/api/admin/ppdb?kelompok=kelompok-b&status=baru&program=Full%20Day')
      .set('Authorization', `Bearer ${token}`);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toHaveLength(1);
    expect(filteredRes.body.data[0].namaAnak).toBe('Citra Kirana');
    expect(filteredRes.body.data[0].hasDuplicateNik).toBe(false);

    const literalPercentRes = await request(app)
      .get('/api/admin/ppdb')
      .query({ search: '100%' })
      .set('Authorization', `Bearer ${token}`);
    expect(literalPercentRes.status).toBe(200);
    expect(literalPercentRes.body.data).toHaveLength(1);
    expect(literalPercentRes.body.data[0].namaAnak).toBe('Aisyah Putri 100%');

    const sqliRes = await request(app)
      .get('/api/admin/ppdb')
      .query({ search: "' OR '1'='1" })
      .set('Authorization', `Bearer ${token}`);
    expect(sqliRes.status).toBe(200);
    expect(sqliRes.body.data).toEqual([]);

    const badSortRes = await request(app)
      .get('/api/admin/ppdb')
      .query({ sortBy: 'nama_anak; DROP TABLE ppdb_registrations;' })
      .set('Authorization', `Bearer ${token}`);
    expect(badSortRes.status).toBe(400);
    expect(badSortRes.body.success).toBe(false);
  });

  it('8. GET /api/admin/ppdb/:id returns full nested detail without file_data bytes and handles invalid/missing IDs', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const a = await uploadDoc('akta', createPdfBuffer('DetailAkta'), 'akta.pdf', 'application/pdf');
    const k = await uploadDoc('kk', createPngBuffer(), 'kk.png', 'image/png');
    const b = await uploadDoc('bukti_bayar', createPngBuffer(), 'bukti.png', 'image/png');

    const created = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload({
        akta: { id: a.body.data.id, uploadToken: a.body.data.uploadToken },
        kk: { id: k.body.data.id, uploadToken: k.body.data.uploadToken },
        buktiBayar: { id: b.body.data.id, uploadToken: b.body.data.uploadToken }
      })
    );
    const regId = created.body.data.id;

    const detailRes = await request(app)
      .get(`/api/admin/ppdb/${regId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.success).toBe(true);
    expect(detailRes.body.data.registration).toMatchObject({
      id: regId,
      regCode: created.body.data.regCode,
      namaAnak: 'Muhammad Zaidan Alfarizi',
      tanggalLahir: '2021-05-22'
    });
    expect(detailRes.body.data.parents.ayah).toMatchObject({
      fullName: 'Ahmad Fauzan',
      birthDate: '1990-03-14'
    });
    expect(detailRes.body.data.parents.ibu).toMatchObject({
      fullName: 'Siti Rahmawati',
      birthDate: '1992-08-19'
    });
    expect(detailRes.body.data.parents.wali).toBeNull();
    expect(detailRes.body.data.familyHealth).toMatchObject({
      statusRumah: 'Rumah keluarga sendiri',
      lamaAsi: 24,
      imunisasi: ['BCG', 'Polio', 'DPT-HB-Hib']
    });
    expect(detailRes.body.data.diseaseHistories).toHaveLength(1);
    expect(detailRes.body.data.documents).toHaveLength(3);
    for (const doc of detailRes.body.data.documents) {
      expect(doc.file_data).toBeUndefined();
      expect(doc.fileData).toBeUndefined();
      expect(doc.upload_token_hash).toBeUndefined();
      expect(doc.uploadTokenHash).toBeUndefined();
      expect(doc).toMatchObject({
        id: expect.any(String),
        docType: expect.any(String),
        originalName: expect.any(String),
        mimeType: expect.any(String),
        sizeBytes: expect.any(Number),
        sha256Checksum: expect.stringMatching(/^[0-9a-f]{64}$/)
      });
    }

    const badUuidRes = await request(app)
      .get('/api/admin/ppdb/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);
    expect(badUuidRes.status).toBe(400);

    const notFoundRes = await request(app)
      .get('/api/admin/ppdb/33333333-3333-4333-8333-333333333333')
      .set('Authorization', `Bearer ${token}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('9. GET /api/admin/ppdb/documents/:docId streams exact uploaded bytes with secure headers', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const pdfBytes = createPdfBuffer('StreamVerification');
    const aktaRes = await uploadDoc('akta', pdfBytes, 'akta-zaidan.pdf', 'application/pdf');
    const docId = aktaRes.body.data.id;

    const downloadRes = await request(app)
      .get(`/api/admin/ppdb/documents/${docId}`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });

    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toContain('application/pdf');
    expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');
    expect(downloadRes.headers['cache-control']).toBe('private, no-store');
    expect(downloadRes.headers['content-disposition']).toMatch(/^attachment; filename="akta-zaidan\.pdf"$/);
    expect(Buffer.compare(downloadRes.body, pdfBytes)).toBe(0);

    const inlineRes = await request(app)
      .get(`/api/admin/ppdb/documents/${docId}?download=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(inlineRes.status).toBe(200);
    expect(inlineRes.headers['content-disposition']).toMatch(/^inline; filename="akta-zaidan\.pdf"$/);

    const notFoundRes = await request(app)
      .get('/api/admin/ppdb/documents/44444444-4444-4444-8444-444444444444')
      .set('Authorization', `Bearer ${token}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('9b. GET /api/admin/ppdb/documents/:docId safely streams Unicode filename (Akta\u2019s Anak.pdf) with RFC 5987 Content-Disposition', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const unicodeFilename = 'Akta\u2019s Anak.pdf';
    const pdfBytes = createPdfBuffer('UnicodeFilenameTest');
    const uploadRes = await uploadDoc('akta', pdfBytes, unicodeFilename, 'application/pdf');
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.originalName).toBe(unicodeFilename);

    const docId = uploadRes.body.data.id;
    const downloadRes = await request(app)
      .get(`/api/admin/ppdb/documents/${docId}`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });

    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toContain('application/pdf');
    expect(downloadRes.headers['content-disposition']).toBe(
      'attachment; filename="Akta_s Anak.pdf"; filename*=UTF-8\'\'Akta%E2%80%99s%20Anak.pdf'
    );
    expect(Buffer.compare(downloadRes.body, pdfBytes)).toBe(0);
  });

  it('10. PATCH /api/admin/ppdb/:id updates status + verified_by/verified_at and enforces accepted NIK uniqueness (409)', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const uploadPair = async (label) => {
      const a = await uploadDoc('akta', createPdfBuffer(label), `akta-${label}.pdf`, 'application/pdf');
      const k = await uploadDoc('kk', createPngBuffer(), `kk-${label}.png`, 'image/png');
      const b = await uploadDoc('bukti_bayar', createPngBuffer(), `bukti-${label}.png`, 'image/png');
      return {
        akta: { id: a.body.data.id, uploadToken: a.body.data.uploadToken },
        kk: { id: k.body.data.id, uploadToken: k.body.data.uploadToken },
        buktiBayar: { id: b.body.data.id, uploadToken: b.body.data.uploadToken }
      };
    };

    const sharedNik = '3501012205210088';
    const firstReg = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(await uploadPair('first'), {
        anak: { nikAnak: sharedNik }
      })
    );
    const secondReg = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(await uploadPair('second'), {
        anak: { nikAnak: sharedNik }
      })
    );
    expect(firstReg.status).toBe(201);
    expect(secondReg.status).toBe(201);

    const acceptRes = await request(app)
      .patch(`/api/admin/ppdb/${firstReg.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'diterima', adminNotes: 'Sudah terverifikasi berkas asli di TU.' });

    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.success).toBe(true);
    expect(acceptRes.body.data).toMatchObject({
      id: firstReg.body.data.id,
      status: 'diterima',
      adminNotes: 'Sudah terverifikasi berkas asli di TU.',
      verifiedBy: admin.id
    });
    expect(acceptRes.body.data.verifiedAt).toBeTruthy();

    const preserveNotesRes = await request(app)
      .patch(`/api/admin/ppdb/${firstReg.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'verifikasi' });
    expect(preserveNotesRes.status).toBe(200);
    expect(preserveNotesRes.body.data.status).toBe('verifikasi');
    expect(preserveNotesRes.body.data.adminNotes).toBe('Sudah terverifikasi berkas asli di TU.');

    await request(app)
      .patch(`/api/admin/ppdb/${firstReg.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'diterima' });

    const invalidStatusRes = await request(app)
      .patch(`/api/admin/ppdb/${secondReg.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'lulus_palsu' });
    expect(invalidStatusRes.status).toBe(400);

    const missingPatchRes = await request(app)
      .patch('/api/admin/ppdb/55555555-5555-4555-8555-555555555555')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'verifikasi' });
    expect(missingPatchRes.status).toBe(404);

    const conflictAcceptRes = await request(app)
      .patch(`/api/admin/ppdb/${secondReg.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'diterima', adminNotes: 'Mencoba menerima NIK duplikat' });
    expect(conflictAcceptRes.status).toBe(409);

    const newDuplicateSubmitRes = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(await uploadPair('third'), {
        anak: { nikAnak: sharedNik }
      })
    );
    expect(newDuplicateSubmitRes.status).toBe(409);
  });

  it('11. Review Focus #2: GET /api/admin/ppdb/export returns UTF-8 BOM CSV and neutralizes formula injection (=, +, -, @)', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const a = await uploadDoc('akta', createPdfBuffer('CsvAkta'), 'akta.pdf', 'application/pdf');
    const k = await uploadDoc('kk', createPngBuffer(), 'kk.png', 'image/png');
    const b = await uploadDoc('bukti_bayar', createPngBuffer(), 'bukti.png', 'image/png');

    const regRes = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(
        {
          akta: { id: a.body.data.id, uploadToken: a.body.data.uploadToken },
          kk: { id: k.body.data.id, uploadToken: k.body.data.uploadToken },
          buktiBayar: { id: b.body.data.id, uploadToken: b.body.data.uploadToken }
        },
        {
          anak: {
            namaAnak: '=SUM(1,2)',
            namaPanggilan: '+cmd|calc'
          },
          ayah: {
            fullName: '@EVIL(1)'
          }
        }
      )
    );
    expect(regRes.status).toBe(201);

    const exportRes = await request(app)
      .get('/api/admin/ppdb/export')
      .set('Authorization', `Bearer ${token}`);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.headers['content-type']).toContain('charset=utf-8');
    expect(exportRes.headers['content-disposition']).toBe('attachment; filename="rekap-ppdb-2026-2027.csv"');
    expect(exportRes.text.startsWith('\uFEFF')).toBe(true);
    expect(exportRes.text).toContain("'=SUM(1,2)");
    expect(exportRes.text).toContain("'+cmd|calc");
    expect(exportRes.text).toContain("'@EVIL(1)");
    expect(exportRes.text).toContain(regRes.body.data.regCode);

    const filteredEmptyExport = await request(app)
      .get('/api/admin/ppdb/export?status=ditolak')
      .set('Authorization', `Bearer ${token}`);
    expect(filteredEmptyExport.status).toBe(200);
    expect(filteredEmptyExport.text.startsWith('\uFEFF')).toBe(true);
    expect(filteredEmptyExport.text).not.toContain(regRes.body.data.regCode);
  });

  it('12. DELETE /api/admin/ppdb/:id cascades across registrations, parents, family_health, disease_histories, and documents', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const a = await uploadDoc('akta', createPdfBuffer('DelAkta'), 'akta.pdf', 'application/pdf');
    const k = await uploadDoc('kk', createPngBuffer(), 'kk.png', 'image/png');
    const f = await uploadDoc('foto', createJpegBuffer(), 'foto.jpg', 'image/jpeg');
    const b = await uploadDoc('bukti_bayar', createPngBuffer(), 'bukti.png', 'image/png');

    const regRes = await request(app).post('/api/ppdb/registrations').send(
      buildValidRegistrationPayload(
        {
          akta: { id: a.body.data.id, uploadToken: a.body.data.uploadToken },
          kk: { id: k.body.data.id, uploadToken: k.body.data.uploadToken },
          foto: { id: f.body.data.id, uploadToken: f.body.data.uploadToken },
          buktiBayar: { id: b.body.data.id, uploadToken: b.body.data.uploadToken }
        },
        {
          penandatanganPernyataan: 'Wali Lainnya',
          wali: {
            relationStatus: 'Bibi',
            fullName: 'Ibu Halimah',
            occupation: 'Pedagang',
            phone: '081234567888'
          }
        }
      )
    );
    expect(regRes.status).toBe(201);
    const regId = regRes.body.data.id;

    const deleteRes = await request(app)
      .delete(`/api/admin/ppdb/${regId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
    expect(deleteRes.body.data).toEqual({ id: regId });

    const counts = await Promise.all([
      query('SELECT COUNT(*)::int AS c FROM ppdb_registrations WHERE id = $1', [regId]),
      query('SELECT COUNT(*)::int AS c FROM ppdb_parents WHERE registration_id = $1', [regId]),
      query('SELECT COUNT(*)::int AS c FROM ppdb_family_health WHERE registration_id = $1', [regId]),
      query('SELECT COUNT(*)::int AS c FROM ppdb_disease_histories WHERE registration_id = $1', [regId]),
      query('SELECT COUNT(*)::int AS c FROM ppdb_documents WHERE registration_id = $1', [regId])
    ]);
    for (const result of counts) {
      expect(Number(result.rows[0].c)).toBe(0);
    }

    const detailAfterDelete = await request(app)
      .get(`/api/admin/ppdb/${regId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailAfterDelete.status).toBe(404);

    const docAfterDelete = await request(app)
      .get(`/api/admin/ppdb/documents/${a.body.data.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(docAfterDelete.status).toBe(404);
  });

  it('13. POST /api/ppdb/uploads evicts >15m orphans under pressure and rejects with 503 when 50 recent unclaimed uploads exist', async () => {
    const dummyPdf = Buffer.from('%PDF-1.4\norp');
    await query(
      `INSERT INTO ppdb_documents (
        registration_id, doc_type, original_name, mime_type, size_bytes,
        sha256_checksum, upload_token_hash, file_data, created_at
      )
      SELECT
        NULL,
        'akta',
        'stale-' || g || '.pdf',
        'application/pdf',
        $1,
        REPEAT('a', 64),
        REPEAT('b', 64),
        $2,
        NOW() - INTERVAL '20 minutes'
      FROM generate_series(1, 50) AS g`,
      [dummyPdf.length, dummyPdf]
    );

    const afterEvictRes = await uploadDoc('akta', createPdfBuffer('Fresh'), 'fresh.pdf', 'application/pdf');
    expect(afterEvictRes.status).toBe(201);

    await truncateAllTables();

    await query(
      `INSERT INTO ppdb_documents (
        registration_id, doc_type, original_name, mime_type, size_bytes,
        sha256_checksum, upload_token_hash, file_data, created_at
      )
      SELECT
        NULL,
        'akta',
        'recent-' || g || '.pdf',
        'application/pdf',
        $1,
        REPEAT('c', 64),
        REPEAT('d', 64),
        $2,
        NOW() - INTERVAL '2 minutes'
      FROM generate_series(1, 50) AS g`,
      [dummyPdf.length, dummyPdf]
    );

    const cappedRes = await uploadDoc('akta', createPdfBuffer('Blocked'), 'blocked.pdf', 'application/pdf');
    expect(cappedRes.status).toBe(503);
    expect(cappedRes.body.success).toBe(false);
    expect(cappedRes.body.message).toContain('Antrean unggah berkas sedang penuh');
  });

  it('14. Simplified 4-field PPDB registration (ringkas) enforces image-only on bukti_bayar, supports WebP/PNG, and shows in admin list/detail/CSV', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    // PDF is rejected on bukti_bayar (must be image JPG/PNG/WebP)
    const pdfProofRes = await uploadDoc('bukti_bayar', createPdfBuffer('NotImage'), 'bukti.pdf', 'application/pdf');
    expect(pdfProofRes.status).toBe(415);
    expect(pdfProofRes.body.success).toBe(false);

    // WebP image accepted for bukti_bayar
    const webpBuf = Buffer.from('RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x000123456789ab', 'binary');
    const proofUpload = await uploadDoc('bukti_bayar', webpBuf, 'bukti-transfer-bsi.webp', 'image/webp');
    expect(proofUpload.status).toBe(201);
    expect(proofUpload.body.data.docType).toBe('bukti_bayar');
    expect(proofUpload.body.data.mimeType).toBe('image/webp');

    const simpleRes = await request(app)
      .post('/api/ppdb/registrations')
      .send({
        registrationMode: 'ringkas',
        namaAnak: 'Aisyah Putri Ramadhani',
        namaOrangTua: 'Bapak Budi Santoso',
        noTelepon: '0812-9988-7766',
        alamat: 'Jl. Ahmad Yani No. 12, Kelurahan Pacitan',
        buktiBayar: {
          id: proofUpload.body.data.id,
          uploadToken: proofUpload.body.data.uploadToken
        }
      });

    expect(simpleRes.status).toBe(201);
    expect(simpleRes.body.success).toBe(true);
    expect(simpleRes.body.data).toMatchObject({
      registrationMode: 'ringkas',
      namaAnak: 'Aisyah Putri Ramadhani',
      namaOrangTua: 'Bapak Budi Santoso',
      hasPaymentProof: true,
      status: 'baru'
    });
    expect(simpleRes.body.data.regCode).toMatch(/^ABA-2026-\d{4}$/);

    const regId = simpleRes.body.data.id;

    // Admin list shows namaOrangTua & hasPaymentProof
    const listRes = await request(app)
      .get('/api/admin/ppdb')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    const listed = listRes.body.data.find((r) => r.id === regId);
    expect(listed).toMatchObject({
      registrationMode: 'ringkas',
      namaAnak: 'Aisyah Putri Ramadhani',
      namaOrangTua: 'Bapak Budi Santoso',
      hasPaymentProof: true
    });

    // Admin detail includes bukti_bayar document
    const detailRes = await request(app)
      .get(`/api/admin/ppdb/${regId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.registration.registrationMode).toBe('ringkas');
    expect(detailRes.body.data.registration.namaOrangTua).toBe('Bapak Budi Santoso');
    expect(detailRes.body.data.documents).toHaveLength(1);
    expect(detailRes.body.data.documents[0].docType).toBe('bukti_bayar');

    // Status update works even when nikAnak is null
    const patchRes = await request(app)
      .patch(`/api/admin/ppdb/${regId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'diterima', adminNotes: 'Bukti transfer valid.' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('diterima');

    // CSV export includes Nama Orang Tua & Bukti Pembayaran
    const csvRes = await request(app)
      .get('/api/admin/ppdb/export')
      .set('Authorization', `Bearer ${token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Nama Orang Tua');
    expect(csvRes.text).toContain('Bukti Pembayaran');
    expect(csvRes.text).toContain('Bapak Budi Santoso');
    expect(csvRes.text).toContain('Sudah Unggah');
  });

  it('15. POST /api/ppdb/payment-proof links post-transfer proof by regCode + normalized phone and rejects wrong phone (404) or replay (409)', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    // Register first WITHOUT payment proof
    const regRes = await request(app)
      .post('/api/ppdb/registrations')
      .send({
        registrationMode: 'ringkas',
        namaAnak: 'Farhan Hakim',
        namaOrangTua: 'Ibu Dewi Lestari',
        noTelepon: '0856-1122-3344',
        alamat: 'RT 03 RW 02, Desa Ploso, Kecamatan Pacitan'
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.hasPaymentProof).toBe(false);
    const { id: regId, regCode } = regRes.body.data;

    const proof1 = await uploadDoc('bukti_bayar', createPngBuffer(), 'struk-bri.png', 'image/png');
    expect(proof1.status).toBe(201);

    // Wrong phone is rejected with 404 (no existence leak)
    const wrongPhoneRes = await request(app)
      .post('/api/ppdb/payment-proof')
      .send({
        regCode,
        noTelepon: '089900001111',
        buktiBayar: {
          id: proof1.body.data.id,
          uploadToken: proof1.body.data.uploadToken
        }
      });
    expect(wrongPhoneRes.status).toBe(404);

    // Matching phone in +62 format succeeds and links proof
    const attachRes = await request(app)
      .post('/api/ppdb/payment-proof')
      .send({
        regCode,
        noTelepon: '+62 856 1122 3344',
        buktiBayar: {
          id: proof1.body.data.id,
          uploadToken: proof1.body.data.uploadToken
        }
      });
    expect(attachRes.status).toBe(200);
    expect(attachRes.body.success).toBe(true);
    expect(attachRes.body.data).toMatchObject({
      registrationId: regId,
      regCode,
      namaAnak: 'Farhan Hakim',
      document: {
        id: proof1.body.data.id,
        docType: 'bukti_bayar',
        originalName: 'struk-bri.png'
      }
    });

    // Replaying same upload token fails with 409
    const replayRes = await request(app)
      .post('/api/ppdb/payment-proof')
      .send({
        regCode,
        noTelepon: '085611223344',
        buktiBayar: {
          id: proof1.body.data.id,
          uploadToken: proof1.body.data.uploadToken
        }
      });
    expect(replayRes.status).toBe(409);

    // Confirm linked in admin detail
    const detailRes = await request(app)
      .get(`/api/admin/ppdb/${regId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.documents).toHaveLength(1);
    expect(detailRes.body.data.documents[0].originalName).toBe('struk-bri.png');
  });

  it('17. Full-form registration requires documents.buktiBayar (400 if missing) and allows omitting Surat Pernyataan, familyHealth, diseases, and pas foto', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const akta = await uploadDoc('akta', createPdfBuffer('Akta'), 'akta-lengkap.pdf', 'application/pdf');
    const kk = await uploadDoc('kk', createPdfBuffer('KK'), 'kk-lengkap.pdf', 'application/pdf');
    const bukti = await uploadDoc('bukti_bayar', createPngBuffer(), 'struk-bsi-lengkap.png', 'image/png');
    expect(akta.status).toBe(201);
    expect(kk.status).toBe(201);
    expect(bukti.status).toBe(201);

    // Reject when buktiBayar is missing
    const missingProofPayload = buildValidRegistrationPayload({
      akta: { id: akta.body.data.id, uploadToken: akta.body.data.uploadToken },
      kk: { id: kk.body.data.id, uploadToken: kk.body.data.uploadToken }
    });
    const missingProofRes = await request(app).post('/api/ppdb/registrations').send(missingProofPayload);
    expect(missingProofRes.status).toBe(400);
    expect(missingProofRes.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'documents.buktiBayar' })])
    );

    // Succeed when buktiBayar is present even without Surat Pernyataan, familyHealth, riwayatPenyakit, and foto
    const payload = buildValidRegistrationPayload(
      {
        akta: { id: akta.body.data.id, uploadToken: akta.body.data.uploadToken },
        kk: { id: kk.body.data.id, uploadToken: kk.body.data.uploadToken },
        foto: null,
        buktiBayar: { id: bukti.body.data.id, uploadToken: bukti.body.data.uploadToken }
      },
      {
        penandatanganPernyataan: null,
        keluargaKesehatan: {},
        riwayatPenyakit: []
      }
    );

    const regRes = await request(app).post('/api/ppdb/registrations').send(payload);
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.hasPaymentProof).toBe(true);

    const detailRes = await request(app)
      .get(`/api/admin/ppdb/${regRes.body.data.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.registration.penandatanganPernyataan).toBeNull();
    expect(detailRes.body.data.documents.map((d) => d.docType).sort()).toEqual([
      'akta',
      'bukti_bayar',
      'kk'
    ]);
  });
});
