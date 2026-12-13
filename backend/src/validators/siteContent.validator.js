const { z } = require('zod');

const GALLERY_CATEGORIES = [
  'keagamaan',
  'belajar',
  'kreativitas',
  'fasilitas',
  'kegiatan',
  'ekstrakurikuler',
  'prestasi',
  'parenting'
];
const PUBLIC_GALLERY_CATEGORIES = ['semua', ...GALLERY_CATEGORIES];
const CATEGORY_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_PLACEHOLDER_ICONS = ['trees', 'school', 'book-open', 'sparkles', 'building-2', 'sun', 'heart'];

function normalizeCategorySlug(val) {
  if (typeof val !== 'string') return val;
  const slug = val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return slug;
}

const galleryCategorySchema = z.preprocess(
  normalizeCategorySlug,
  z
    .string({
      required_error: 'Kategori foto wajib diisi.',
      invalid_type_error: 'Kategori foto harus berupa teks.'
    })
    .min(2, 'Kategori foto minimal 2 karakter.')
    .max(50, 'Kategori foto maksimal 50 karakter.')
    .regex(CATEGORY_SLUG_REGEX, 'Kategori hanya boleh berisi huruf, angka, spasi, atau tanda hubung.')
    .refine((val) => val !== 'semua' && val !== 'home', 'Nama kategori tersebut dicadangkan oleh sistem.')
);

const SAFE_IMAGE_URL_REGEX =
  /^(https?:\/\/|assets\/images\/|\/assets\/images\/|\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$)/i;

function normalizeNullableString(val) {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  }
  return val;
}

function emptyToUndefined(val) {
  if (typeof val === 'string' && val.trim() === '') {
    return undefined;
  }
  return val;
}

const requiredImageUrlSchema = z
  .string({
    required_error: 'Foto wajib diunggah atau diisi URL-nya.',
    invalid_type_error: 'URL foto harus berupa teks.'
  })
  .trim()
  .min(1, 'Foto wajib diunggah atau diisi URL-nya.')
  .max(500, 'URL foto maksimal 500 karakter.')
  .regex(
    SAFE_IMAGE_URL_REGEX,
    'URL foto hanya boleh menggunakan hasil unggahan (/api/media/...), assets/images/..., atau https://...'
  )
  .refine((val) => !val.includes('..'), 'Path foto tidak valid.');

const nullableImageUrlSchema = z.preprocess(
  normalizeNullableString,
  z
    .string({
      invalid_type_error: 'URL foto harus berupa teks.'
    })
    .trim()
    .max(500, 'URL foto maksimal 500 karakter.')
    .regex(
      SAFE_IMAGE_URL_REGEX,
      'URL foto hanya boleh menggunakan hasil unggahan (/api/media/...), assets/images/..., atau https://...'
    )
    .refine((val) => !val.includes('..'), 'Path foto tidak valid.')
    .nullable()
);

const sortOrderSchema = z.coerce
  .number({
    invalid_type_error: 'Urutan harus berupa angka.'
  })
  .int('Urutan harus berupa bilangan bulat.')
  .min(0, 'Urutan minimal 0.')
  .max(9999, 'Urutan maksimal 9999.');

const numericIdParamsSchema = z.object({
  id: z.coerce
    .number({
      invalid_type_error: 'ID harus berupa angka.'
    })
    .int('ID harus berupa bilangan bulat.')
    .positive('ID harus lebih dari 0.')
});

const publicGalleryQuerySchema = z.object({
  category: z.preprocess(
    (val) => {
      if (typeof val === 'string' && val.trim() === '') return undefined;
      return typeof val === 'string' ? normalizeCategorySlug(val) : val;
    },
    z
      .string({ invalid_type_error: 'Filter kategori harus berupa teks.' })
      .min(2, 'Filter kategori tidak valid.')
      .max(50, 'Filter kategori maksimal 50 karakter.')
      .regex(CATEGORY_SLUG_REGEX, 'Format filter kategori galeri tidak valid.')
      .optional()
  )
});

