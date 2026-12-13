const { z } = require('zod');

const PPDB_DOC_TYPES = ['akta', 'kk', 'foto', 'bukti_bayar'];
const PPDB_STATUSES = ['baru', 'verifikasi', 'diterima', 'ditolak'];
const PPDB_PAYMENT_STATUSES = ['menunggu', 'disetujui', 'ditolak'];
const PPDB_GROUPS = ['kelompok-a', 'kelompok-b'];
const PPDB_UNIFORM_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const PPDB_GENDERS = ['Laki-laki', 'Perempuan'];
const PPDB_SIGNERS = ['Ayah', 'Ibu', 'Wali Lainnya'];
const PPDB_SORT_FIELDS = ['created_at', 'nama_anak', 'reg_code', 'status'];
const PPDB_SORT_ORDERS = ['asc', 'desc'];

const DATE_ISO_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const NIK_REGEX = /^\d{16}$/;
const ACADEMIC_YEAR_REGEX = /^\d{4}\/\d{4}$/;
const PAYMENT_CODE_REGEX = /^PAY-\d{4}-\d{4,}$/;
const WA_PHONE_REGEX = /^(08|628|\+628)[0-9]{8,13}$/;
const GENERAL_PHONE_REGEX = /^(0|\+?62)[0-9]{7,14}$/;

function emptyStringToUndefined(val) {
  return typeof val === 'string' && val.trim() === '' ? undefined : val;
}

function normalizeNullableString(val) {
  if (val === undefined || val === null) {
    return null;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  }
  return val;
}

