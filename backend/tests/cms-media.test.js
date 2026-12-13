const request = require('supertest');
const { app } = require('../src/app');
const { seedSiteContent } = require('../seeds/run-seed');
const {
  ensureTestDbReady,
  truncateAllTables,
  createTestAdmin,
  signTestToken,
  closePool
} = require('./helpers/db.helper');

// Minimal valid image headers/buffers matching magic bytes
const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82
]);
const VALID_WEBP = Buffer.from('RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x000123456789ab', 'binary');
const FAKE_PNG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf8');

describe('CMS Media Uploads & Site Content API', () => {
  let pool;
  let adminToken;

  beforeAll(async () => {
    pool = await ensureTestDbReady();
  });

  beforeEach(async () => {
    await truncateAllTables();
    const admin = await createTestAdmin();
    adminToken = signTestToken(admin);
  });

  afterAll(async () => {
    await closePool();
  });

  it('1. POST /api/admin/media enforces auth, size limit, and magic bytes, and GET /api/media/:id serves bytes with ETag/304', async () => {
    // Unauthenticated rejected
    const unauth = await request(app)
      .post('/api/admin/media')
      .attach('file', VALID_PNG, { filename: 'foto.png', contentType: 'image/png' });
    expect(unauth.status).toBe(401);

    // Fake SVG disguised as PNG rejected with 415
    const spoofed = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', FAKE_PNG, { filename: 'spoof.png', contentType: 'image/png' });
    expect(spoofed.status).toBe(415);

    // Oversized >2 MB rejected with 413
    const oversized = Buffer.concat([VALID_JPEG, Buffer.alloc(2 * 1024 * 1024 + 32, 0x41)]);
    const tooLarge = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', oversized, { filename: 'besar.jpg', contentType: 'image/jpeg' });
    expect(tooLarge.status).toBe(413);

    // Valid JPEG, PNG, WebP uploads succeed
    for (const sample of [
      { buf: VALID_JPEG, name: 'kegiatan.jpg', mime: 'image/jpeg' },
      { buf: VALID_PNG, name: 'kepsek.png', mime: 'image/png' },
      { buf: VALID_WEBP, name: 'galeri.webp', mime: 'image/webp' }
    ]) {
      const up = await request(app)
        .post('/api/admin/media')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', sample.buf, { filename: sample.name, contentType: sample.mime });

      expect(up.status).toBe(201);
      expect(up.body.data.mimeType).toBe(sample.mime);
      expect(up.body.data.url).toBe(`/api/media/${up.body.data.id}`);

      const getRes = await request(app).get(up.body.data.url);
      expect(getRes.status).toBe(200);
      expect(getRes.headers['content-type']).toContain(sample.mime);
      expect(getRes.headers['x-content-type-options']).toBe('nosniff');
      expect(getRes.headers['cache-control']).toContain('immutable');
      expect(getRes.headers.etag).toBeTruthy();
      expect(Buffer.compare(getRes.body, sample.buf)).toBe(0);

      const notMod = await request(app)
        .get(up.body.data.url)
        .set('If-None-Match', getRes.headers.etag);
      expect(notMod.status).toBe(304);
    }

    // Invalid UUID returns 400; missing UUID returns 404
    const badId = await request(app).get('/api/media/bukan-uuid');
    expect(badId.status).toBe(400);
    const missingId = await request(app).get('/api/media/00000000-0000-4000-8000-000000000000');
    expect(missingId.status).toBe(404);
  });

  it('2. seedSiteContent seeds 6 settings, 4 hero slides, 4 facilities, and 13 gallery items idempotently', async () => {
    const first = await seedSiteContent(pool);
    expect(first).toEqual({
      settingsInserted: 6,
      heroSlidesInserted: 4,
      facilitiesInserted: 4,
      galleryInserted: 13
    });

    const second = await seedSiteContent(pool);
    expect(second).toEqual({
      settingsInserted: 0,
      heroSlidesInserted: 0,
      facilitiesInserted: 0,
      galleryInserted: 0
    });

    const publicSite = await request(app).get('/api/site-content');
    expect(publicSite.status).toBe(200);
    expect(publicSite.headers['cache-control']).toBe('no-cache');
    expect(publicSite.body.data.heroSlides).toHaveLength(4);
    expect(publicSite.body.data.facilities).toHaveLength(4);
    expect(publicSite.body.data.homeActivities).toHaveLength(5);
    expect(publicSite.body.data.homeActivities[0].isHomeFeatured).toBe(true);
    expect(publicSite.body.data.hero.heading).toBe('Bisa, Hebat, Gembira, Siap Bersekolah');
    expect(publicSite.body.data.hallwayInfo).toBeTruthy();
    expect(publicSite.body.data.hallwayInfo.photoUrl).toBeNull();
    expect(Array.isArray(publicSite.body.data.hallwayInfo.rooms)).toBe(true);
    expect(publicSite.body.data.hallwayInfo.rooms.length).toBeGreaterThanOrEqual(4);
    expect(publicSite.body.data.achievements).toEqual([]);

    const publicGallery = await request(app).get('/api/gallery');
    expect(publicGallery.status).toBe(200);
    expect(publicGallery.body.data).toHaveLength(13);

    const keagamaanOnly = await request(app).get('/api/gallery?category=keagamaan');
    expect(keagamaanOnly.status).toBe(200);
    expect(keagamaanOnly.body.data.every((item) => item.category === 'keagamaan')).toBe(true);
  });

  it('3. Hero slides enforce minimum 1 active slide on PUT and DELETE, and auto-clean replaced media', async () => {
    const up1 = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_JPEG, { filename: 'hero1.jpg', contentType: 'image/jpeg' });
    const up2 = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_PNG, { filename: 'hero2.png', contentType: 'image/png' });

    const created = await request(app)
      .post('/api/admin/site-content/hero-slides')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ imageUrl: up1.body.data.url, altText: 'Slide Aktif Pertama', sortOrder: 1, isActive: true });
    expect(created.status).toBe(201);
    const slideId = created.body.data.id;

    // Referenced media cannot be manually deleted
    const delRef = await request(app)
      .delete(`/api/admin/media/${up1.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRef.status).toBe(409);

    // Cannot deactivate sole active slide
    const deactivateSole = await request(app)
      .put(`/api/admin/site-content/hero-slides/${slideId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateSole.status).toBe(400);

    // Cannot delete sole active slide
    const deleteSole = await request(app)
      .delete(`/api/admin/site-content/hero-slides/${slideId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteSole.status).toBe(400);

    // Add inactive slide, verify inactive slide CAN be deleted even when only 1 active slide exists
    const inactive = await request(app)
      .post('/api/admin/site-content/hero-slides')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ imageUrl: 'assets/images/hero/hero-main.jpg', altText: 'Slide Cadangan Nonaktif', sortOrder: 2, isActive: false });
    expect(inactive.status).toBe(201);

    const deleteInactive = await request(app)
      .delete(`/api/admin/site-content/hero-slides/${inactive.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteInactive.status).toBe(200);

    // Replace active slide image with up2 -> up1 should be auto-cleaned from media_assets
    const replaced = await request(app)
      .put(`/api/admin/site-content/hero-slides/${slideId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ imageUrl: up2.body.data.url });
    expect(replaced.status).toBe(200);

    const oldMediaCheck = await request(app).get(up1.body.data.url);
    expect(oldMediaCheck.status).toBe(404);
    const newMediaCheck = await request(app).get(up2.body.data.url);
    expect(newMediaCheck.status).toBe(200);
  });

  it('4. Principal greeting and facilities support photo upload, null reset, and orphan media cleanup', async () => {
    const upPrincipal = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_PNG, { filename: 'kepsek.png', contentType: 'image/png' });

    const savedPrincipal = await request(app)
      .put('/api/admin/site-content/principal')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        photoUrl: upPrincipal.body.data.url,
        photoAlt: 'Foto Ibu Siti Aminah',
        name: 'Ibu Siti Aminah, S.Pd.',
        role: 'Kepala Bustanul Athfal Aisyiyah Pacitan',
        heading: 'Mendidik dengan kasih sayang',
        salutation: "Assalamu'alaikum warahmatullahi wabarakatuh,",
        paragraphs: ['Paragraf pertama sambutan kepala sekolah.']
      });
    expect(savedPrincipal.status).toBe(200);
    expect(savedPrincipal.body.data.photoUrl).toBe(upPrincipal.body.data.url);

    // Remove principal photo -> media cleaned up automatically
    const clearedPrincipal = await request(app)
      .put('/api/admin/site-content/principal')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        photoUrl: null,
        name: 'Ibu Siti Aminah, S.Pd.',
        role: 'Kepala Sekolah',
        heading: 'Mendidik dengan kasih sayang',
        salutation: "Assalamu'alaikum warahmatullahi wabarakatuh,",
        paragraphs: ['Paragraf pertama sambutan kepala sekolah.']
      });
    expect(clearedPrincipal.status).toBe(200);
    expect(clearedPrincipal.body.data.photoUrl).toBeNull();
    expect((await request(app).get(upPrincipal.body.data.url)).status).toBe(404);

    // Facility CRUD + media cleanup on delete
    const upFac = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_WEBP, { filename: 'playground.webp', contentType: 'image/webp' });

    const facRes = await request(app)
      .post('/api/admin/site-content/facilities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Area Bermain Baru',
        description: 'Halaman luas ramah anak untuk permainan outdoor dan motorik kasar.',
        imageUrl: upFac.body.data.url,
        placeholderIcon: 'trees',
        sortOrder: 1,
        isActive: true
      });
    expect(facRes.status).toBe(201);

    const delFac = await request(app)
      .delete(`/api/admin/site-content/facilities/${facRes.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delFac.status).toBe(200);
    expect((await request(app).get(upFac.body.data.url)).status).toBe(404);
  });

  it('5. Gallery enforces max 5 homepage slots, single featured card, and inactive auto-unset', async () => {
    await seedSiteContent(pool);

    // Seed already has 5 active showOnHome items -> adding a 6th must fail with 400
    const sixth = await request(app)
      .post('/api/admin/site-content/gallery')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Lomba Mewarnai Anak',
        caption: 'Anak-anak mengikuti lomba mewarnai dengan penuh ceria.',
        category: 'kreativitas',
        imageUrl: 'assets/images/activities/kriya.jpg',
        showOnHome: true,
        isHomeFeatured: false,
        sortOrder: 20,
        isActive: true
      });
    expect(sixth.status).toBe(400);

    // Find one non-featured home item and unset showOnHome
    const adminCms = await request(app)
      .get('/api/admin/site-content')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminCms.status).toBe(200);
    expect(adminCms.body.data.meta.homeActivitiesCount).toBe(5);

    const nonFeaturedHome = adminCms.body.data.galleryItems.find(
      (i) => i.showOnHome && !i.isHomeFeatured
    );
    expect(nonFeaturedHome).toBeTruthy();

    // Deactivating it frees the homepage slot automatically
    const deactivate = await request(app)
      .put(`/api/admin/site-content/gallery/${nonFeaturedHome.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.showOnHome).toBe(false);

    // Now creating a new featured home gallery item succeeds and becomes #1 in homeActivities
    const newFeatured = await request(app)
      .post('/api/admin/site-content/gallery')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Pawai Muharram Ceria',
        caption: 'Anak-anak mengikuti pawai Tahun Baru Islam bersama guru dan orang tua.',
        category: 'keagamaan',
        imageUrl: 'assets/images/activities/manasik-haji.jpg',
        showOnHome: true,
        isHomeFeatured: true,
        homeBadge: 'Momen Spesial',
        sortOrder: 15,
        isActive: true
      });
    expect(newFeatured.status).toBe(201);
    expect(newFeatured.body.data.isHomeFeatured).toBe(true);

    const publicSite = await request(app).get('/api/site-content');
    expect(publicSite.body.data.homeActivities).toHaveLength(5);
    expect(publicSite.body.data.homeActivities[0].title).toBe('Pawai Muharram Ceria');
    expect(
      publicSite.body.data.homeActivities.filter((i) => i.isHomeFeatured)
    ).toHaveLength(1);

    // Custom gallery category (normalized slug) works and is filterable via GET /api/gallery
    const customCatItem = await request(app)
      .post('/api/admin/site-content/gallery')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Kunjungan Edukasi Kebun Buah',
        caption: 'Anak-anak belajar mengenal buah-buahan langsung saat outing class.',
        category: 'Outing Class',
        imageUrl: 'assets/images/activities/berkebun.jpg',
        showOnHome: false,
        isHomeFeatured: false,
        sortOrder: 30,
        isActive: true
      });
    expect(customCatItem.status).toBe(201);
    expect(customCatItem.body.data.category).toBe('outing-class');

    const filteredCustom = await request(app).get('/api/gallery?category=outing-class');
    expect(filteredCustom.status).toBe(200);
    expect(filteredCustom.body.data).toHaveLength(1);
    expect(filteredCustom.body.data[0].title).toBe('Kunjungan Edukasi Kebun Buah');
  });

  it('6. News accepts uploaded /api/media/:id images and auto-cleans media on delete', async () => {
    const up = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_JPEG, { filename: 'berita-parenting.jpg', contentType: 'image/jpeg' });
    expect(up.status).toBe(201);

    const createdNews = await request(app)
      .post('/api/admin/news')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Kegiatan Parenting Class Semester Genap',
        category: 'Parenting',
        excerpt: 'Orang tua dan guru berdiskusi bersama mengenai pola asuh ramah anak.',
        paragraphs: ['Sesi parenting class berjalan hangat dan penuh antusiasme wali murid.'],
        imageUrl: up.body.data.url,
        imageAlt: 'Dokumentasi parenting class sekolah',
        isPublished: true,
        isFeatured: false
      });
    expect(createdNews.status).toBe(201);
    expect(createdNews.body.data.imageUrl).toBe(up.body.data.url);

    // Media is referenced -> manual delete returns 409
    const delBlocked = await request(app)
      .delete(`/api/admin/media/${up.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBlocked.status).toBe(409);

    // Deleting news article auto-cleans the media asset
    const delNews = await request(app)
      .delete(`/api/admin/news/${createdNews.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delNews.status).toBe(200);

    const mediaGone = await request(app).get(up.body.data.url);
    expect(mediaGone.status).toBe(404);
  });

  it('7. Hallway info supports photo upload, room updates, null reset, and orphan media cleanup', async () => {
    const upHallway = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_JPEG, { filename: 'lorong-sekolah.jpg', contentType: 'image/jpeg' });
    expect(upHallway.status).toBe(201);

    const saved = await request(app)
      .put('/api/admin/site-content/hallway')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Lorong & Ruangan Belajar',
        subtitle: 'Lorong utama yang bersih, terang, dan ramah anak menghubungkan seluruh ruang kelas.',
        photoUrl: upHallway.body.data.url,
        photoAlt: 'Foto asli lorong BA Aisyiyah Pacitan',
        rooms: [
          {
            name: 'Ruang Kelas Kelompok A',
            tag: 'Usia 4-5 Tahun',
            description: 'Ruang kelas nyaman dengan rak alat permainan edukatif.'
          },
          {
            name: 'Mushola Mini',
            tag: 'Program Religius',
            description: 'Tempat praktik wudhu dan shalat dhuha berjamaah.'
          }
        ]
      });
    expect(saved.status).toBe(200);
    expect(saved.body.data.photoUrl).toBe(upHallway.body.data.url);
    expect(saved.body.data.rooms).toHaveLength(2);

    const publicSite = await request(app).get('/api/site-content');
    expect(publicSite.status).toBe(200);
    expect(publicSite.body.data.hallwayInfo.photoUrl).toBe(upHallway.body.data.url);
    expect(publicSite.body.data.hallwayInfo.rooms).toHaveLength(2);

    const delBlocked = await request(app)
      .delete(`/api/admin/media/${upHallway.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBlocked.status).toBe(409);

    const cleared = await request(app)
      .put('/api/admin/site-content/hallway')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Lorong & Ruangan Belajar',
        subtitle: 'Lorong utama yang bersih, terang, dan ramah anak menghubungkan seluruh ruang kelas.',
        photoUrl: null,
        rooms: [
          {
            name: 'Ruang Kelas Kelompok A',
            tag: 'Usia 4-5 Tahun',
            description: 'Ruang kelas nyaman dengan rak alat permainan edukatif.'
          }
        ]
      });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.photoUrl).toBeNull();
    expect((await request(app).get(upHallway.body.data.url)).status).toBe(404);
  });

  it('8. School achievements support CRUD, active filtering on GET /api/achievements, and orphan media cleanup', async () => {
    const emptyPublic = await request(app).get('/api/achievements');
    expect(emptyPublic.status).toBe(200);
    expect(emptyPublic.body.data).toEqual([]);

    const upAch = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_PNG, { filename: 'piala-tahfidz.png', contentType: 'image/png' });
    expect(upAch.status).toBe(201);

    const created = await request(app)
      .post('/api/admin/site-content/achievements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Juara 1 Lomba Hafalan Surat Pendek Tingkat Kecamatan',
        description: 'Ananda perwakilan sekolah meraih juara pertama pada lomba hafalan surat pendek PAUD.',
        achievementYear: '2026',
        category: 'Keagamaan',
        imageUrl: upAch.body.data.url,
        imageAlt: 'Dokumentasi penyerahan piala lomba hafalan',
        sortOrder: 1,
        isActive: true
      });
    expect(created.status).toBe(201);
    const achId = created.body.data.id;

    const draftAch = await request(app)
      .post('/api/admin/site-content/achievements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Arsip Prestasi Nonaktif',
        description: 'Item nonaktif tidak boleh tampil di halaman publik prestasi.',
        achievementYear: '2025',
        category: 'Seni & Kreativitas',
        imageUrl: null,
        sortOrder: 2,
        isActive: false
      });
    expect(draftAch.status).toBe(201);

    const publicList = await request(app).get('/api/achievements');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data).toHaveLength(1);
    expect(publicList.body.data[0].title).toBe('Juara 1 Lomba Hafalan Surat Pendek Tingkat Kecamatan');
    expect(publicList.body.data[0].achievementYear).toBe('2026');

    const delBlocked = await request(app)
      .delete(`/api/admin/media/${upAch.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBlocked.status).toBe(409);

    const updated = await request(app)
      .put(`/api/admin/site-content/achievements/${achId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Juara 1 Lomba Tahfidz PAUD Pacitan',
        achievementYear: '2026'
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.title).toBe('Juara 1 Lomba Tahfidz PAUD Pacitan');

    const deleted = await request(app)
      .delete(`/api/admin/site-content/achievements/${achId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);
    expect((await request(app).get(upAch.body.data.url)).status).toBe(404);
  });

  it('9. About School supports 2 photo uploads, ref-count protection, and auto-cleanup on replace', async () => {
    const up1 = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_JPEG, { filename: 'about-1-new.jpg', contentType: 'image/jpeg' });
    const up2 = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_PNG, { filename: 'about-2-new.png', contentType: 'image/png' });
    expect(up1.status).toBe(201);
    expect(up2.status).toBe(201);

    const saved = await request(app)
      .put('/api/admin/site-content/about')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heading: 'Rumah belajar penuh kasih untuk putra-putri Anda',
        description: 'Lingkungan belajar Islami yang menyenangkan dengan pendampingan guru berpengalaman.',
        primaryPhotoUrl: up1.body.data.url,
        primaryPhotoAlt: 'Kegiatan bercerita di kelas',
        secondaryPhotoUrl: up2.body.data.url,
        secondaryPhotoAlt: 'Kegiatan doa pagi bersama',
        highlights: [
          { title: 'Islami', description: 'Pembiasaan doa harian dan akhlak mulia setiap pagi.' },
          { title: 'Ceria', description: 'Belajar melalui bermain kreatif tanpa tekanan.' },
          { title: 'Mandiri', description: 'Melatih kemandirian dan rasa percaya diri anak.' }
        ],
        ctaLabel: 'Kenali Profil Sekolah'
      });
    expect(saved.status).toBe(200);
    expect(saved.body.data.primaryPhotoUrl).toBe(up1.body.data.url);
    expect(saved.body.data.secondaryPhotoUrl).toBe(up2.body.data.url);

    // Both uploaded images are protected from manual deletion
    const del1Blocked = await request(app)
      .delete(`/api/admin/media/${up1.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const del2Blocked = await request(app)
      .delete(`/api/admin/media/${up2.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del1Blocked.status).toBe(409);
    expect(del2Blocked.status).toBe(409);

    const publicSite = await request(app).get('/api/site-content');
    expect(publicSite.status).toBe(200);
    expect(publicSite.body.data.aboutSchool.heading).toBe('Rumah belajar penuh kasih untuk putra-putri Anda');
    expect(publicSite.body.data.aboutSchool.primaryPhotoUrl).toBe(up1.body.data.url);
    expect(publicSite.body.data.aboutSchool.secondaryPhotoUrl).toBe(up2.body.data.url);

    // Replacing photo 1 cleans up old photo 1 while keeping photo 2 intact
    const replaced = await request(app)
      .put('/api/admin/site-content/about')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heading: 'Rumah belajar penuh kasih untuk putra-putri Anda',
        description: 'Lingkungan belajar Islami yang menyenangkan dengan pendampingan guru berpengalaman.',
        primaryPhotoUrl: 'assets/images/hero/about-1.jpg',
        secondaryPhotoUrl: up2.body.data.url,
        highlights: [
          { title: 'Islami', description: 'Pembiasaan doa harian dan akhlak mulia setiap pagi.' }
        ]
      });
    expect(replaced.status).toBe(200);
    expect((await request(app).get(up1.body.data.url)).status).toBe(404);
    expect((await request(app).get(up2.body.data.url)).status).toBe(200);
  });

  it('10. Featured Programs supports dynamic program cards, photo upload, and media cleanup', async () => {
    const upProg = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_JPEG, { filename: 'program-sains-baru.jpg', contentType: 'image/jpeg' });
    expect(upProg.status).toBe(201);

    const saved = await request(app)
      .put('/api/admin/site-content/featured-programs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heading: 'Program Unggulan BA Aisyiyah Pacitan',
        subtitle: 'Memadukan sains, nilai religius, dan kreativitas anak usia dini.',
        programs: [
          {
            badge: 'A. Program Sains',
            title: 'Program Sains Cilik',
            tagline: 'Eksplorasi & Percobaan Sederhana',
            imageUrl: upProg.body.data.url,
            imageAlt: 'Kegiatan sains anak',
            points: ['Mengenalkan sains lewat eksperimen sederhana yang aman.'],
            footerTag: 'Eksplorasi Alam',
            theme: 'sage'
          },
          {
            badge: 'B. Program Religius',
            title: 'Program Religius',
            tagline: 'Akhlak Mulia & Ibadah Harian',
            imageUrl: 'assets/images/hero/about-2.jpg',
            imageAlt: 'Kegiatan doa harian',
            points: ['Membiasakan doa harian dan shalat dhuha berjamaah.'],
            footerTag: 'Karakter Islami',
            theme: 'peach'
          }
        ]
      });
    expect(saved.status).toBe(200);
    expect(saved.body.data.programs).toHaveLength(2);
    expect(saved.body.data.programs[0].imageUrl).toBe(upProg.body.data.url);

    const delBlocked = await request(app)
      .delete(`/api/admin/media/${upProg.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBlocked.status).toBe(409);

    const publicSite = await request(app).get('/api/site-content');
    expect(publicSite.status).toBe(200);
    expect(publicSite.body.data.featuredPrograms.heading).toBe('Program Unggulan BA Aisyiyah Pacitan');
    expect(publicSite.body.data.featuredPrograms.programs[0].title).toBe('Program Sains Cilik');

    // Replace photo -> old uploaded photo auto-cleaned
    const updated = await request(app)
      .put('/api/admin/site-content/featured-programs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heading: 'Program Unggulan BA Aisyiyah Pacitan',
        subtitle: 'Memadukan sains, nilai religius, dan kreativitas anak usia dini.',
        programs: [
          {
            badge: 'A. Program Sains',
            title: 'Program Sains Cilik',
            tagline: 'Eksplorasi & Percobaan Sederhana',
            imageUrl: 'assets/images/activities/berkebun.jpg',
            points: ['Mengenalkan sains lewat eksperimen sederhana yang aman.'],
            footerTag: 'Eksplorasi Alam',
            theme: 'sage'
          }
        ]
      });
    expect(updated.status).toBe(200);
    expect((await request(app).get(upProg.body.data.url)).status).toBe(404);
  });

  it('11. Teachers Team supports teacher portrait upload, ref-count protection, and auto-cleanup', async () => {
    const upTeacher = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', VALID_JPEG, { filename: 'guru-a1.jpg', contentType: 'image/jpeg' });
    expect(upTeacher.status).toBe(201);

    const saved = await request(app)
      .put('/api/admin/site-content/teachers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heading: 'Tim Tenaga Pendidik',
        subtitle: 'Para pendidik berpengalaman dan penuh kasih sayang.',
        teachers: [
          {
            name: 'Ibu Siti Aminah, S.Pd',
            role: 'Wali Kelas Kelompok A1',
            description: 'Pendampingan adaptasi dini, kemandirian, dan bermain sensori.',
            photoUrl: upTeacher.body.data.url,
            photoAlt: 'Foto Ibu Siti Aminah'
          }
        ]
      });
    expect(saved.status).toBe(200);
    expect(saved.body.data.teachers).toHaveLength(1);
    expect(saved.body.data.teachers[0].photoUrl).toBe(upTeacher.body.data.url);

    const delBlocked = await request(app)
      .delete(`/api/admin/media/${upTeacher.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBlocked.status).toBe(409);

    const publicSite = await request(app).get('/api/site-content');
    expect(publicSite.status).toBe(200);
    expect(publicSite.body.data.teachersTeam.teachers[0].name).toBe('Ibu Siti Aminah, S.Pd');

    const cleared = await request(app)
      .put('/api/admin/site-content/teachers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heading: 'Tim Tenaga Pendidik',
        subtitle: 'Para pendidik berpengalaman dan penuh kasih sayang.',
        teachers: [
          {
            name: 'Ibu Siti Aminah, S.Pd',
            role: 'Wali Kelas Kelompok A1',
            description: 'Pendampingan adaptasi dini, kemandirian, dan bermain sensori.',
            photoUrl: null
          }
        ]
      });
    expect(cleared.status).toBe(200);
    expect((await request(app).get(upTeacher.body.data.url)).status).toBe(404);
  });
});