const updateHeroContentSchema = z.object({
  heading: z
    .string({ required_error: 'Judul utama hero wajib diisi.' })
    .trim()
    .min(5, 'Judul utama minimal 5 karakter.')
    .max(180, 'Judul utama maksimal 180 karakter.'),
  subtitle: z
    .string({ required_error: 'Subjudul hero wajib diisi.' })
    .trim()
    .min(10, 'Subjudul minimal 10 karakter.')
    .max(500, 'Subjudul maksimal 500 karakter.'),
  primaryCtaLabel: z
    .string({ required_error: 'Teks tombol utama wajib diisi.' })
    .trim()
    .min(2, 'Teks tombol utama minimal 2 karakter.')
    .max(80, 'Teks tombol utama maksimal 80 karakter.'),
  secondaryCtaLabel: z
    .string({ required_error: 'Teks tombol kedua wajib diisi.' })
    .trim()
    .min(2, 'Teks tombol kedua minimal 2 karakter.')
    .max(80, 'Teks tombol kedua maksimal 80 karakter.'),
  infoLine: z
    .string({ required_error: 'Baris info usia wajib diisi.' })
    .trim()
    .min(2, 'Baris info minimal 2 karakter.')
    .max(120, 'Baris info maksimal 120 karakter.')
});

const createHeroSlideSchema = z.object({
  imageUrl: requiredImageUrlSchema,
  altText: z
    .string({ required_error: 'Keterangan gambar (alt text) wajib diisi.' })
    .trim()
    .min(3, 'Keterangan gambar minimal 3 karakter.')
    .max(250, 'Keterangan gambar maksimal 250 karakter.'),
  sortOrder: sortOrderSchema.optional().default(0),
  isActive: z.boolean().optional().default(true)
});

const updateHeroSlideSchema = z
  .object({
    imageUrl: requiredImageUrlSchema.optional(),
    altText: z
      .string({ invalid_type_error: 'Keterangan gambar harus berupa teks.' })
      .trim()
      .min(3, 'Keterangan gambar minimal 3 karakter.')
      .max(250, 'Keterangan gambar maksimal 250 karakter.')
      .optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu kolom slide harus dikirim untuk diperbarui.'
  });