function normalizeOptionalNullablePatchString(val) {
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

function stringWithDefault(defaultValue) {
  return (val) => {
    if (val === undefined || val === null) {
      return defaultValue;
    }
    if (typeof val === 'string' && val.trim() === '') {
      return defaultValue;
    }
    return val;
  };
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

function stripPhoneFormatting(val) {
  return String(val || '').replace(/[\s\-()]/g, '');
}

function requiredTextField(minLen, maxLen, label) {
  return z
    .string({
      required_error: `${label} wajib diisi.`,
      invalid_type_error: `${label} harus berupa teks.`
    })
    .trim()
    .min(minLen, `${label} minimal ${minLen} karakter.`)
    .max(maxLen, `${label} maksimal ${maxLen} karakter.`);
}

function optionalNullableTextField(maxLen, label) {
  return z.preprocess(
    normalizeNullableString,
    z
      .string({
        invalid_type_error: `${label} harus berupa teks.`
      })
      .trim()
      .max(maxLen, `${label} maksimal ${maxLen} karakter.`)
      .nullable()
  );
}

function nullableIntField(min, max, label) {
  return z.preprocess(
    (val) => {
      if (val === undefined || val === null) {
        return null;
      }
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed === '' ? null : Number(trimmed);
      }
      if (typeof val === 'boolean') {
        return NaN;
      }
      return val;
    },
    z
      .number({
        invalid_type_error: `${label} harus berupa angka.`
      })
      .int(`${label} harus berupa bilangan bulat.`)
      .min(min, `${label} minimal ${min}.`)
      .max(max, `${label} maksimal ${max}.`)
      .nullable()
  );
}

function pastOrTodayDateField(label) {
  return z
    .string({
      required_error: `${label} wajib diisi.`,
      invalid_type_error: `${label} harus berupa teks YYYY-MM-DD.`
    })
    .trim()
    .refine(isValidIsoDateString, {
      message: `${label} harus berformat YYYY-MM-DD yang valid.`
    })
    .refine((val) => val <= getTodayDateString(), {
      message: `${label} tidak boleh melebihi tanggal hari ini.`
    });
}

function nikField(label) {
  return z
    .string({
      required_error: `${label} wajib diisi.`,
      invalid_type_error: `${label} harus berupa teks.`
    })
    .trim()
    .regex(NIK_REGEX, `${label} harus terdiri dari tepat 16 digit angka.`);
}

function phoneField(regex, label, errorMessage) {
  return z
    .string({
      required_error: `${label} wajib diisi.`,
      invalid_type_error: `${label} harus berupa teks.`
    })
    .trim()
    .max(25, `${label} maksimal 25 karakter.`)
    .refine((val) => regex.test(stripPhoneFormatting(val)), {
      message: errorMessage
    });
}

function uniformSizeField(label) {
  return z.enum(PPDB_UNIFORM_SIZES, {
    errorMap: (issue) => {
      if (issue.code === 'invalid_type' && issue.received === 'undefined') {
        return { message: `${label} wajib dipilih.` };
      }
      return { message: `${label} harus salah satu dari S, M, L, XL, atau XXL.` };
    }
  });
}

function createParentSchema(defaultRelationStatus, roleLabel) {
  return z.object({
    relationStatus: z.preprocess(
      stringWithDefault(defaultRelationStatus),
      requiredTextField(2, 60, `Status ${roleLabel}`)
    ),
    fullName: requiredTextField(2, 150, `Nama lengkap ${roleLabel}`),
    birthPlace: requiredTextField(2, 100, `Tempat lahir ${roleLabel}`),
    birthDate: pastOrTodayDateField(`Tanggal lahir ${roleLabel}`),
    nik: nikField(`NIK ${roleLabel}`),
    education: requiredTextField(2, 60, `Pendidikan ${roleLabel}`),
    occupation: requiredTextField(2, 120, `Pekerjaan ${roleLabel}`),
    phone: phoneField(
      GENERAL_PHONE_REGEX,
      `Nomor telepon ${roleLabel}`,
      `Nomor telepon ${roleLabel} tidak valid.`
    )
  });
}

const waliObjectSchema = z.object({
  relationStatus: requiredTextField(2, 60, 'Hubungan wali'),
  fullName: requiredTextField(2, 150, 'Nama lengkap wali'),
  occupation: requiredTextField(2, 120, 'Pekerjaan wali'),
  phone: phoneField(
    GENERAL_PHONE_REGEX,
    'Nomor telepon wali',
    'Nomor telepon wali tidak valid.'
  )
});

function preprocessWali(val) {
  if (val === undefined || val === null) {
    return null;
  }
  if (typeof val === 'object' && !Array.isArray(val)) {
    const keys = ['relationStatus', 'fullName', 'occupation', 'phone'];
    const hasAnyValue = keys.some((k) => typeof val[k] === 'string' && val[k].trim() !== '');
    if (!hasAnyValue) {
      return null;
    }
  }
  return val;
}

const familyHealthSchema = z.object({
  statusRumah: optionalNullableTextField(60, 'Status rumah').default(null),
  penghuniTotal: nullableIntField(0, 50, 'Jumlah penghuni total').default(null),
  penghuniDewasa: nullableIntField(0, 30, 'Jumlah penghuni dewasa').default(null),
  penghuniAnak: nullableIntField(0, 30, 'Jumlah penghuni anak').default(null),
  tempatBermain: optionalNullableTextField(20, 'Tempat bermain').default(null),
  pergaulanSebaya: optionalNullableTextField(40, 'Pergaulan teman sebaya').default(null),
  makanPagi: optionalNullableTextField(20, 'Nafsu makan pagi').default(null),
  makanSiang: optionalNullableTextField(20, 'Nafsu makan siang').default(null),
  makanSore: optionalNullableTextField(20, 'Nafsu makan sore').default(null),
  makanSela: optionalNullableTextField(40, 'Makan di antara waktu makan').default(null),
  hubunganAyah: optionalNullableTextField(30, 'Hubungan dengan ayah').default(null),
  hubunganIbu: optionalNullableTextField(30, 'Hubungan dengan ibu').default(null),
  hubunganSaudara: optionalNullableTextField(30, 'Hubungan dengan saudara').default(null),
  bakMandiri: optionalNullableTextField(40, 'Kemandirian BAK').default(null),
  babMandiri: optionalNullableTextField(40, 'Kemandirian BAB').default(null),
  tidurMalamJam: optionalNullableTextField(10, 'Jam tidur malam').default(null),
  bangunPagiJam: optionalNullableTextField(10, 'Jam bangun pagi').default(null),
  tidurSiangMulai: optionalNullableTextField(10, 'Jam mulai tidur siang').default(null),
  tidurSiangSelesai: optionalNullableTextField(10, 'Jam selesai tidur siang').default(null),
  kualitasTidurMalam: optionalNullableTextField(40, 'Kualitas tidur malam').default(null),
  frekuensiTidurSiang: optionalNullableTextField(40, 'Kebiasaan tidur siang').default(null),
  kencingTidur: optionalNullableTextField(20, 'Kebiasaan kencing waktu tidur').default(null),
  mulutTidur: optionalNullableTextField(30, 'Keadaan mulut waktu tidur').default(null),
  catatanTidur: optionalNullableTextField(1000, 'Catatan tidur').default(null),
  kondisiKandungan: optionalNullableTextField(30, 'Kondisi kandungan').default(null),
  ketKandungan: optionalNullableTextField(1000, 'Keterangan kandungan').default(null),
  perkembangan12bln: optionalNullableTextField(30, 'Perkembangan 12 bulan').default(null),
  ketPerkembangan: optionalNullableTextField(1000, 'Keterangan perkembangan').default(null),
  disusuiOleh: optionalNullableTextField(30, 'Disusui oleh').default(null),
  lamaAsi: nullableIntField(0, 60, 'Lama pemberian ASI').default(null),
  jenisSusu: optionalNullableTextField(40, 'Jenis susu').default(null),
  makananTambahan: optionalNullableTextField(1000, 'Makanan tambahan').default(null),
  kelainanTubuh: optionalNullableTextField(1000, 'Kelainan tubuh').default(null),
  bakatAnak: optionalNullableTextField(1000, 'Bakat anak').default(null),
  penyakitKeras: optionalNullableTextField(1000, 'Penyakit keras').default(null),
  imunisasi: z
    .preprocess(
      (val) => (val === undefined || val === null ? [] : val),
      z
        .array(
          z
            .string({
              invalid_type_error: 'Setiap item imunisasi harus berupa teks.'
            })
            .trim()
            .min(1, 'Nama imunisasi tidak boleh kosong.')
            .max(60, 'Nama imunisasi maksimal 60 karakter.'),
          {
            invalid_type_error: 'Daftar imunisasi harus berupa array teks.'
          }
        )
        .max(20, 'Daftar imunisasi maksimal 20 item.')
    )
    .default([]),
  imunisasiLainnya: optionalNullableTextField(500, 'Imunisasi lainnya').default(null)
});

const diseaseItemSchema = z.object({
  jenisPenyakit: optionalNullableTextField(150, 'Jenis penyakit'),
  waktuMenderita: optionalNullableTextField(80, 'Waktu menderita').default(null),
  lamaMenderita: optionalNullableTextField(80, 'Lama menderita').default(null)
});

const documentClaimSchema = z.object({
  id: z
    .string({
      required_error: 'ID berkas wajib diisi.',
      invalid_type_error: 'ID berkas harus berupa teks UUID.'
    })
    .trim()
    .uuid('ID berkas harus berupa UUID yang valid.'),
  uploadToken: z
    .string({
      required_error: 'Token verifikasi berkas wajib diisi.',
      invalid_type_error: 'Token verifikasi berkas harus berupa teks.'
    })
    .trim()
    .min(1, 'Token verifikasi berkas wajib diisi.')
    .max(128, 'Token verifikasi berkas terlalu panjang.')
});

const uploadPpdbBodySchema = z.object({
  docType: z.enum(PPDB_DOC_TYPES, {
    errorMap: (issue) => {
      if (issue.code === 'invalid_type' && issue.received === 'undefined') {
        return { message: 'Jenis berkas (docType) wajib diisi.' };
      }
      return { message: "Jenis berkas harus bernilai 'akta', 'kk', 'foto', atau 'bukti_bayar'." };
    }
  })
});

const createSimplePpdbSchema = z.object({
  registrationMode: z.literal('ringkas').optional().default('ringkas'),
  academicYear: z.preprocess(
    stringWithDefault('2026/2027'),
    z
      .string({
        invalid_type_error: 'Tahun ajaran harus berupa teks.'
      })
      .trim()
      .regex(ACADEMIC_YEAR_REGEX, 'Format tahun ajaran harus YYYY/YYYY.')
  ),
  namaAnak: requiredTextField(2, 150, 'Nama anak'),
  namaOrangTua: requiredTextField(2, 150, 'Nama orang tua'),
  noTelepon: phoneField(
    GENERAL_PHONE_REGEX,
    'Nomor telepon',
    'Nomor telepon tidak valid. Gunakan format 08xxxxxxxxxx atau +628xxxxxxxxxx.'
  ),
  alamat: requiredTextField(5, 500, 'Alamat'),
  buktiBayar: z
    .preprocess((val) => (val === undefined ? null : val), documentClaimSchema.nullable())
    .default(null)
});

const attachPaymentProofSchema = z.object({
  regCode: z
    .string({
      required_error: 'Kode pendaftaran wajib diisi.',
      invalid_type_error: 'Kode pendaftaran harus berupa teks.'
    })
    .trim()
    .toUpperCase()
    .regex(/^ABA-\d{4}-\d{4,}$/, 'Format kode pendaftaran tidak valid (contoh: ABA-2026-0001).'),
  noTelepon: phoneField(
    GENERAL_PHONE_REGEX,
    'Nomor telepon',
    'Nomor telepon tidak valid. Gunakan nomor yang didaftarkan.'
  ),
  buktiBayar: documentClaimSchema
});

const createPaymentSubmissionSchema = z.object({
  academicYear: z.preprocess(
    stringWithDefault('2026/2027'),
    z
      .string({
        invalid_type_error: 'Tahun ajaran harus berupa teks.'
      })
      .trim()
      .regex(ACADEMIC_YEAR_REGEX, 'Format tahun ajaran harus YYYY/YYYY.')
  ),
  namaAnak: requiredTextField(2, 150, 'Nama anak'),
  namaOrangTua: requiredTextField(2, 150, 'Nama orang tua'),
  noWhatsapp: phoneField(
    WA_PHONE_REGEX,
    'Nomor WhatsApp',
    'Nomor WhatsApp harus diawali 08, 628, atau +628 dan terdiri dari 10 sampai 15 digit.'
  ),
  rencanaBayar: requiredTextField(2, 60, 'Skema pembayaran'),
  saluranBayar: requiredTextField(2, 80, 'Saluran pembayaran'),
  buktiBayar: z.object(
    {
      id: documentClaimSchema.shape.id,
      uploadToken: documentClaimSchema.shape.uploadToken
    },
    {
      required_error: 'Bukti pembayaran transfer wajib diunggah.',
      invalid_type_error: 'Bukti pembayaran transfer wajib diunggah dengan format yang valid.'
    }
  )
});

const checkPaymentSubmissionStatusSchema = z
  .object({
    paymentCode: z.preprocess(
      emptyStringToUndefined,
      z
        .string({
          invalid_type_error: 'Kode pembayaran harus berupa teks.'
        })
        .trim()
        .toUpperCase()
        .regex(PAYMENT_CODE_REGEX, 'Format kode pembayaran tidak valid (contoh: PAY-2026-0001).')
        .optional()
    ),
    noWhatsapp: z.preprocess(
      emptyStringToUndefined,
      phoneField(
        WA_PHONE_REGEX,
        'Nomor WhatsApp',
        'Nomor WhatsApp harus diawali 08, 628, atau +628 dan terdiri dari 10 sampai 15 digit.'
      ).optional()
    ),
    namaAnak: z.preprocess(
      emptyStringToUndefined,
      z
        .string({
          invalid_type_error: 'Nama anak harus berupa teks.'
        })
        .trim()
        .min(2, 'Nama anak minimal 2 karakter.')
        .max(150, 'Nama anak maksimal 150 karakter.')
        .optional()
    ),
    accessToken: z.preprocess(
      emptyStringToUndefined,
      z
        .string({
          invalid_type_error: 'Token akses pembayaran harus berupa teks.'
        })
        .trim()
        .min(32, 'Token akses pembayaran tidak valid.')
        .max(128, 'Token akses pembayaran tidak valid.')
        .optional()
    )
  })
  .superRefine((data, ctx) => {
    const hasCodeWithAuth = Boolean(data.paymentCode && (data.accessToken || data.noWhatsapp));
    const hasPhoneWithName = Boolean(data.noWhatsapp && data.namaAnak);

    if (hasCodeWithAuth || hasPhoneWithName) {
      return;
    }

    if (data.paymentCode && !data.noWhatsapp && !data.accessToken) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['noWhatsapp'],
        message: 'Nomor WhatsApp wajib diisi untuk mengecek status pembayaran.'
      });
      return;
    }

    if (!data.noWhatsapp) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['noWhatsapp'],
        message: 'Masukkan nomor WhatsApp yang digunakan saat mengirim bukti pembayaran.'
      });
    }

    if (!data.paymentCode && !data.namaAnak) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['namaAnak'],
        message: 'Masukkan nama anak atau kode pembayaran untuk mengecek status.'
      });
    }
  });

