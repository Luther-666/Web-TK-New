const { z } = require('zod');

const CONTACT_STATUSES = ['belum_dibaca', 'sudah_dibaca', 'ditindaklanjuti'];

function emptyStringToUndefined(val) {
  return typeof val === 'string' && val.trim() === '' ? undefined : val;
}

const createContactSchema = z.object({
  senderName: z
    .string({
      required_error: 'Nama lengkap wajib diisi.',
      invalid_type_error: 'Nama lengkap harus berupa teks.'
    })
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(120, 'Nama lengkap maksimal 120 karakter.'),
  senderContact: z
    .string({
      required_error: 'Nomor WhatsApp atau email wajib diisi.',
      invalid_type_error: 'Nomor WhatsApp atau email harus berupa teks.'
    })
    .trim()
    .min(5, 'Nomor WhatsApp atau email minimal 5 karakter.')
    .max(120, 'Nomor WhatsApp atau email maksimal 120 karakter.'),
  topic: z.preprocess(
    emptyStringToUndefined,
    z
      .string({
        invalid_type_error: 'Topik pertanyaan harus berupa teks.'
      })
      .trim()
      .min(2, 'Topik pertanyaan minimal 2 karakter.')
      .max(80, 'Topik pertanyaan maksimal 80 karakter.')
      .default('Lainnya')
  ),
  message: z
    .string({
      required_error: 'Isi pesan wajib diisi.',
      invalid_type_error: 'Isi pesan harus berupa teks.'
    })
    .trim()
    .min(10, 'Isi pesan minimal 10 karakter.')
    .max(2000, 'Isi pesan maksimal 2000 karakter.')
});

const listContactQuerySchema = z.object({
  status: z.preprocess(
    emptyStringToUndefined,
    z
      .enum(CONTACT_STATUSES, {
        errorMap: () => ({
          message: "Status harus salah satu dari 'belum_dibaca', 'sudah_dibaca', atau 'ditindaklanjuti'."
        })
      })
      .optional()
  ),
  search: z.preprocess(
    emptyStringToUndefined,
    z
      .string({
        invalid_type_error: 'Kata kunci pencarian harus berupa teks.'
      })
      .trim()
      .max(120, 'Kata kunci pencarian maksimal 120 karakter.')
      .optional()
  ),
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

const contactIdParamsSchema = z.object({
  id: z.coerce
    .number({
      invalid_type_error: 'ID pesan kontak harus berupa angka.'
    })
    .int('ID pesan kontak harus berupa bilangan bulat.')
    .positive('ID pesan kontak harus lebih dari 0.')
});

const updateContactStatusSchema = z.object({
  status: z.enum(CONTACT_STATUSES, {
    errorMap: (issue) => {
      if (issue.code === 'invalid_type' && issue.received === 'undefined') {
        return { message: 'Status pesan wajib diisi.' };
      }
      return {
        message: "Status harus salah satu dari 'belum_dibaca', 'sudah_dibaca', atau 'ditindaklanjuti'."
      };
    }
  })
});

const replyContactSchema = z.object({
  subject: z
    .string({
      required_error: 'Subjek balasan email wajib diisi.',
      invalid_type_error: 'Subjek balasan email harus berupa teks.'
    })
    .trim()
    .min(3, 'Subjek balasan minimal 3 karakter.')
    .max(180, 'Subjek balasan maksimal 180 karakter.'),
  replyMessage: z
    .string({
      required_error: 'Isi pesan balasan wajib diisi.',
      invalid_type_error: 'Isi pesan balasan harus berupa teks.'
    })
    .trim()
    .min(5, 'Isi pesan balasan minimal 5 karakter.')
    .max(4000, 'Isi pesan balasan maksimal 4000 karakter.')
});

module.exports = {
  CONTACT_STATUSES,
  createContactSchema,
  listContactQuerySchema,
  contactIdParamsSchema,
  updateContactStatusSchema,
  replyContactSchema
};
