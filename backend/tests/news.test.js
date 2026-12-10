const request = require('supertest');
const { query } = require('../src/config/database');
const { app } = require('../src/app');
const { seedNewsArticles } = require('../seeds/run-seed');
const {
  ensureTestDbReady,
  truncateAllTables,
  createTestAdmin,
  signTestToken,
  closePool
} = require('./helpers/db.helper');

describe('News Articles Public API & Admin CRUD', () => {
  beforeAll(async () => {
    await ensureTestDbReady();
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterAll(async () => {
    await closePool();
  });

  it('GET /api/news returns only published articles with pagination, category, safe search, SQLi protection, and includeFeatured fallback', async () => {
    await seedNewsArticles({ query });

    await query(
      `INSERT INTO news_articles (
        slug, title, category, chip_class, excerpt, paragraphs,
        image_url, image_alt, is_featured, is_published, published_date, author_name
      ) VALUES ($1, $2, $3, $4, $5, $6::text[], $7, $8, $9, $10, $11::date, $12)`,
      [
        'draf-internal-belum-terbit',
        'Draf Internal 100% Rahasia Sekolah',
        'Pengumuman',
        'chip-sun',
        'Artikel draf ini tidak boleh muncul di API publik sama sekali.',
        ['Paragraf draf internal yang masih disusun oleh admin sekolah.'],
        null,
        '',
        false,
        false,
        '2026-12-01',
        'Tata Usaha'
      ]
    );

    const page1Res = await request(app).get('/api/news?page=1&limit=4');
    expect(page1Res.status).toBe(200);
    expect(page1Res.body.success).toBe(true);
    expect(page1Res.body.data).toHaveLength(4);
    expect(page1Res.body.meta).toEqual({
      page: 1,
      limit: 4,
      total: 9,
      totalPages: 3
    });
    expect(page1Res.body.meta.featured).toBeUndefined();
    expect(page1Res.body.data.every((item) => item.isPublished === true)).toBe(true);
    expect(
      page1Res.body.data.every(
        (item) => item.authorId === undefined && !Object.prototype.hasOwnProperty.call(item, 'authorId')
      )
    ).toBe(true);
    expect(page1Res.body.data[0].slug).toBe('peringatan-hari-guru-nasional-2026');
    expect(page1Res.body.data[0].publishedDate).toBe('2026-11-25');

    const featuredRes = await request(app).get('/api/news?page=1&limit=4&includeFeatured=true');
    expect(featuredRes.status).toBe(200);
    expect(featuredRes.body.meta.featured).toMatchObject({
      slug: 'peringatan-hari-guru-nasional-2026',
      isFeatured: true,
      isPublished: true,
      publishedDate: '2026-11-25'
    });
    expect(featuredRes.body.meta.featured.authorId).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(featuredRes.body.meta.featured, 'authorId')).toBe(false);

    const catRes = await request(app).get('/api/news').query({ category: 'Kegiatan', limit: 10 });
    expect(catRes.status).toBe(200);
    expect(catRes.body.data).toHaveLength(4);
    expect(catRes.body.data.every((item) => item.category === 'Kegiatan')).toBe(true);

    const allCatRes = await request(app).get('/api/news').query({ category: 'Semua', limit: 20 });
    expect(allCatRes.status).toBe(200);
    expect(allCatRes.body.data).toHaveLength(9);

    const searchRes = await request(app).get('/api/news').query({ search: 'Manasik' });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].slug).toBe('praktik-manasik-haji-cilik-pacitan');

    const draftHiddenSearch = await request(app).get('/api/news').query({ search: '100%' });
    expect(draftHiddenSearch.status).toBe(200);
    expect(draftHiddenSearch.body.data).toEqual([]);
    expect(draftHiddenSearch.body.meta.total).toBe(0);

    const sqliRes = await request(app).get('/api/news').query({ search: "' OR '1'='1" });
    expect(sqliRes.status).toBe(200);
    expect(sqliRes.body.data).toEqual([]);
    expect(sqliRes.body.meta.total).toBe(0);

    await query("UPDATE news_articles SET is_featured = false WHERE slug = 'peringatan-hari-guru-nasional-2026'");
    await query("UPDATE news_articles SET is_featured = true WHERE slug = 'draf-internal-belum-terbit'");
    const fallbackRes = await request(app).get('/api/news?includeFeatured=true');
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.meta.featured.slug).toBe('peringatan-hari-guru-nasional-2026');
    expect(fallbackRes.body.meta.featured.isPublished).toBe(true);
  });

  it('GET /api/news?includeFeatured=true returns null featured when no published articles exist', async () => {
    const res = await request(app).get('/api/news?includeFeatured=true');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta).toEqual({
      page: 1,
      limit: 4,
      total: 0,
      totalPages: 0,
      featured: null
    });
  });

  it('GET /api/news/:slug returns published article and up to 3 related published articles, while draft slug returns 404', async () => {
    await seedNewsArticles({ query });

    await query(
      `INSERT INTO news_articles (
        slug, title, category, chip_class, excerpt, paragraphs,
        is_featured, is_published, published_date, author_name
      ) VALUES ($1, $2, $3, $4, $5, $6::text[], $7, $8, $9::date, $10)`,
      [
        'artikel-draf-tersembunyi',
        'Artikel Draf Tersembunyi Terbaru',
        'Kegiatan',
        'chip-sage',
        'Draf ini terbaru tetapi belum diterbitkan oleh admin sekolah.',
        ['Konten draf terbaru yang tidak boleh muncul di artikel terkait.'],
        false,
        false,
        '2026-12-03',
        'Admin Sekolah'
      ]
    );

    const detailRes = await request(app).get('/api/news/peringatan-hari-guru-nasional-2026');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.success).toBe(true);
    expect(detailRes.body.data.article).toMatchObject({
      slug: 'peringatan-hari-guru-nasional-2026',
      title: 'Peringatan Hari Guru Nasional 2026',
      category: 'Kegiatan',
      chipClass: 'chip-sage',
      publishedDate: '2026-11-25',
      isFeatured: true,
      isPublished: true
    });
    expect(Array.isArray(detailRes.body.data.article.paragraphs)).toBe(true);
    expect(detailRes.body.data.article.authorId).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(detailRes.body.data.article, 'authorId')).toBe(false);
    expect(detailRes.body.data.related).toHaveLength(3);
    expect(
      detailRes.body.data.related.every(
        (rel) =>
          rel.slug !== 'peringatan-hari-guru-nasional-2026' &&
          rel.slug !== 'artikel-draf-tersembunyi' &&
          rel.isPublished === true &&
          rel.authorId === undefined &&
          !Object.prototype.hasOwnProperty.call(rel, 'authorId')
      )
    ).toBe(true);
    expect(detailRes.body.data.related.map((r) => r.slug)).toEqual([
      'ppdb-tahun-ajaran-2027-2028-segera-dibuka',
      'parenting-class-mendampingi-anak-belajar-di-rumah',
      'praktik-manasik-haji-cilik-pacitan'
    ]);

    const draftRes = await request(app).get('/api/news/artikel-draf-tersembunyi');
    expect(draftRes.status).toBe(404);
    expect(draftRes.body.success).toBe(false);

    const missingRes = await request(app).get('/api/news/artikel-tidak-pernah-ada');
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.success).toBe(false);
  });

  it('POST /api/admin/news rejects unauthenticated request with 401', async () => {
    const res = await request(app).post('/api/admin/news').send({
      title: 'Kegiatan Tanpa Autentikasi',
      category: 'Kegiatan',
      excerpt: 'Ringkasan artikel kegiatan sekolah untuk pengujian auth.',
      paragraphs: ['Paragraf pertama artikel untuk pengujian autentikasi admin.']
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/admin/news creates article, auto-generates -2 slug on duplicate title, rejects duplicate custom slug with 409, and atomically switches isFeatured', async () => {
    const admin = await createTestAdmin({ fullName: 'Siti Admin TU' });
    const token = signTestToken(admin);

    const firstRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Kunjungan Edukasi Perpustakaan Daerah',
        category: 'Kegiatan',
        excerpt: 'Siswa Kelompok B berkunjung ke perpustakaan daerah untuk mengenal budaya baca.',
        paragraphs: [
          'Anak-anak terlihat antusias memilih buku cerita bergambar bersama guru pendamping.',
          'Kegiatan ditutup dengan sesi mendongeng di ruang baca anak.'
        ],
        imageUrl: 'assets/images/news/perpustakaan.jpg',
        imageAlt: 'Siswa membaca buku bersama di perpustakaan daerah',
        isFeatured: true,
        isPublished: true,
        publishedDate: '2026-12-01'
      });

    expect(firstRes.status).toBe(201);
    expect(firstRes.body.success).toBe(true);
    expect(firstRes.body.data).toMatchObject({
      id: expect.any(Number),
      slug: 'kunjungan-edukasi-perpustakaan-daerah',
      title: 'Kunjungan Edukasi Perpustakaan Daerah',
      category: 'Kegiatan',
      chipClass: 'chip-sage',
      imageUrl: 'assets/images/news/perpustakaan.jpg',
      isFeatured: true,
      isPublished: true,
      publishedDate: '2026-12-01',
      authorName: 'Siti Admin TU',
      authorId: admin.id
    });

    const secondRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Kunjungan Edukasi Perpustakaan Daerah',
        category: 'Prestasi',
        excerpt: 'Dokumentasi lanjutan kunjungan perpustakaan daerah bersama kelompok bermain.',
        paragraphs: ['Peserta didik berlatih mengembalikan buku ke rak dengan tertib.'],
        imageUrl: 'https://cdn.example.com/foto-kunjungan.jpg',
        isFeatured: true,
        isPublished: true,
        publishedDate: '2026-12-02',
        authorName: 'Tim Humas Sekolah'
      });

    expect(secondRes.status).toBe(201);
    expect(secondRes.body.data.slug).toBe('kunjungan-edukasi-perpustakaan-daerah-2');
    expect(secondRes.body.data.chipClass).toBe('chip-sun');
    expect(secondRes.body.data.isFeatured).toBe(true);
    expect(secondRes.body.data.authorName).toBe('Tim Humas Sekolah');

    const featuredRows = await query('SELECT id, is_featured FROM news_articles ORDER BY id ASC');
    expect(featuredRows.rows).toHaveLength(2);
    expect(featuredRows.rows[0].is_featured).toBe(false);
    expect(featuredRows.rows[1].is_featured).toBe(true);

    const thirdRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Kunjungan Edukasi Perpustakaan Daerah',
        category: 'Pengumuman',
        excerpt: 'Artikel ketiga dengan judul identik untuk uji suffix slug -3.',
        paragraphs: ['Slug otomatis harus berlanjut ke akhiran -3 saat -2 sudah terpakai.'],
        imageUrl: '/assets/images/news/perpustakaan-3.jpg'
      });

    expect(thirdRes.status).toBe(201);
    expect(thirdRes.body.data.slug).toBe('kunjungan-edukasi-perpustakaan-daerah-3');
    expect(thirdRes.body.data.chipClass).toBe('chip-sun');

    const dupSlugRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Judul Berbeda Tetapi Slug Sama',
        slug: 'kunjungan-edukasi-perpustakaan-daerah',
        category: 'Pengumuman',
        excerpt: 'Pengumuman uji bentrokan slug kustom pada pembuatan artikel.',
        paragraphs: ['Harus ditolak dengan status 409 Conflict karena slug sudah terpakai.'],
        isFeatured: true
      });

    expect(dupSlugRes.status).toBe(409);
    expect(dupSlugRes.body.success).toBe(false);

    const stillFeatured = await query('SELECT id, is_featured FROM news_articles WHERE is_featured = true');
    expect(stillFeatured.rows).toHaveLength(1);
    expect(Number(stillFeatured.rows[0].id)).toBe(secondRes.body.data.id);

    const publicAfterCreate = await request(app).get('/api/news?includeFeatured=true');
    expect(publicAfterCreate.status).toBe(200);
    expect(publicAfterCreate.body.data.every((item) => item.authorId === undefined)).toBe(true);
    expect(publicAfterCreate.body.meta.featured.authorId).toBeUndefined();

    const publicSlugAfterCreate = await request(app).get(`/api/news/${firstRes.body.data.slug}`);
    expect(publicSlugAfterCreate.status).toBe(200);
    expect(publicSlugAfterCreate.body.data.article.authorId).toBeUndefined();
    expect(publicSlugAfterCreate.body.data.related.every((item) => item.authorId === undefined)).toBe(true);
  });

  it('Review Focus #3: rejects dangerous imageUrl schemes (javascript:, data:, vbscript:) and invalid publishedDate with 400', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const basePayload = {
      title: 'Uji Validasi Keamanan URL Gambar',
      category: 'Pengumuman',
      excerpt: 'Pengujian validasi skema URL gambar agar aman dari serangan XSS.',
      paragraphs: ['Paragraf artikel pengujian validasi imageUrl pada backend.']
    };

    const jsUrlRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...basePayload, imageUrl: 'javascript:alert(1)' });
    expect(jsUrlRes.status).toBe(400);
    expect(jsUrlRes.body.success).toBe(false);
    expect(jsUrlRes.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'imageUrl' })])
    );

    const dataUrlRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...basePayload, imageUrl: 'data:text/html,<script>alert(1)</script>' });
    expect(dataUrlRes.status).toBe(400);
    expect(dataUrlRes.body.success).toBe(false);
    expect(dataUrlRes.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'imageUrl' })])
    );

    const vbsUrlRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...basePayload, imageUrl: '  vbscript:msgbox(1)  ' });
    expect(vbsUrlRes.status).toBe(400);

    const badDateRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...basePayload, publishedDate: '2026-02-30' });
    expect(badDateRes.status).toBe(400);
    expect(badDateRes.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'publishedDate' })])
    );
  });

  it('GET /api/admin/news returns published and draft articles and filters by status=draft and search', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const unauthRes = await request(app).get('/api/admin/news');
    expect(unauthRes.status).toBe(401);

    await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Artikel Terbit Pertama',
        category: 'Kegiatan',
        excerpt: 'Artikel terbit untuk uji daftar admin berita.',
        paragraphs: ['Isi artikel terbit pertama.'],
        isPublished: true
      });

    await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Artikel Draf Kedua',
        category: 'Parenting',
        excerpt: 'Artikel draf untuk uji filter status draft di admin.',
        paragraphs: ['Isi artikel draf kedua.'],
        isPublished: false
      });

    const allRes = await request(app)
      .get('/api/admin/news')
      .set('Authorization', `Bearer ${token}`);
    expect(allRes.status).toBe(200);
    expect(allRes.body.data).toHaveLength(2);
    expect(allRes.body.meta).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1
    });

    const draftRes = await request(app)
      .get('/api/admin/news?status=draft')
      .set('Authorization', `Bearer ${token}`);
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.data).toHaveLength(1);
    expect(draftRes.body.data[0].title).toBe('Artikel Draf Kedua');
    expect(draftRes.body.data[0].isPublished).toBe(false);

    const sqliRes = await request(app)
      .get('/api/admin/news')
      .query({ search: "' OR '1'='1" })
      .set('Authorization', `Bearer ${token}`);
    expect(sqliRes.status).toBe(200);
    expect(sqliRes.body.data).toEqual([]);
  });

  it('PUT /api/admin/news/:id updates fields and isFeatured atomically, returns 404 on missing ID and 409 on duplicate slug', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const art1 = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Artikel Pertama Unggulan',
        category: 'Kegiatan',
        excerpt: 'Ringkasan artikel pertama untuk uji pembaruan admin.',
        paragraphs: ['Paragraf awal artikel pertama.'],
        isFeatured: true,
        isPublished: true,
        publishedDate: '2026-11-15'
      });

    const art2 = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Artikel Kedua Biasa',
        category: 'Parenting',
        excerpt: 'Ringkasan artikel kedua untuk uji pembaruan admin.',
        paragraphs: ['Paragraf awal artikel kedua.'],
        isFeatured: false,
        isPublished: false,
        publishedDate: '2026-11-16'
      });

    const id1 = art1.body.data.id;
    const id2 = art2.body.data.id;

    const unauthRes = await request(app)
      .put(`/api/admin/news/${id2}`)
      .send({ title: 'Gagal Tanpa Token' });
    expect(unauthRes.status).toBe(401);

    const updateRes = await request(app)
      .put(`/api/admin/news/${id2}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Artikel Kedua Diperbarui dan Terbit',
        paragraphs: ['Paragraf baru pertama.', 'Paragraf baru kedua.'],
        isPublished: true,
        isFeatured: true
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.data).toMatchObject({
      id: id2,
      title: 'Artikel Kedua Diperbarui dan Terbit',
      category: 'Parenting',
      chipClass: 'chip-peach',
      paragraphs: ['Paragraf baru pertama.', 'Paragraf baru kedua.'],
      isPublished: true,
      isFeatured: true,
      publishedDate: '2026-11-16'
    });

    const dbCheck = await query('SELECT id, is_featured FROM news_articles ORDER BY id ASC');
    expect(dbCheck.rows[0].is_featured).toBe(false);
    expect(dbCheck.rows[1].is_featured).toBe(true);

    const conflictSlugRes = await request(app)
      .put(`/api/admin/news/${id2}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ slug: art1.body.data.slug });
    expect(conflictSlugRes.status).toBe(409);

    const sameSlugClearImageRes = await request(app)
      .put(`/api/admin/news/${id2}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ slug: art2.body.data.slug, imageUrl: '' });
    expect(sameSlugClearImageRes.status).toBe(200);
    expect(sameSlugClearImageRes.body.data.imageUrl).toBeNull();

    const emptyBodyRes = await request(app)
      .put(`/api/admin/news/${id2}`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(emptyBodyRes.status).toBe(400);

    const xssImageRes = await request(app)
      .put(`/api/admin/news/${id2}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ imageUrl: 'javascript:alert(1)' });
    expect(xssImageRes.status).toBe(400);

    const nonNumericIdRes = await request(app)
      .put('/api/admin/news/abc')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Judul Uji ID Tidak Valid' });
    expect(nonNumericIdRes.status).toBe(400);

    const notFoundRes = await request(app)
      .put('/api/admin/news/999999')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Judul Untuk ID Tidak Ada' });
    expect(notFoundRes.status).toBe(404);
  });

  it('DELETE /api/admin/news/:id removes article and subsequent public/admin lookups return 404', async () => {
    const admin = await createTestAdmin();
    const token = signTestToken(admin);

    const createdRes = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Artikel Yang Akan Dihapus',
        category: 'Pengumuman',
        excerpt: 'Ringkasan artikel yang akan dihapus oleh admin.',
        paragraphs: ['Paragraf artikel untuk uji penghapusan.'],
        isPublished: true
      });

    const articleId = createdRes.body.data.id;
    const articleSlug = createdRes.body.data.slug;

    const unauthRes = await request(app).delete(`/api/admin/news/${articleId}`);
    expect(unauthRes.status).toBe(401);

    const deleteRes = await request(app)
      .delete(`/api/admin/news/${articleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
    expect(deleteRes.body.data).toEqual({ id: articleId });

    const publicAfterDelete = await request(app).get(`/api/news/${articleSlug}`);
    expect(publicAfterDelete.status).toBe(404);

    const deleteAgain = await request(app)
      .delete(`/api/admin/news/${articleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteAgain.status).toBe(404);
  });
});