const paymentApprovalClaimSchema = z.object(
  {
    id: z
      .string({
        required_error: 'ID verifikasi pembayaran wajib diisi.',
        invalid_type_error: 'ID verifikasi pembayaran harus berupa UUID.'
      })
      .trim()
      .uuid('ID verifikasi pembayaran harus berupa UUID yang valid.'),
    paymentCode: z
      .string({
        required_error: 'Kode pembayaran wajib diisi.',
        invalid_type_error: 'Kode pembayaran harus berupa teks.'
      })
      .trim()
      .toUpperCase()
      .regex(PAYMENT_CODE_REGEX, 'Format kode pembayaran tidak valid (contoh: PAY-2026-0001).'),
    approvalToken: z
      .string({
        required_error: 'Token persetujuan admin wajib diisi.',
        invalid_type_error: 'Token persetujuan admin harus berupa teks.'
      })
      .trim()
      .min(32, 'Token persetujuan admin tidak valid.')
      .max(128, 'Token persetujuan admin tidak valid.')
  },
  {
    required_error: 'Bukti pembayaran wajib diverifikasi dan disetujui (ACC) admin terlebih dahulu sebelum mengirim pendaftaran.',
    invalid_type_error: 'Data persetujuan pembayaran tidak valid.'
  }
);