const updatePrincipalGreetingSchema = z.object({
  photoUrl: nullableImageUrlSchema.optional().default(null),
  photoAlt: z
    .string({ invalid_type_error: 'Teks alt foto harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto maksimal 250 karakter.')
    .optional()
    .default('Foto Kepala Bustanul Athfal Aisyiyah Pacitan'),
  name: z
    .string({ required_error: 'Nama kepala sekolah wajib diisi.' })
    .trim()
    .min(3, 'Nama kepala sekolah minimal 3 karakter.')
    .max(150, 'Nama kepala sekolah maksimal 150 karakter.'),
  role: z
    .string({ required_error: 'Jabatan wajib diisi.' })
    .trim()
    .min(3, 'Jabatan minimal 3 karakter.')
    .max(120, 'Jabatan maksimal 120 karakter.'),
  heading: z
    .string({ required_error: 'Judul sambutan wajib diisi.' })
    .trim()
    .min(5, 'Judul sambutan minimal 5 karakter.')
    .max(180, 'Judul sambutan maksimal 180 karakter.'),
  salutation: z
    .string({ required_error: 'Salam pembuka wajib diisi.' })
    .trim()
    .min(3, 'Salam pembuka minimal 3 karakter.')
    .max(140, 'Salam pembuka maksimal 140 karakter.'),
  paragraphs: z
    .array(
      z
        .string({ invalid_type_error: 'Setiap paragraf harus berupa teks.' })
        .trim()
        .min(1, 'Paragraf tidak boleh kosong.')
        .max(2000, 'Setiap paragraf maksimal 2000 karakter.'),
      {
        required_error: 'Isi paragraf sambutan wajib diisi.',
        invalid_type_error: 'Paragraf sambutan harus berupa daftar teks.'
      }
    )
    .min(1, 'Minimal 1 paragraf sambutan.')
    .max(10, 'Maksimal 10 paragraf sambutan.')
});

const createFacilitySchema = z.object({
  title: z
    .string({ required_error: 'Nama fasilitas wajib diisi.' })
    .trim()
    .min(3, 'Nama fasilitas minimal 3 karakter.')
    .max(150, 'Nama fasilitas maksimal 150 karakter.'),
  description: z
    .string({ required_error: 'Deskripsi fasilitas wajib diisi.' })
    .trim()
    .min(10, 'Deskripsi fasilitas minimal 10 karakter.')
    .max(600, 'Deskripsi fasilitas maksimal 600 karakter.'),
  imageUrl: nullableImageUrlSchema.optional().default(null),
  imageAlt: z
    .string({ invalid_type_error: 'Teks alternatif foto harus berupa teks.' })
    .trim()
    .max(250, 'Teks alternatif foto maksimal 250 karakter.')
    .optional()
    .default(''),
  placeholderIcon: z
    .enum(ALLOWED_PLACEHOLDER_ICONS)
    .optional()
    .default('trees'),
  sortOrder: sortOrderSchema.optional().default(0),
  isActive: z.boolean().optional().default(true)
});

const updateFacilitySchema = z
  .object({
    title: z
      .string({ invalid_type_error: 'Nama fasilitas harus berupa teks.' })
      .trim()
      .min(3, 'Nama fasilitas minimal 3 karakter.')
      .max(150, 'Nama fasilitas maksimal 150 karakter.')
      .optional(),
    description: z
      .string({ invalid_type_error: 'Deskripsi fasilitas harus berupa teks.' })
      .trim()
      .min(10, 'Deskripsi fasilitas minimal 10 karakter.')
      .max(600, 'Deskripsi fasilitas maksimal 600 karakter.')
      .optional(),
    imageUrl: nullableImageUrlSchema.optional(),
    imageAlt: z
      .string({ invalid_type_error: 'Teks alternatif foto harus berupa teks.' })
      .trim()
      .max(250, 'Teks alternatif foto maksimal 250 karakter.')
      .optional(),
    placeholderIcon: z.enum(ALLOWED_PLACEHOLDER_ICONS).optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu kolom fasilitas harus dikirim untuk diperbarui.'
  });

const createGalleryItemSchema = z.object({
  title: z
    .string({ required_error: 'Judul foto galeri wajib diisi.' })
    .trim()
    .min(3, 'Judul foto minimal 3 karakter.')
    .max(150, 'Judul foto maksimal 150 karakter.'),
  shortDescription: z
    .string({ invalid_type_error: 'Ringkasan singkat harus berupa teks.' })
    .trim()
    .max(220, 'Ringkasan singkat maksimal 220 karakter.')
    .optional()
    .default(''),
  caption: z
    .string({ required_error: 'Keterangan foto wajib diisi.' })
    .trim()
    .min(5, 'Keterangan foto minimal 5 karakter.')
    .max(600, 'Keterangan foto maksimal 600 karakter.'),
  category: galleryCategorySchema,
  imageUrl: requiredImageUrlSchema,
  imageAlt: z
    .string({ invalid_type_error: 'Teks alt foto harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto maksimal 250 karakter.')
    .optional()
    .default(''),
  showOnHome: z.boolean().optional().default(false),
  isHomeFeatured: z.boolean().optional().default(false),
  homeBadge: z
    .string({ invalid_type_error: 'Badge beranda harus berupa teks.' })
    .trim()
    .max(60, 'Badge beranda maksimal 60 karakter.')
    .optional()
    .default(''),
  sortOrder: sortOrderSchema.optional().default(0),
  isActive: z.boolean().optional().default(true)
});

const updateGalleryItemSchema = z
  .object({
    title: z
      .string({ invalid_type_error: 'Judul foto galeri harus berupa teks.' })
      .trim()
      .min(3, 'Judul foto minimal 3 karakter.')
      .max(150, 'Judul foto maksimal 150 karakter.')
      .optional(),
    shortDescription: z
      .string({ invalid_type_error: 'Ringkasan singkat harus berupa teks.' })
      .trim()
      .max(220, 'Ringkasan singkat maksimal 220 karakter.')
      .optional(),
    caption: z
      .string({ invalid_type_error: 'Keterangan foto harus berupa teks.' })
      .trim()
      .min(5, 'Keterangan foto minimal 5 karakter.')
      .max(600, 'Keterangan foto maksimal 600 karakter.')
      .optional(),
    category: galleryCategorySchema.optional(),
    imageUrl: requiredImageUrlSchema.optional(),
    imageAlt: z
      .string({ invalid_type_error: 'Teks alt foto harus berupa teks.' })
      .trim()
      .max(250, 'Teks alt foto maksimal 250 karakter.')
      .optional(),
    showOnHome: z.boolean().optional(),
    isHomeFeatured: z.boolean().optional(),
    homeBadge: z
      .string({ invalid_type_error: 'Badge beranda harus berupa teks.' })
      .trim()
      .max(60, 'Badge beranda maksimal 60 karakter.')
      .optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu kolom galeri harus dikirim untuk diperbarui.'
  });

const hallwayRoomSchema = z.object({
  name: z
    .string({ required_error: 'Nama ruangan wajib diisi.' })
    .trim()
    .min(2, 'Nama ruangan minimal 2 karakter.')
    .max(120, 'Nama ruangan maksimal 120 karakter.'),
  tag: z
    .string({ invalid_type_error: 'Label ruangan harus berupa teks.' })
    .trim()
    .max(60, 'Label ruangan maksimal 60 karakter.')
    .optional()
    .default(''),
  description: z
    .string({ required_error: 'Deskripsi ruangan wajib diisi.' })
    .trim()
    .min(5, 'Deskripsi ruangan minimal 5 karakter.')
    .max(400, 'Deskripsi ruangan maksimal 400 karakter.')
});

const updateHallwayInfoSchema = z.object({
  title: z
    .string({ required_error: 'Judul bagian lorong wajib diisi.' })
    .trim()
    .min(3, 'Judul minimal 3 karakter.')
    .max(160, 'Judul maksimal 160 karakter.'),
  subtitle: z
    .string({ required_error: 'Deskripsi lingkungan sekolah wajib diisi.' })
    .trim()
    .min(10, 'Deskripsi lingkungan sekolah minimal 10 karakter.')
    .max(600, 'Deskripsi lingkungan sekolah maksimal 600 karakter.'),
  photoUrl: nullableImageUrlSchema.optional().default(null),
  photoAlt: z
    .string({ invalid_type_error: 'Teks alt foto lorong harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto maksimal 250 karakter.')
    .optional()
    .default('Foto lorong dan lingkungan sekolah Bustanul Athfal Aisyiyah Pacitan'),
  rooms: z
    .array(hallwayRoomSchema, {
      required_error: 'Daftar ruangan kelas wajib diisi.',
      invalid_type_error: 'Daftar ruangan kelas harus berupa array.'
    })
    .min(1, 'Minimal 1 ruangan kelas harus dicantumkan.')
    .max(12, 'Maksimal 12 ruangan kelas.')
});

const createAchievementSchema = z.object({
  title: z
    .string({ required_error: 'Nama kegiatan atau penghargaan wajib diisi.' })
    .trim()
    .min(3, 'Nama kegiatan atau penghargaan minimal 3 karakter.')
    .max(180, 'Nama kegiatan atau penghargaan maksimal 180 karakter.'),
  description: z
    .string({ required_error: 'Keterangan prestasi wajib diisi.' })
    .trim()
    .min(5, 'Keterangan prestasi minimal 5 karakter.')
    .max(1000, 'Keterangan prestasi maksimal 1000 karakter.'),
  achievementYear: z
    .string({ required_error: 'Tahun pencapaian wajib diisi.' })
    .trim()
    .regex(/^\d{4}(?:\/\d{4})?$/, 'Tahun pencapaian harus berupa 4 digit angka (contoh: 2026).'),
  category: z
    .string({ invalid_type_error: 'Kategori prestasi harus berupa teks.' })
    .trim()
    .max(60, 'Kategori prestasi maksimal 60 karakter.')
    .optional()
    .default('Prestasi Sekolah'),
  imageUrl: nullableImageUrlSchema.optional().default(null),
  imageAlt: z
    .string({ invalid_type_error: 'Teks alt foto harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto maksimal 250 karakter.')
    .optional()
    .default(''),
  sortOrder: sortOrderSchema.optional().default(0),
  isActive: z.boolean().optional().default(true)
});

const updateAchievementSchema = z
  .object({
    title: z
      .string({ invalid_type_error: 'Nama kegiatan atau penghargaan harus berupa teks.' })
      .trim()
      .min(3, 'Nama kegiatan atau penghargaan minimal 3 karakter.')
      .max(180, 'Nama kegiatan atau penghargaan maksimal 180 karakter.')
      .optional(),
    description: z
      .string({ invalid_type_error: 'Keterangan prestasi harus berupa teks.' })
      .trim()
      .min(5, 'Keterangan prestasi minimal 5 karakter.')
      .max(1000, 'Keterangan prestasi maksimal 1000 karakter.')
      .optional(),
    achievementYear: z
      .string({ invalid_type_error: 'Tahun pencapaian harus berupa teks.' })
      .trim()
      .regex(/^\d{4}(?:\/\d{4})?$/, 'Tahun pencapaian harus berupa 4 digit angka (contoh: 2026).')
      .optional(),
    category: z
      .string({ invalid_type_error: 'Kategori prestasi harus berupa teks.' })
      .trim()
      .max(60, 'Kategori prestasi maksimal 60 karakter.')
      .optional(),
    imageUrl: nullableImageUrlSchema.optional(),
    imageAlt: z
      .string({ invalid_type_error: 'Teks alt foto harus berupa teks.' })
      .trim()
      .max(250, 'Teks alt foto maksimal 250 karakter.')
      .optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu kolom prestasi harus dikirim untuk diperbarui.'
  });

const aboutHighlightSchema = z.object({
  title: z
    .string({ required_error: 'Judul poin nilai wajib diisi.' })
    .trim()
    .min(2, 'Judul poin nilai minimal 2 karakter.')
    .max(80, 'Judul poin nilai maksimal 80 karakter.'),
  description: z
    .string({ required_error: 'Deskripsi poin nilai wajib diisi.' })
    .trim()
    .min(5, 'Deskripsi poin nilai minimal 5 karakter.')
    .max(400, 'Deskripsi poin nilai maksimal 400 karakter.')
});

const updateAboutSchoolSchema = z.object({
  heading: z
    .string({ required_error: 'Judul Tentang Sekolah wajib diisi.' })
    .trim()
    .min(5, 'Judul Tentang Sekolah minimal 5 karakter.')
    .max(180, 'Judul Tentang Sekolah maksimal 180 karakter.'),
  description: z
    .string({ required_error: 'Deskripsi Tentang Sekolah wajib diisi.' })
    .trim()
    .min(10, 'Deskripsi Tentang Sekolah minimal 10 karakter.')
    .max(1200, 'Deskripsi Tentang Sekolah maksimal 1200 karakter.'),
  primaryPhotoUrl: requiredImageUrlSchema,
  primaryPhotoAlt: z
    .string({ invalid_type_error: 'Teks alt foto utama harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto utama maksimal 250 karakter.')
    .optional()
    .default('Foto utama kegiatan Bustanul Athfal Aisyiyah Pacitan'),
  secondaryPhotoUrl: requiredImageUrlSchema,
  secondaryPhotoAlt: z
    .string({ invalid_type_error: 'Teks alt foto kedua harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto kedua maksimal 250 karakter.')
    .optional()
    .default('Foto kedua kegiatan Bustanul Athfal Aisyiyah Pacitan'),
  highlights: z
    .array(aboutHighlightSchema, {
      required_error: 'Poin nilai Tentang Sekolah wajib diisi.',
      invalid_type_error: 'Poin nilai harus berupa daftar.'
    })
    .min(1, 'Minimal 1 poin nilai harus dicantumkan.')
    .max(5, 'Maksimal 5 poin nilai.'),
  ctaLabel: z
    .string({ invalid_type_error: 'Teks tombol harus berupa teks.' })
    .trim()
    .min(2, 'Teks tombol minimal 2 karakter.')
    .max(100, 'Teks tombol maksimal 100 karakter.')
    .optional()
    .default('Baca profil Bustanul Athfal Aisyiyah Pacitan')
});

const FEATURED_PROGRAM_THEMES = ['sage', 'peach', 'sun'];

const featuredProgramItemSchema = z.object({
  badge: z
    .string({ required_error: 'Label badge program wajib diisi.' })
    .trim()
    .min(2, 'Label badge program minimal 2 karakter.')
    .max(60, 'Label badge program maksimal 60 karakter.'),
  title: z
    .string({ required_error: 'Nama program unggulan wajib diisi.' })
    .trim()
    .min(3, 'Nama program unggulan minimal 3 karakter.')
    .max(120, 'Nama program unggulan maksimal 120 karakter.'),
  tagline: z
    .string({ required_error: 'Subjudul program unggulan wajib diisi.' })
    .trim()
    .min(3, 'Subjudul program minimal 3 karakter.')
    .max(160, 'Subjudul program maksimal 160 karakter.'),
  imageUrl: requiredImageUrlSchema,
  imageAlt: z
    .string({ invalid_type_error: 'Teks alt foto program harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto program maksimal 250 karakter.')
    .optional()
    .default(''),
  points: z
    .array(
      z
        .string({ invalid_type_error: 'Setiap poin program harus berupa teks.' })
        .trim()
        .min(5, 'Setiap poin program minimal 5 karakter.')
        .max(400, 'Setiap poin program maksimal 400 karakter.'),
      {
        required_error: 'Poin penjelasan program wajib diisi.',
        invalid_type_error: 'Poin penjelasan program harus berupa daftar.'
      }
    )
    .min(1, 'Minimal 1 poin penjelasan per program.')
    .max(5, 'Maksimal 5 poin penjelasan per program.'),
  footerTag: z
    .string({ invalid_type_error: 'Label bawah kartu harus berupa teks.' })
    .trim()
    .max(60, 'Label bawah kartu maksimal 60 karakter.')
    .optional()
    .default('Program Unggulan'),
  theme: z.enum(FEATURED_PROGRAM_THEMES).optional().default('sage')
});

const updateFeaturedProgramsSchema = z.object({
  heading: z
    .string({ required_error: 'Judul bagian Program Unggulan wajib diisi.' })
    .trim()
    .min(5, 'Judul bagian minimal 5 karakter.')
    .max(180, 'Judul bagian maksimal 180 karakter.'),
  subtitle: z
    .string({ required_error: 'Deskripsi bagian Program Unggulan wajib diisi.' })
    .trim()
    .min(10, 'Deskripsi bagian minimal 10 karakter.')
    .max(600, 'Deskripsi bagian maksimal 600 karakter.'),
  programs: z
    .array(featuredProgramItemSchema, {
      required_error: 'Daftar program unggulan wajib diisi.',
      invalid_type_error: 'Daftar program unggulan harus berupa array.'
    })
    .min(1, 'Minimal 1 program unggulan harus dicantumkan.')
    .max(4, 'Maksimal 4 program unggulan.')
});

const teacherItemSchema = z.object({
  name: z
    .string({ required_error: 'Nama guru wajib diisi.' })
    .trim()
    .min(2, 'Nama guru minimal 2 karakter.')
    .max(120, 'Nama guru maksimal 120 karakter.'),
  role: z
    .string({ required_error: 'Jabatan / kelas guru wajib diisi.' })
    .trim()
    .min(2, 'Jabatan / kelas minimal 2 karakter.')
    .max(120, 'Jabatan / kelas maksimal 120 karakter.'),
  description: z
    .string({ required_error: 'Deskripsi singkat guru wajib diisi.' })
    .trim()
    .min(5, 'Deskripsi singkat guru minimal 5 karakter.')
    .max(400, 'Deskripsi singkat guru maksimal 400 karakter.'),
  photoUrl: nullableImageUrlSchema.optional().default(null),
  photoAlt: z
    .string({ invalid_type_error: 'Teks alt foto guru harus berupa teks.' })
    .trim()
    .max(250, 'Teks alt foto guru maksimal 250 karakter.')
    .optional()
    .default('')
});

const updateTeachersTeamSchema = z.object({
  heading: z
    .string({ required_error: 'Judul bagian Tim Tenaga Pendidik wajib diisi.' })
    .trim()
    .min(3, 'Judul bagian minimal 3 karakter.')
    .max(160, 'Judul bagian maksimal 160 karakter.'),
  subtitle: z
    .string({ required_error: 'Deskripsi bagian Tim Tenaga Pendidik wajib diisi.' })
    .trim()
    .min(10, 'Deskripsi bagian minimal 10 karakter.')
    .max(600, 'Deskripsi bagian maksimal 600 karakter.'),
  teachers: z
    .array(teacherItemSchema, {
      required_error: 'Daftar tenaga pendidik wajib diisi.',
      invalid_type_error: 'Daftar tenaga pendidik harus berupa array.'
    })
    .min(1, 'Minimal 1 tenaga pendidik harus dicantumkan.')
    .max(16, 'Maksimal 16 tenaga pendidik.')
});

module.exports = {
  GALLERY_CATEGORIES,
  PUBLIC_GALLERY_CATEGORIES,
  ALLOWED_PLACEHOLDER_ICONS,
  SAFE_IMAGE_URL_REGEX,
  numericIdParamsSchema,
  publicGalleryQuerySchema,
  updateHeroContentSchema,
  createHeroSlideSchema,
  updateHeroSlideSchema,
  updatePrincipalGreetingSchema,
  updateHallwayInfoSchema,
  updateAboutSchoolSchema,
  updateFeaturedProgramsSchema,
  updateTeachersTeamSchema,
  createFacilitySchema,
  updateFacilitySchema,
  createGalleryItemSchema,
  updateGalleryItemSchema,
  createAchievementSchema,
  updateAchievementSchema
};
