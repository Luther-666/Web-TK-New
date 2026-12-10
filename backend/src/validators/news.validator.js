const { z } = require('zod');

const NEWS_CATEGORIES = ['Kegiatan', 'Pengumuman', 'Parenting', 'Prestasi'];
const PUBLIC_NEWS_CATEGORIES = ['Semua', ...NEWS_CATEGORIES];
const NEWS_CHIP_CLASSES = ['chip-sage', 'chip-sun', 'chip-peach', 'chip-sky'];
const ADMIN_NEWS_STATUSES = ['published', 'draft'];

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGE_URL_SCHEME_REGEX =
  /^(https?:\/\/|assets\/images\/|\/assets\/images\/|\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$)/i;
const DATE_ISO_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function emptyStringToUndefined(val) {
  return typeof val === 'string' && val.trim() === '' ? undefined : val;
}

function normalizeOptionalNullableString(val) {
  if (val === undefined) {
    return undefined;
  }
  if (val === null) {
    return null;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  }
  return val;
}

function normalizeOptionalSlug(val) {
  if (val === undefined || val === null) {
    return undefined;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return val;
}

function normalizeImageAlt(val) {
  if (val === null) {
    return '';
  }
  return val;
}

function isValidIsoDateString(val) {
  const match = DATE_ISO_REGEX.exec(val);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function getTodayDateString() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const values = {};
  for (const part of parts) {
    if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
      values[part.type] = part.value;
    }
  }
  return `${values.year}-${values.month}-${values.day}`;
}

const titleField = z
  .string({
    required_error: 'Judul artikel wajib diisi.',
    invalid_type_error: 'Judul artikel harus berupa teks.'
  })
  .trim()
  .min(5, 'Judul artikel minimal 5 karakter.')
  .max(220, 'Judul artikel maksimal 220 karakter.');

const slugValueSchema = z
  .string({
    invalid_type_error: 'Slug artikel harus berupa teks.'
  })
  .trim()
  .max(180, 'Slug artikel maksimal 180 karakter.')
  .regex(
    SLUG_REGEX,
    'Slug hanya boleh menggunakan huruf kecil, angka, dan tanda hubung.'
  );

const slugField = z.preprocess(normalizeOptionalSlug, slugValueSchema.optional());

const categoryField = z.enum(NEWS_CATEGORIES, {
  errorMap: (issue) => {
    if (issue.code === 'invalid_type' && issue.received === 'undefined') {
      return { message: 'Kategori artikel wajib dipilih.' };
    }
    return {
      message: "Kategori harus salah satu dari 'Kegiatan', 'Pengumuman', 'Parenting', atau 'Prestasi'."
    };
  }
});

const chipClassField = z.preprocess(
  emptyStringToUndefined,
  z
    .enum(NEWS_CHIP_CLASSES, {
      errorMap: () => ({
        message: "Chip class harus salah satu dari 'chip-sage', 'chip-sun', 'chip-peach', atau 'chip-sky'."
      })
    })
    .optional()
);

const excerptField = z
  .string({
    required_error: 'Ringkasan artikel wajib diisi.',
    invalid_type_error: 'Ringkasan artikel harus berupa teks.'
  })
  .trim()
  .min(10, 'Ringkasan artikel minimal 10 karakter.')
  .max(600, 'Ringkasan artikel maksimal 600 karakter.');

const paragraphsField = z
  .array(
    z
      .string({
        invalid_type_error: 'Setiap paragraf harus berupa teks.'
      })
      .trim()
      .min(1, 'Paragraf tidak boleh kosong.')
      .max(5000, 'Setiap paragraf maksimal 5000 karakter.'),
    {
      required_error: 'Isi paragraf artikel wajib diisi.',
      invalid_type_error: 'Paragraf artikel harus berupa daftar teks.'
    }
  )
  .min(1, 'Artikel minimal memiliki 1 paragraf.')
  .max(30, 'Artikel maksimal memiliki 30 paragraf.');

const nullableImageUrlField = z.preprocess(
  normalizeOptionalNullableString,
  z
    .string({
      invalid_type_error: 'URL gambar harus berupa teks.'
    })
    .trim()
    .max(500, 'URL gambar maksimal 500 karakter.')
    .regex(
      IMAGE_URL_SCHEME_REGEX,
      'URL gambar hanya boleh diawali http://, https://, assets/images/, atau /api/media/.'
    )
    .refine((val) => !val.includes('..'), 'Path gambar tidak boleh mengandung urutan direktori tidak valid.')
    .nullable()
);

const imageAltField = z.preprocess(
  normalizeImageAlt,
  z
    .string({
      invalid_type_error: 'Teks alternatif gambar harus berupa teks.'
    })
    .trim()
    .max(250, 'Teks alternatif gambar maksimal 250 karakter.')
);

const nullablePlaceholderField = z.preprocess(
  normalizeOptionalNullableString,
  z
    .string({
      invalid_type_error: 'Label placeholder harus berupa teks.'
    })
    .trim()
    .max(100, 'Label placeholder maksimal 100 karakter.')
    .nullable()
);

const isFeaturedField = z.boolean({
  invalid_type_error: 'Status artikel pilihan harus berupa boolean.'
});

const isPublishedField = z.boolean({
  invalid_type_error: 'Status publikasi harus berupa boolean.'
});

const publishedDateField = z.preprocess(
  emptyStringToUndefined,
  z
    .string({
      invalid_type_error: 'Tanggal terbit harus berupa teks YYYY-MM-DD.'
    })
    .trim()
    .refine(isValidIsoDateString, {
      message: 'Tanggal terbit harus berformat YYYY-MM-DD yang valid.'
    })
    .optional()
);