const createLegacyPpdbSchema = z
  .object({
    academicYear: z.preprocess(
      stringWithDefault('2026/2027'),
      z
        .string({
          invalid_type_error: 'Tahun ajaran harus berupa teks.'
        })
        .trim()
        .regex(ACADEMIC_YEAR_REGEX, 'Format tahun ajaran harus YYYY/YYYY.')
    ),
    kelompokBelajar: z.enum(PPDB_GROUPS, {
      errorMap: (issue) => {
        if (issue.code === 'invalid_type' && issue.received === 'undefined') {
          return { message: 'Kelompok belajar wajib dipilih.' };
        }
        return { message: "Kelompok belajar harus 'kelompok-a' atau 'kelompok-b'." };
      }
    }),
    programKelas: requiredTextField(3, 60, 'Program kelas'),
    ukuranHijau: uniformSizeField('Ukuran seragam hijau'),
    ukuranBatik: uniformSizeField('Ukuran seragam batik'),
    ukuranOlga: uniformSizeField('Ukuran seragam olahraga'),
    penghasilanSebulan: requiredTextField(2, 60, 'Penghasilan sebulan'),
    emailOrtu: z.preprocess(
      normalizeNullableString,
      z
        .string({
          invalid_type_error: 'Email orang tua harus berupa teks.'
        })
        .trim()
        .max(120, 'Email orang tua maksimal 120 karakter.')
        .email('Format email orang tua tidak valid.')
        .nullable()
    ),
    rencanaBayar: requiredTextField(2, 60, 'Skema pembayaran'),
    saluranBayar: requiredTextField(2, 80, 'Saluran pembayaran'),
    penandatanganPernyataan: z
      .preprocess(
        normalizeNullableString,
        z
          .enum(PPDB_SIGNERS, {
            errorMap: () => ({
              message: "Penanda tangan harus salah satu dari 'Ayah', 'Ibu', atau 'Wali Lainnya'."
            })
          })
          .nullable()
      )
      .default(null),
    persetujuan: z.boolean({
      required_error: 'Persetujuan pendaftaran wajib diisi.',
      invalid_type_error: 'Persetujuan pendaftaran harus berupa boolean.'
    }).refine((val) => val === true, {
      message: 'Anda harus menyetujui pernyataan kebenaran data pendaftaran.'
    }),
    anak: z.object(
      {
        namaAnak: requiredTextField(3, 150, 'Nama lengkap anak'),
        namaPanggilan: optionalNullableTextField(80, 'Nama panggilan anak').default(null),
        nikAnak: nikField('NIK anak'),
        jenisKelamin: z.enum(PPDB_GENDERS, {
          errorMap: (issue) => {
            if (issue.code === 'invalid_type' && issue.received === 'undefined') {
              return { message: 'Jenis kelamin anak wajib dipilih.' };
            }
            return { message: "Jenis kelamin harus 'Laki-laki' atau 'Perempuan'." };
          }
        }),
        agamaAnak: z.preprocess(
          stringWithDefault('Islam'),
          requiredTextField(2, 20, 'Agama anak')
        ),
        tempatLahir: requiredTextField(2, 100, 'Tempat lahir anak'),
        tanggalLahir: pastOrTodayDateField('Tanggal lahir anak'),
        alamatJalan: requiredTextField(5, 500, 'Alamat jalan'),
        alamatRt: requiredTextField(1, 5, 'RT'),
        alamatRw: requiredTextField(1, 5, 'RW'),
        desaKelurahan: requiredTextField(2, 100, 'Desa/kelurahan'),
        kecamatan: requiredTextField(2, 100, 'Kecamatan'),
        kabupaten: requiredTextField(2, 100, 'Kabupaten'),
        kodePos: optionalNullableTextField(10, 'Kode pos').default(null),
        noWhatsapp: phoneField(
          WA_PHONE_REGEX,
          'Nomor WhatsApp',
          'Nomor WhatsApp harus diawali 08, 628, atau +628 dan terdiri dari 10 sampai 15 digit.'
        ),
        jumlahSaudara: nullableIntField(0, 20, 'Jumlah saudara').default(null),
        statusAnak: z.preprocess(
          stringWithDefault('Orang Tua Lengkap'),
          requiredTextField(2, 40, 'Status anak')
        ),
        asalSekolah: optionalNullableTextField(150, 'Asal sekolah / PAUD').default(null)
      },
      {
        required_error: 'Data identitas anak wajib diisi.',
        invalid_type_error: 'Data identitas anak tidak valid.'
      }
    ),
    ayah: createParentSchema('Ayah Kandung', 'ayah'),
    ibu: createParentSchema('Ibu Kandung', 'ibu'),
    wali: z.preprocess(preprocessWali, waliObjectSchema.nullable()),
    keluargaKesehatan: z.preprocess(
      (val) => (val === undefined || val === null ? {} : val),
      familyHealthSchema
    ),
    riwayatPenyakit: z.preprocess(
      (val) => (val === undefined || val === null ? [] : val),
      z
        .array(diseaseItemSchema, {
          invalid_type_error: 'Riwayat penyakit harus berupa daftar.'
        })
        .max(5, 'Riwayat penyakit maksimal 5 baris.')
        .transform((rows) => rows.filter((row) => Boolean(row.jenisPenyakit)))
    ),
    paymentSubmission: paymentApprovalClaimSchema,
    documents: z.object(
      {
        akta: documentClaimSchema,
        kk: documentClaimSchema,
        foto: z
          .preprocess(
            (val) => (val === undefined ? null : val),
            documentClaimSchema.nullable()
          )
          .default(null),
        buktiBayar: z
          .preprocess(
            (val) => (val === undefined ? null : val),
            documentClaimSchema.nullable()
          )
          .default(null)
      },
      {
        required_error: 'Dokumen persyaratan Akta Kelahiran dan Kartu Keluarga wajib dilampirkan.',
        invalid_type_error: 'Format dokumen persyaratan tidak valid.'
      }
    )
  })
  .superRefine((data, ctx) => {
    if (data.penandatanganPernyataan === 'Wali Lainnya' && !data.wali) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['wali'],
        message: "Data wali wajib diisi apabila penanda tangan pernyataan adalah 'Wali Lainnya'."
      });
    }

    const docIds = [data.documents.akta.id, data.documents.kk.id];
    if (data.documents.foto) {
      docIds.push(data.documents.foto.id);
    }
    if (data.documents.buktiBayar) {
      docIds.push(data.documents.buktiBayar.id);
    }
    if (new Set(docIds).size !== docIds.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['documents'],
        message: 'Berkas yang dilampirkan tidak boleh sama antar kolom unggahan.'
      });
    }
  });

