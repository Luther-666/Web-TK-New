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

describe('Contact Messages Public Submission & Admin CRUD', () => {
  beforeAll(async () => {
    await ensureTestDbReady();
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterAll(async () => {
    await closePool();
  });

  it('POST /api/contacts persists a valid message with default status belum_dibaca and returns 201', async () => {
    const res = await request(app).post('/api/contacts').send({
      senderName: '  Siti Aminah  ',
      senderContact: '081234567890',
      topic: 'Informasi PPDB',
      message: 'Assalamualaikum, kapan jadwal kunjungan kelas kelompok A dibuka?'
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.data).toMatchObject({
      id: expect.any(Number),
      senderName: 'Siti Aminah',
      senderContact: '081234567890',
      topic: 'Informasi PPDB',
      message: 'Assalamualaikum, kapan jadwal kunjungan kelas kelompok A dibuka?',
      status: 'belum_dibaca'
    });
    expect(res.body.data.createdAt).toBeDefined();
    expect(res.body.data.updatedAt).toBeDefined();

    const dbRes = await query(
      'SELECT id, sender_name, sender_contact, topic, message, status FROM contact_messages WHERE id = $1',
      [res.body.data.id]
    );
    expect(dbRes.rows).toHaveLength(1);
    expect(dbRes.rows[0].status).toBe('belum_dibaca');
    expect(dbRes.rows[0].sender_name).toBe('Siti Aminah');

    const defaultTopicRes = await request(app).post('/api/contacts').send({
      senderName: 'Budi Santoso',
      senderContact: 'budi@example.com',
      message: 'Ingin menanyakan rincian seragam sekolah untuk tahun ajaran baru.'
    });

    expect(defaultTopicRes.status).toBe(201);
    expect(defaultTopicRes.body.data.topic).toBe('Lainnya');
  });

  it('POST /api/contacts returns 400 with field errors for missing senderName or short message', async () => {
    const res = await request(app).post('/api/contacts').send({
      senderContact: '0812',
      message: 'Singkat'
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'senderName', message: expect.any(String) }),
        expect.objectContaining({ field: 'senderContact', message: expect.any(String) }),
        expect.objectContaining({ field: 'message', message: expect.any(String) })
      ])
    );
  });

  it('POST /api/contacts enforces publicWriteRateLimiter with 429 on 4th request when enforced in test', async () => {
    for (let i = 0; i < 3; i += 1) {
      const okRes = await request(app)
        .post('/api/contacts')
        .set('X-Forwarded-For', '198.51.100.91')
        .set('x-test-enforce-rate-limit', '1')
        .send({
          senderName: `Pengirim ${i + 1}`,
          senderContact: '081234567890',
          message: 'Pesan pengujian pembatasan laju pengiriman publik.'
        });
      expect(okRes.status).toBe(201);
    }

    const blockedRes = await request(app)
      .post('/api/contacts')
      .set('X-Forwarded-For', '198.51.100.91')
      .set('x-test-enforce-rate-limit', '1')
      .send({
        senderName: 'Pengirim Keempat',
        senderContact: '081234567890',
        message: 'Pesan keempat ini seharusnya dibatasi oleh rate limiter.'
      });

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body).toEqual({
      success: false,
      message: expect.any(String)
    });
  });

  it('GET /api/admin/contacts rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/admin/contacts');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/admin/contacts returns pagination, meta.summary, status filter, safe search, and blocks SQLi', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    await query(
      `INSERT INTO contact_messages (sender_name, sender_contact, topic, message, status, created_at)
       VALUES
         ($1, $2, $3, $4, $5, NOW() - INTERVAL '3 hours'),
         ($6, $7, $8, $9, $10, NOW() - INTERVAL '2 hours'),
         ($11, $12, $13, $14, $15, NOW() - INTERVAL '1 hour'),
         ($16, $17, $18, $19, $20, NOW())`,
      [
        'Ibu Rina', '081111111111', 'Informasi PPDB', 'Tanya biaya masuk gelombang pertama 100% resmi.', 'belum_dibaca',
        'Pak Hendra', 'hendra@example.com', 'Kunjungan Sekolah', 'Ingin menjadwalkan kunjungan kelas hari Jumat.', 'sudah_dibaca',
        'Ibu Dewi', '083333333333', 'Kurikulum & Program', 'Apakah ada program tahfidz anak usia 5 tahun?', 'ditindaklanjuti',
        'Ibu Maya', '084444444444', 'Lainnya', 'Mohon info jam operasional tata usaha sekolah.', 'belum_dibaca'
      ]
    );

    const page1Res = await request(app)
      .get('/api/admin/contacts?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);

    expect(page1Res.status).toBe(200);
    expect(page1Res.body.success).toBe(true);
    expect(page1Res.body.data).toHaveLength(2);
    expect(page1Res.body.data[0].senderName).toBe('Ibu Maya');
    expect(page1Res.body.data[1].senderName).toBe('Ibu Dewi');
    expect(page1Res.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
      summary: {
        total: 4,
        belum_dibaca: 2,
        sudah_dibaca: 1,
        ditindaklanjuti: 1
      }
    });

    const filteredStatusRes = await request(app)
      .get('/api/admin/contacts?status=sudah_dibaca')
      .set('Authorization', `Bearer ${token}`);

    expect(filteredStatusRes.status).toBe(200);
    expect(filteredStatusRes.body.data).toHaveLength(1);
    expect(filteredStatusRes.body.data[0].senderName).toBe('Pak Hendra');
    expect(filteredStatusRes.body.meta.total).toBe(1);
    expect(filteredStatusRes.body.meta.totalPages).toBe(1);
    expect(filteredStatusRes.body.meta.summary).toEqual({
      total: 4,
      belum_dibaca: 2,
      sudah_dibaca: 1,
      ditindaklanjuti: 1
    });

    const searchRes = await request(app)
      .get('/api/admin/contacts')
      .query({ search: '100%' })
      .set('Authorization', `Bearer ${token}`);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].senderName).toBe('Ibu Rina');

    const sqliRes = await request(app)
      .get('/api/admin/contacts')
      .query({ search: "' OR '1'='1" })
      .set('Authorization', `Bearer ${token}`);

    expect(sqliRes.status).toBe(200);
    expect(sqliRes.body.data).toEqual([]);
    expect(sqliRes.body.meta.total).toBe(0);
    expect(sqliRes.body.meta.summary.total).toBe(4);
  });

  it('PATCH /api/admin/contacts/:id updates status and validates status, non-existent ID, and non-numeric ID', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const createRes = await request(app).post('/api/contacts').send({
      senderName: 'Wali Murid',
      senderContact: '085555555555',
      topic: 'Kunjungan Sekolah',
      message: 'Kami ingin berkunjung bersama anak pada hari Senin pagi.'
    });
    const contactId = createRes.body.data.id;

    const unauthRes = await request(app)
      .patch(`/api/admin/contacts/${contactId}`)
      .send({ status: 'sudah_dibaca' });
    expect(unauthRes.status).toBe(401);

    const updateRes = await request(app)
      .patch(`/api/admin/contacts/${contactId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'sudah_dibaca' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.data.id).toBe(contactId);
    expect(updateRes.body.data.status).toBe('sudah_dibaca');

    const invalidStatusRes = await request(app)
      .patch(`/api/admin/contacts/${contactId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'selesai_palsu' });
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidStatusRes.body.success).toBe(false);
    expect(Array.isArray(invalidStatusRes.body.errors)).toBe(true);

    const notFoundRes = await request(app)
      .patch('/api/admin/contacts/999999')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ditindaklanjuti' });
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.success).toBe(false);

    const nonNumericRes = await request(app)
      .patch('/api/admin/contacts/abc')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ditindaklanjuti' });
    expect(nonNumericRes.status).toBe(400);
    expect(nonNumericRes.body.success).toBe(false);
  });

  it('DELETE /api/admin/contacts/:id deletes message and subsequent PATCH returns 404', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const createRes = await request(app).post('/api/contacts').send({
      senderName: 'Calon Wali',
      senderContact: '087777777777',
      topic: 'Lainnya',
      message: 'Mohon konfirmasi batas akhir pendaftaran PPDB gelombang kedua.'
    });
    const contactId = createRes.body.data.id;

    const unauthRes = await request(app).delete(`/api/admin/contacts/${contactId}`);
    expect(unauthRes.status).toBe(401);

    const deleteRes = await request(app)
      .delete(`/api/admin/contacts/${contactId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
    expect(deleteRes.body.data).toEqual({ id: contactId });

    const patchAfterDeleteRes = await request(app)
      .patch(`/api/admin/contacts/${contactId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ditindaklanjuti' });
    expect(patchAfterDeleteRes.status).toBe(404);
    expect(patchAfterDeleteRes.body.success).toBe(false);

    const deleteAgainRes = await request(app)
      .delete(`/api/admin/contacts/${contactId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteAgainRes.status).toBe(404);
  });
});