const authorNameField = z.preprocess(
  emptyStringToUndefined,
  z
    .string({
      invalid_type_error: 'Nama penulis harus berupa teks.'
    })
    .trim()
    .min(2, 'Nama penulis minimal 2 karakter.')
    .max(120, 'Nama penulis maksimal 120 karakter.')
    .optional()
);

const categoryFilterField = z.preprocess(
  emptyStringToUndefined,
  z
    .enum(PUBLIC_NEWS_CATEGORIES, {
      errorMap: () => ({
        message: "Filter kategori harus salah satu dari 'Semua', 'Kegiatan', 'Pengumuman', 'Parenting', atau 'Prestasi'."
      })
    })
    .optional()
);

const searchQueryField = z.preprocess(
  emptyStringToUndefined,
  z
    .string({
      invalid_type_error: 'Kata kunci pencarian harus berupa teks.'
    })
    .trim()
    .max(120, 'Kata kunci pencarian maksimal 120 karakter.')
    .optional()
);

const publicListNewsQuerySchema = z.object({
  category: categoryFilterField,
  search: searchQueryField,
  page: z.coerce
    .number({
      invalid_type_error: 'Nomor halaman harus berupa angka.'
    })
    .int('Nomor halaman harus berupa bilangan bulat.')
    .min(1, 'Nomor halaman minimal 1.')
    .default(1),
  limit: z.coerce
    .number({
      invalid_type_error: 'Batas data per halaman harus berupa angka.'
    })
    .int('Batas data per halaman harus berupa bilangan bulat.')
    .min(1, 'Batas data per halaman minimal 1.')
    .max(50, 'Batas data per halaman maksimal 50.')
    .default(4),
  includeFeatured: z.preprocess(
    (val) => {
      if (val === undefined || val === '') {
        return false;
      }
      if (val === 'true' || val === true) {
        return true;
      }
      if (val === 'false' || val === false) {
        return false;
      }
      return val;
    },
    z.boolean({
      invalid_type_error: "Parameter includeFeatured harus bernilai 'true' atau 'false'."
    })
  )
});

const newsSlugParamsSchema = z.object({
  slug: z
    .string({
      required_error: 'Slug artikel wajib diisi.',
      invalid_type_error: 'Slug artikel harus berupa teks.'
    })
    .trim()
    .min(1, 'Slug artikel wajib diisi.')
    .max(180, 'Slug artikel maksimal 180 karakter.')
    .regex(
      SLUG_REGEX,
      'Format slug artikel tidak valid.'
    )
});

const adminListNewsQuerySchema = z.object({
  category: categoryFilterField,
  status: z.preprocess(
    emptyStringToUndefined,
    z
      .enum(ADMIN_NEWS_STATUSES, {
        errorMap: () => ({
          message: "Filter status harus bernilai 'published' atau 'draft'."
        })
      })
      .optional()
  ),
  search: searchQueryField,
  page: z.coerce
    .number({
      invalid_type_error: 'Nomor halaman harus berupa angka.'
    })
    .int('Nomor halaman harus berupa bilangan bulat.')
    .min(1, 'Nomor halaman minimal 1.')
    .default(1),
  limit: z.coerce
    .number({
      invalid_type_error: 'Batas data per halaman harus berupa angka.'
    })
    .int('Batas data per halaman harus berupa bilangan bulat.')
    .min(1, 'Batas data per halaman minimal 1.')
    .max(100, 'Batas data per halaman maksimal 100.')
    .default(10)
});

const newsIdParamsSchema = z.object({
  id: z.coerce
    .number({
      invalid_type_error: 'ID artikel harus berupa angka.'
    })
    .int('ID artikel harus berupa bilangan bulat.')
    .positive('ID artikel harus lebih dari 0.')
});

const createNewsSchema = z.object({
  title: titleField,
  slug: slugField,
  category: categoryField,
  chipClass: chipClassField,
  excerpt: excerptField,
  paragraphs: paragraphsField,
  imageUrl: nullableImageUrlField.optional().default(null),
  imageAlt: imageAltField.optional().default(''),
  placeholderLabel: nullablePlaceholderField.optional().default(null),
  isFeatured: isFeaturedField.optional().default(false),
  isPublished: isPublishedField.optional().default(true),
  publishedDate: publishedDateField.transform((val) => val || getTodayDateString()),
  authorName: authorNameField
});

const updateNewsSchema = z
  .object({
    title: titleField.optional(),
    slug: slugField,
    category: categoryField.optional(),
    chipClass: chipClassField,
    excerpt: excerptField.optional(),
    paragraphs: paragraphsField.optional(),
    imageUrl: nullableImageUrlField.optional(),
    imageAlt: imageAltField.optional(),
    placeholderLabel: nullablePlaceholderField.optional(),
    isFeatured: isFeaturedField.optional(),
    isPublished: isPublishedField.optional(),
    publishedDate: publishedDateField,
    authorName: authorNameField
  })
  .refine(
    (data) => Object.values(data).some((val) => val !== undefined),
    {
      message: 'Minimal satu data artikel harus dikirim untuk diperbarui.',
      path: ['body']
    }
  );

module.exports = {
  NEWS_CATEGORIES,
  PUBLIC_NEWS_CATEGORIES,
  NEWS_CHIP_CLASSES,
  ADMIN_NEWS_STATUSES,
  publicListNewsQuerySchema,
  newsSlugParamsSchema,
  adminListNewsQuerySchema,
  newsIdParamsSchema,
  createNewsSchema,
  updateNewsSchema
};