const searchFilterField = z.preprocess(
  emptyStringToUndefined,
  z
    .string({
      invalid_type_error: 'Kata kunci pencarian harus berupa teks.'
    })
    .trim()
    .max(120, 'Kata kunci pencarian maksimal 120 karakter.')
    .optional()
);

const statusFilterField = z.preprocess(
  emptyStringToUndefined,
  z
    .enum(PPDB_STATUSES, {
      errorMap: () => ({
        message: "Filter status harus salah satu dari 'baru', 'verifikasi', 'diterima', atau 'ditolak'."
      })
    })
    .optional()
);

const kelompokFilterField = z.preprocess(
  emptyStringToUndefined,
  z
    .enum(PPDB_GROUPS, {
      errorMap: () => ({
        message: "Filter kelompok harus 'kelompok-a' atau 'kelompok-b'."
      })
    })
    .optional()
);

const programFilterField = z.preprocess(
  emptyStringToUndefined,
  z
    .string({
      invalid_type_error: 'Filter program harus berupa teks.'
    })
    .trim()
    .max(60, 'Filter program maksimal 60 karakter.')
    .optional()
);

const listPpdbQuerySchema = z.object({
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
    .default(10),
  search: searchFilterField,
  status: statusFilterField,
  kelompok: kelompokFilterField,
  program: programFilterField,
  sortBy: z.preprocess(
    emptyStringToUndefined,
    z
      .enum(PPDB_SORT_FIELDS, {
        errorMap: () => ({
          message: "Kolom pengurutan harus salah satu dari 'created_at', 'nama_anak', 'reg_code', atau 'status'."
        })
      })
      .default('created_at')
  ),
  sortOrder: z.preprocess(
    (val) => {
      const normalized = emptyStringToUndefined(val);
      return typeof normalized === 'string' ? normalized.toLowerCase() : normalized;
    },
    z
      .enum(PPDB_SORT_ORDERS, {
        errorMap: () => ({
          message: "Urutan harus 'asc' atau 'desc'."
        })
      })
      .default('desc')
  )
});

