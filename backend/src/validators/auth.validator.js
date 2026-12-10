const { z } = require('zod');

const loginSchema = z.object({
  identifier: z
    .string({
      required_error: 'Masukkan username atau email minimal 3 karakter.',
      invalid_type_error: 'Username atau email harus berupa teks.'
    })
    .trim()
    .min(3, 'Masukkan username atau email minimal 3 karakter.')
    .max(120, 'Username atau email maksimal 120 karakter.'),
  password: z
    .string({
      required_error: 'Password wajib diisi.',
      invalid_type_error: 'Password harus berupa teks.'
    })
    .min(1, 'Password wajib diisi.')
    .max(128, 'Password maksimal 128 karakter.')
});

module.exports = {
  loginSchema
};