const exportPpdbQuerySchema = z.object({
  search: searchFilterField,
  status: statusFilterField,
  kelompok: kelompokFilterField,
  program: programFilterField
});

const ppdbIdParamsSchema = z.object({
  id: z
    .string({
      required_error: 'ID pendaftaran wajib diisi.',
      invalid_type_error: 'ID pendaftaran harus berupa UUID.'
    })
    .trim()
    .uuid('ID pendaftaran harus berupa UUID yang valid.')
});

const docIdParamsSchema = z.object({
  docId: z
    .string({
      required_error: 'ID berkas wajib diisi.',
      invalid_type_error: 'ID berkas harus berupa UUID.'
    })
    .trim()
    .uuid('ID berkas harus berupa UUID yang valid.')
});

const updatePpdbStatusSchema = z.object({
  status: z.enum(PPDB_STATUSES, {
    errorMap: (issue) => {
      if (issue.code === 'invalid_type' && issue.received === 'undefined') {
        return { message: 'Status pendaftaran wajib diisi.' };
      }
      return {
        message: "Status harus salah satu dari 'baru', 'verifikasi', 'diterima', atau 'ditolak'."
      };
    }
  }),
  adminNotes: z.preprocess(
    normalizeOptionalNullablePatchString,
    z
      .string({
        invalid_type_error: 'Catatan admin harus berupa teks.'
      })
      .trim()
      .max(2000, 'Catatan admin maksimal 2000 karakter.')
      .nullable()
      .optional()
  )
});

const listAdminPaymentSubmissionsQuerySchema = z.object({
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
    .default(10),
  search: searchFilterField,
  status: z.preprocess(
    emptyStringToUndefined,
    z
      .enum(PPDB_PAYMENT_STATUSES, {
        errorMap: () => ({
          message: "Filter status pembayaran harus salah satu dari 'menunggu', 'disetujui', atau 'ditolak'."
        })
      })
      .optional()
  )
});

const paymentSubmissionIdParamsSchema = z.object({
  id: z
    .string({
      required_error: 'ID pengajuan pembayaran wajib diisi.',
      invalid_type_error: 'ID pengajuan pembayaran harus berupa UUID.'
    })
    .trim()
    .uuid('ID pengajuan pembayaran harus berupa UUID yang valid.')
});

const reviewPaymentSubmissionSchema = z.object({
  status: z.enum(PPDB_PAYMENT_STATUSES, {
    errorMap: (issue) => {
      if (issue.code === 'invalid_type' && issue.received === 'undefined') {
        return { message: 'Status verifikasi pembayaran wajib diisi.' };
      }
      return {
        message: "Status verifikasi pembayaran harus salah satu dari 'menunggu', 'disetujui', atau 'ditolak'."
      };
    }
  }),
  adminNotes: z.preprocess(
    normalizeOptionalNullablePatchString,
    z
      .string({
        invalid_type_error: 'Catatan admin harus berupa teks.'
      })
      .trim()
      .max(2000, 'Catatan admin maksimal 2000 karakter.')
      .nullable()
      .optional()
  )
});

const createPpdbSchema = {
  safeParse(rawValue) {
    const isSimple =
      rawValue &&
      typeof rawValue === 'object' &&
      !Array.isArray(rawValue) &&
      !rawValue.anak &&
      (rawValue.registrationMode === 'ringkas' ||
        rawValue.namaAnak !== undefined ||
        rawValue.namaOrangTua !== undefined ||
        rawValue.noTelepon !== undefined);

    if (isSimple) {
      return createSimplePpdbSchema.safeParse(rawValue);
    }

    const legacyResult = createLegacyPpdbSchema.safeParse(rawValue);
    if (legacyResult.success) {
      return {
        success: true,
        data: {
          registrationMode: 'lengkap',
          ...legacyResult.data
        }
      };
    }
    return legacyResult;
  }
};

module.exports = {
  PPDB_DOC_TYPES,
  PPDB_STATUSES,
  PPDB_PAYMENT_STATUSES,
  PPDB_GROUPS,
  PPDB_UNIFORM_SIZES,
  PPDB_GENDERS,
  PPDB_SIGNERS,
  PPDB_SORT_FIELDS,
  PPDB_SORT_ORDERS,
  uploadPpdbBodySchema,
  createSimplePpdbSchema,
  createLegacyPpdbSchema,
  createPpdbSchema,
  attachPaymentProofSchema,
  createPaymentSubmissionSchema,
  checkPaymentSubmissionStatusSchema,
  listAdminPaymentSubmissionsQuerySchema,
  paymentSubmissionIdParamsSchema,
  reviewPaymentSubmissionSchema,
  listPpdbQuerySchema,
  exportPpdbQuerySchema,
  ppdbIdParamsSchema,
  docIdParamsSchema,
  updatePpdbStatusSchema
};
