(function () {
  'use strict';

  var ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
  var ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
  var MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
  var PHONE_REGEX = /^(0|\+?62)[0-9]{7,14}$/;
  var REG_CODE_REGEX = /^ABA-\d{4}-\d{4,}$/i;

  function toast(message, type) {
    if (window.ABA && typeof window.ABA.toast === 'function') {
      window.ABA.toast(message, type);
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripPhoneFormatting(val) {
    return String(val || '').replace(/[\s\-()]/g, '');
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function setFieldError(field, errorEl, message, dropzone) {
    if (field) {
      if (message) {
        field.setAttribute('aria-invalid', 'true');
        field.classList.add('is-error');
      } else {
        field.removeAttribute('aria-invalid');
        field.classList.remove('is-error');
      }
    }
    if (dropzone) {
      dropzone.classList.toggle('is-error', Boolean(message));
    }
    if (errorEl) {
      errorEl.textContent = message || '';
      errorEl.hidden = !message;
    }
  }

  // 1. Copy-to-clipboard handler
  document.querySelectorAll('[data-copy-text]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy-text') || '';
      if (!text || text.indexOf('[') === 0) {
        toast('Nomor rekening resmi belum diisi. Konfirmasi langsung ke Tata Usaha sekolah.', 'info');
        return;
      }
      var successMsg = btn.getAttribute('data-copy-message') || 'Teks berhasil disalin.';

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(
          function () {
            toast(successMsg, 'success');
          },
          function () {
            fallbackCopy(text, successMsg);
          }
        );
      } else {
        fallbackCopy(text, successMsg);
      }
    });
  });

  function fallbackCopy(text, successMsg) {
    var temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand('copy');
      toast(successMsg, 'success');
    } catch (e) {
      toast('Tidak dapat menyalin otomatis. Silakan salin manual: ' + text, 'warning');
    }
    document.body.removeChild(temp);
  }

  // 1b. Interactive Payment Tabs (ppdb.html)
  var PAYMENT_CHANNELS = {
    bsi: {
      name: 'Bank Syariah Indonesia (BSI)',
      number: '7297224586',
      raw: '7297224586',
      holder: 'Putri Mardika Margayanti',
      role: "*Bendahara PPDB BA 'Aisyiyah Pacitan",
      copyMessage: 'Nomor rekening BSI (7297224586) berhasil disalin.',
    },
    bri: {
      name: 'Bank Rakyat Indonesia (BRI)',
      number: '006701006532536',
      raw: '006701006532536',
      holder: 'Putri Mardika Margayanti',
      role: "*Bendahara PPDB BA 'Aisyiyah Pacitan",
      copyMessage: 'Nomor rekening BRI (006701006532536) berhasil disalin.',
    },
  };

  var payTabs = document.querySelectorAll('[data-pay-tab]');
  var payBankPanel = document.getElementById('pay-panel-bank');
  var payBankName = document.getElementById('pay-bank-name');
  var payBankNum = document.getElementById('pay-bank-number');
  var payBankHolder = document.getElementById('pay-bank-holder');
  var payBankRole = document.getElementById('pay-bank-role');
  var payBankCopy = document.getElementById('pay-bank-copy');

  if (payTabs.length > 0) {
    payTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var key = tab.getAttribute('data-pay-tab');
        payTabs.forEach(function (t) {
          var active = t === tab;
          t.setAttribute('aria-selected', String(active));
          t.classList.toggle('btn-primary', active);
          t.classList.toggle('btn-secondary', !active);
        });

        if (PAYMENT_CHANNELS[key]) {
          if (payBankPanel) payBankPanel.hidden = false;
          if (payBankName) payBankName.textContent = PAYMENT_CHANNELS[key].name;
          if (payBankNum) payBankNum.textContent = PAYMENT_CHANNELS[key].number;
          if (payBankHolder) payBankHolder.textContent = PAYMENT_CHANNELS[key].holder;
          if (payBankRole) payBankRole.textContent = PAYMENT_CHANNELS[key].role;
          if (payBankCopy) {
            payBankCopy.setAttribute('data-copy-text', PAYMENT_CHANNELS[key].raw);
            payBankCopy.setAttribute('data-copy-message', PAYMENT_CHANNELS[key].copyMessage);
          }
        }
      });
    });
  }

  // 2. WAI-ARIA FAQ Accordion & Category Filter
  document.querySelectorAll('[data-accordion-trigger]').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      var targetId = trigger.getAttribute('aria-controls');
      var panel = targetId ? document.getElementById(targetId) : null;
      if (!panel) return;

      var isExpanded = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', String(!isExpanded));
      panel.hidden = isExpanded;
    });
  });

  var faqFilterBtns = document.querySelectorAll('[data-faq-filter]');
  var faqItems = document.querySelectorAll('[data-faq-item]');
  if (faqFilterBtns.length > 0 && faqItems.length > 0) {
    faqFilterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.getAttribute('data-faq-filter') || 'semua';

        faqFilterBtns.forEach(function (b) {
          var active = b === btn;
          b.setAttribute('aria-pressed', String(active));
          b.classList.toggle('btn-primary', active);
          b.classList.toggle('btn-secondary', !active);
        });

        faqItems.forEach(function (item) {
          var itemCat = item.getAttribute('data-category');
          item.hidden = cat !== 'semua' && itemCat !== cat;
        });
      });
    });
  }

  // 2b. Contact Form (Homepage #kontak section)
  var contactForm = document.getElementById('contact-form');
  if (contactForm) {
    var cName = document.getElementById('kontak-nama');
    var cTarget = document.getElementById('kontak-tujuan');
    var cTopic = document.getElementById('kontak-topik');
    var cMsg = document.getElementById('kontak-pesan');
    var cSuccess = document.getElementById('contact-success');
    var cWaDirect = document.getElementById('contact-wa-direct');
    var cSubmitBtn = contactForm.querySelector('button[type="submit"]');
    var contactSubmitting = false;

    function setContactErr(field, errId, msg) {
      var errEl = errId ? document.getElementById(errId) : null;
      setFieldError(field, errEl, msg, null);
    }

    [
      [cName, 'err-kontak-nama'],
      [cTarget, 'err-kontak-tujuan'],
      [cMsg, 'err-kontak-pesan'],
    ].forEach(function (pair) {
      if (!pair[0]) return;
      pair[0].addEventListener('input', function () {
        setContactErr(pair[0], pair[1], '');
      });
    });

    contactForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (contactSubmitting) return;

      var firstErr = null;
      var nameErr = !cName || cName.value.trim().length < 2 ? 'Masukkan nama lengkap Anda.' : '';
      setContactErr(cName, 'err-kontak-nama', nameErr);
      if (nameErr && !firstErr) firstErr = cName;

      var targetErr =
        !cTarget || cTarget.value.trim().length < 5
          ? 'Masukkan nomor WhatsApp atau email yang dapat dihubungi.'
          : '';
      setContactErr(cTarget, 'err-kontak-tujuan', targetErr);
      if (targetErr && !firstErr) firstErr = cTarget;

      var msgErr =
        !cMsg || cMsg.value.trim().length < 10 ? 'Tuliskan pesan minimal 10 karakter.' : '';
      setContactErr(cMsg, 'err-kontak-pesan', msgErr);
      if (msgErr && !firstErr) firstErr = cMsg;

      if (firstErr) {
        if (cSuccess) cSuccess.hidden = true;
        firstErr.focus();
        toast('Mohon lengkapi formulir hubungi kami terlebih dahulu.', 'warning');
        return;
      }

      if (!window.ABA_API) {
        toast('Layanan API belum siap. Muat ulang halaman lalu coba lagi.', 'warning');
        return;
      }

      var submittedName = cName.value.trim();
      var submittedContact = cTarget.value.trim();
      var submittedTopic = cTopic ? cTopic.value : 'Lainnya';
      var submittedMessage = cMsg.value.trim();
      var origContactBtnHtml = cSubmitBtn ? cSubmitBtn.innerHTML : '';

      contactSubmitting = true;
      if (cSubmitBtn) {
        cSubmitBtn.disabled = true;
        cSubmitBtn.textContent = 'Mengirim pesan...';
      }

      try {
        var res = await window.ABA_API.submitContact({
          senderName: submittedName,
          senderContact: submittedContact,
          topic: submittedTopic,
          message: submittedMessage,
        });

        if (cWaDirect && window.SCHOOL_CONFIG) {
          var waText =
            "Assalamu'alaikum, saya " +
            submittedName +
            ' (' +
            submittedContact +
            ').\nTopik: ' +
            (submittedTopic || 'Umum') +
            '\nPesan: ' +
            submittedMessage;
          cWaDirect.setAttribute(
            'href',
            'https://wa.me/' + window.SCHOOL_CONFIG.whatsappNumber + '?text=' + encodeURIComponent(waText)
          );
        }

        if (cSuccess) {
          var successParagraphs = cSuccess.querySelectorAll('p');
          if (successParagraphs[0]) {
            successParagraphs[0].textContent = 'Pesan berhasil tersimpan!';
          }
          if (successParagraphs[1]) {
            successParagraphs[1].textContent =
              'Pesan Anda sudah tersimpan di sistem sekolah untuk ditindaklanjuti admin. Anda juga dapat meneruskannya langsung via WhatsApp resmi sekolah di bawah ini.';
          }
          cSuccess.hidden = false;
        }

        if (cName) cName.value = '';
        if (cTarget) cTarget.value = '';
        if (cMsg) cMsg.value = '';

        toast((res && res.message) || 'Pesan Anda berhasil dikirim dan tersimpan.', 'success');
      } catch (err) {
        if (cSuccess) cSuccess.hidden = true;
        var firstServerErrField = null;
        if (err && Array.isArray(err.errors)) {
          var contactFieldMap = {
            senderName: [cName, 'err-kontak-nama'],
            senderContact: [cTarget, 'err-kontak-tujuan'],
            message: [cMsg, 'err-kontak-pesan'],
          };
          err.errors.forEach(function (item) {
            var target = item && contactFieldMap[item.field];
            if (target) {
              setContactErr(target[0], target[1], item.message);
              if (!firstServerErrField && target[0]) firstServerErrField = target[0];
            }
          });
        }
        if (firstServerErrField) firstServerErrField.focus();
        toast((err && err.message) || 'Gagal mengirim pesan. Silakan coba lagi.', 'warning');
      } finally {
        contactSubmitting = false;
        if (cSubmitBtn) {
          cSubmitBtn.disabled = false;
          cSubmitBtn.innerHTML = origContactBtnHtml;
        }
      }
    });
  }

  // Reusable Image Upload Preview Helper (Bukti Pembayaran)
  function createImageProofPicker(options) {
    var input = options.input;
    var dropzone = options.dropzone;
    var previewContainer = options.previewContainer;
    var errorEl = options.errorEl;
    var required = Boolean(options.required);
    var activeObjectUrl = null;
    var cachedUpload = null;

    function revokePreview() {
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
        activeObjectUrl = null;
      }
    }

    function clearSelection() {
      revokePreview();
      cachedUpload = null;
      if (input) input.value = '';
      if (dropzone) dropzone.classList.remove('has-file');
      if (previewContainer) {
        previewContainer.innerHTML = '';
        previewContainer.hidden = true;
      }
      setFieldError(input, errorEl, '', dropzone);
    }

    function validate(forceRequired) {
      var isReq = forceRequired !== undefined ? Boolean(forceRequired) : required;
      var files = input && input.files;
      if (!files || files.length === 0) {
        revokePreview();
        cachedUpload = null;
        if (dropzone) dropzone.classList.remove('has-file');
        if (previewContainer) {
          previewContainer.innerHTML = '';
          previewContainer.hidden = true;
        }
        if (isReq) {
          setFieldError(input, errorEl, 'Silakan pilih foto bukti pembayaran terlebih dahulu.', dropzone);
          return false;
        }
        setFieldError(input, errorEl, '', dropzone);
        return true;
      }

      var file = files[0];
      var lowerName = String(file.name || '').toLowerCase();
      var validExt = ALLOWED_IMAGE_EXTENSIONS.some(function (ext) {
        return lowerName.endsWith(ext);
      });
      var validMime = !file.type || ALLOWED_IMAGE_MIMES.indexOf(file.type.toLowerCase()) !== -1;

      if (!validExt || !validMime) {
        clearSelection();
        setFieldError(input, errorEl, 'Format file harus gambar JPG, PNG, atau WebP.', dropzone);
        return false;
      }

      if (file.size <= 0) {
        clearSelection();
        setFieldError(input, errorEl, 'File gambar tidak boleh kosong.', dropzone);
        return false;
      }

      if (file.size > MAX_FILE_BYTES) {
        clearSelection();
        setFieldError(input, errorEl, 'Ukuran foto bukti pembayaran maksimal 2 MB.', dropzone);
        return false;
      }

      setFieldError(input, errorEl, '', dropzone);
      if (dropzone) dropzone.classList.add('has-file');

      var sig = file.name + ':' + file.size + ':' + file.lastModified;
      if (cachedUpload && cachedUpload.signature !== sig) {
        cachedUpload = null;
      }

      if (previewContainer) {
        revokePreview();
        activeObjectUrl = URL.createObjectURL(file);
        previewContainer.hidden = false;
        previewContainer.innerHTML = '';

        var card = document.createElement('div');
        card.className = 'rounded-sm bg-white border border-sage-200 p-3 space-y-3';

        var imgWrap = document.createElement('div');
        imgWrap.className = 'rounded-sm overflow-hidden border border-sage-100 bg-cream max-h-60 flex items-center justify-center';
        var img = document.createElement('img');
        img.src = activeObjectUrl;
        img.alt = 'Pratinjau foto bukti pembayaran ' + file.name;
        img.className = 'max-h-60 w-auto object-contain';
        imgWrap.appendChild(img);

        var row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-3 text-xs';

        var meta = document.createElement('div');
        meta.className = 'min-w-0';
        var nameEl = document.createElement('p');
        nameEl.className = 'font-semibold text-ink truncate';
        nameEl.textContent = file.name;
        var sizeEl = document.createElement('p');
        sizeEl.className = 'text-sage-700 font-medium';
        sizeEl.textContent = formatBytes(file.size) + ' - Siap dikirim';
        meta.appendChild(nameEl);
        meta.appendChild(sizeEl);

        var removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'shrink-0 min-h-[44px] px-3.5 rounded-full border border-sage-200 text-xs font-semibold text-ink hover:bg-sage-50';
        removeBtn.textContent = 'Hapus Foto';
        removeBtn.addEventListener('click', function () {
          clearSelection();
          if (input) input.focus();
        });

        row.appendChild(meta);
        row.appendChild(removeBtn);
        card.appendChild(imgWrap);
        card.appendChild(row);
        previewContainer.appendChild(card);
      }

      return true;
    }

    async function ensureUploaded() {
      var files = input && input.files;
      if (!files || files.length === 0) return null;
      var file = files[0];
      var sig = file.name + ':' + file.size + ':' + file.lastModified;
      if (cachedUpload && cachedUpload.signature === sig) {
        return {
          id: cachedUpload.id,
          uploadToken: cachedUpload.uploadToken,
        };
      }
      var uploadRes = await window.ABA_API.uploadPpdbDocument(file, 'bukti_bayar');
      var uploaded = uploadRes && uploadRes.data;
      if (!uploaded || !uploaded.id || !uploaded.uploadToken) {
        throw { message: 'Gagal memverifikasi hasil unggahan bukti pembayaran.' };
      }
      cachedUpload = {
        signature: sig,
        id: uploaded.id,
        uploadToken: uploaded.uploadToken,
      };
      return {
        id: uploaded.id,
        uploadToken: uploaded.uploadToken,
      };
    }

    if (input) {
      input.addEventListener('change', function () {
        validate(false);
      });
    }

    return {
      validate: validate,
      clear: clearSelection,
      ensureUploaded: ensureUploaded,
      hasFile: function () {
        return Boolean(input && input.files && input.files.length > 0);
      },
    };
  }

  // 3. Simplified 4-Field PPDB Form + Integrated Payment Proof Upload
  var form = document.getElementById('ppdb-form');
  var modal = document.getElementById('ppdb-modal');
  var modalCode = document.getElementById('ppdb-modal-code');
  var modalTitle = document.getElementById('ppdb-modal-title');
  var modalSummary = document.getElementById('ppdb-modal-summary');
  var modalNotice = document.getElementById('ppdb-modal-notice');
  var modalWa = document.getElementById('ppdb-modal-wa');
  var modalClose = document.getElementById('ppdb-modal-close');
  var modalDone = document.getElementById('ppdb-modal-done');

  var proofRegCodeInput = document.getElementById('proof-reg-code');
  var proofPhoneInput = document.getElementById('proof-phone');

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalDone) modalDone.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });
  }

  if (form) {
    var namaAnakInput = document.getElementById('nama-anak');
    var namaOrtuInput = document.getElementById('nama-orang-tua');
    var noTelpInput = document.getElementById('no-telepon');
    var alamatInput = document.getElementById('alamat');
    var submitBtn = document.getElementById('ppdb-submit-btn');
    var resetBtn = document.getElementById('ppdb-reset-btn');
    var isSubmitting = false;

    var mainProofPicker = createImageProofPicker({
      input: document.getElementById('doc-bukti-bayar'),
      dropzone: document.getElementById('dropzone-bukti-bayar'),
      previewContainer: document.getElementById('preview-bukti-bayar'),
      errorEl: document.getElementById('err-doc-bukti-bayar'),
      required: false,
    });

    [
      [namaAnakInput, 'err-nama-anak'],
      [namaOrtuInput, 'err-nama-orang-tua'],
      [noTelpInput, 'err-no-telepon'],
      [alamatInput, 'err-alamat'],
    ].forEach(function (pair) {
      if (!pair[0]) return;
      pair[0].addEventListener('input', function () {
        setFieldError(pair[0], document.getElementById(pair[1]), '');
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        mainProofPicker.clear();
        [
          [namaAnakInput, 'err-nama-anak'],
          [namaOrtuInput, 'err-nama-orang-tua'],
          [noTelpInput, 'err-no-telepon'],
          [alamatInput, 'err-alamat'],
        ].forEach(function (pair) {
          setFieldError(pair[0], document.getElementById(pair[1]), '');
        });
      });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      var firstErr = null;
      var namaAnak = namaAnakInput ? namaAnakInput.value.trim() : '';
      var namaOrangTua = namaOrtuInput ? namaOrtuInput.value.trim() : '';
      var noTelepon = noTelpInput ? noTelpInput.value.trim() : '';
      var alamat = alamatInput ? alamatInput.value.trim() : '';

      var errAnak = namaAnak.length < 2 ? 'Nama anak wajib diisi (minimal 2 karakter).' : '';
      setFieldError(namaAnakInput, document.getElementById('err-nama-anak'), errAnak);
      if (errAnak && !firstErr) firstErr = namaAnakInput;

      var errOrtu = namaOrangTua.length < 2 ? 'Nama orang tua wajib diisi (minimal 2 karakter).' : '';
      setFieldError(namaOrtuInput, document.getElementById('err-nama-orang-tua'), errOrtu);
      if (errOrtu && !firstErr) firstErr = namaOrtuInput;

      var errTelp = !PHONE_REGEX.test(stripPhoneFormatting(noTelepon))
        ? 'Masukkan nomor telepon / WhatsApp aktif yang valid (contoh: 081234567890).'
        : '';
      setFieldError(noTelpInput, document.getElementById('err-no-telepon'), errTelp);
      if (errTelp && !firstErr) firstErr = noTelpInput;

      var errAlamat = alamat.length < 5 ? 'Alamat tempat tinggal wajib diisi (minimal 5 karakter).' : '';
      setFieldError(alamatInput, document.getElementById('err-alamat'), errAlamat);
      if (errAlamat && !firstErr) firstErr = alamatInput;

      var proofOk = mainProofPicker.validate(false);
      if (!proofOk && !firstErr) {
        firstErr = document.getElementById('doc-bukti-bayar');
      }

      if (firstErr) {
        firstErr.focus();
        toast('Mohon periksa kembali kolom pendaftaran yang belum lengkap.', 'warning');
        return;
      }

      if (!window.ABA_API) {
        toast('Layanan pendaftaran sedang tidak tersedia. Muat ulang halaman lalu coba lagi.', 'warning');
        return;
      }

      var origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = mainProofPicker.hasFile()
          ? 'Mengunggah bukti & menyimpan...'
          : 'Mengirim pendaftaran...';
      }

      try {
        var buktiClaim = null;
        if (mainProofPicker.hasFile()) {
          buktiClaim = await mainProofPicker.ensureUploaded();
        }

        var res = await window.ABA_API.submitPpdbRegistration({
          registrationMode: 'ringkas',
          namaAnak: namaAnak,
          namaOrangTua: namaOrangTua,
          noTelepon: noTelepon,
          alamat: alamat,
          buktiBayar: buktiClaim,
        });

        var saved = (res && res.data) || {};
        var regCode = saved.regCode || 'ABA-2026-0001';
        var hasProof = Boolean(saved.hasPaymentProof || buktiClaim);

        if (modalCode) modalCode.textContent = regCode;
        if (modalTitle) {
          modalTitle.textContent = hasProof
            ? 'Pendaftaran & Bukti Pembayaran Berhasil Dikirim'
            : 'Pendaftaran Siswa Berhasil Dikirim';
        }
        if (modalSummary) {
          var rows = [
            ['Nama Anak', namaAnak],
            ['Nama Orang Tua', namaOrangTua],
            ['Nomor Telepon', noTelepon],
            ['Alamat', alamat],
            [
              'Bukti Pembayaran',
              hasProof
                ? 'Sudah diunggah & terhubung dengan data pendaftaran'
                : 'Belum diunggah (dapat diunggah setelah transfer di bagian Pembayaran)',
            ],
          ];
          modalSummary.innerHTML = rows
            .map(function (pair) {
              return (
                '<div class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 text-sm">' +
                '<dt class="text-muted font-medium">' +
                escapeHtml(pair[0]) +
                '</dt>' +
                '<dd class="font-semibold text-ink sm:text-right">' +
                escapeHtml(pair[1]) +
                '</dd>' +
                '</div>'
              );
            })
            .join('');
        }
        if (modalNotice) {
          modalNotice.innerHTML = hasProof
            ? '<strong>Bukti Pembayaran Terkirim:</strong> Data pendaftaran dan foto bukti transfer Anda sudah tersimpan dan terhubung di sistem sekolah. Wawancara calon siswa akan dilaksanakan pada saat pembagian rapor dengan pendampingan para guru TK.'
            : '<strong>Simpan Kode Pendaftaran Anda:</strong> Gunakan kode <code>' +
              escapeHtml(regCode) +
              '</code> apabila Bapak/Ibu ingin mengunggah foto bukti transfer setelah melakukan pembayaran, atau konfirmasi langsung ke Tata Usaha sekolah.';
        }

        if (modalWa && window.SCHOOL_CONFIG) {
          var waLines = [
            "Assalamu'alaikum, saya telah mendaftar PPDB Bustanul Athfal 'Aisyiyah Pacitan.",
            'Kode Pendaftaran: ' + regCode,
            'Nama Anak: ' + namaAnak,
            'Nama Orang Tua: ' + namaOrangTua,
            'No. Telepon: ' + noTelepon,
            'Alamat: ' + alamat,
            'Bukti Transfer: ' + (hasProof ? 'Sudah diunggah melalui website' : 'Menyusul / Cash di TU'),
          ];
          modalWa.setAttribute(
            'href',
            'https://wa.me/' +
              window.SCHOOL_CONFIG.whatsappNumber +
              '?text=' +
              encodeURIComponent(waLines.join('\n'))
          );
        }

        // Pre-fill post-registration payment proof uploader if proof not attached yet
        if (!hasProof) {
          if (proofRegCodeInput) proofRegCodeInput.value = regCode;
          if (proofPhoneInput) proofPhoneInput.value = noTelepon;
        }

        form.reset();
        mainProofPicker.clear();

        if (modal) {
          modal.hidden = false;
          document.body.style.overflow = 'hidden';
          if (modalClose) modalClose.focus();
        }

        toast(
          hasProof
            ? 'Pendaftaran dan bukti pembayaran berhasil dikirim!'
            : 'Pendaftaran siswa berhasil dikirim! Kode: ' + regCode,
          'success'
        );
      } catch (err) {
        if (err && Array.isArray(err.errors)) {
          var fieldMap = {
            namaAnak: [namaAnakInput, 'err-nama-anak'],
            namaOrangTua: [namaOrtuInput, 'err-nama-orang-tua'],
            noTelepon: [noTelpInput, 'err-no-telepon'],
            alamat: [alamatInput, 'err-alamat'],
            buktiBayar: [document.getElementById('doc-bukti-bayar'), 'err-doc-bukti-bayar'],
          };
          var firstServerField = null;
          err.errors.forEach(function (item) {
            var mapped = item && fieldMap[item.field];
            if (mapped) {
              setFieldError(mapped[0], document.getElementById(mapped[1]), item.message);
              if (!firstServerField && mapped[0]) firstServerField = mapped[0];
            }
          });
          if (firstServerField) firstServerField.focus();
        }
        toast((err && err.message) || 'Gagal mengirim pendaftaran. Silakan coba lagi.', 'warning');
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origBtnHtml;
          if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons({ nodes: [submitBtn] });
          }
        }
      }
    });
  }

  // 4. Standalone Payment Proof Upload Form (for parents who transfer after registering)
  var proofForm = document.getElementById('payment-proof-form');
  if (proofForm) {
    var proofSubmitBtn = document.getElementById('proof-submit-btn');
    var proofSuccessBox = document.getElementById('proof-success');
    var proofSuccessMsg = document.getElementById('proof-success-msg');
    var isUploadingProof = false;

    var standalonePicker = createImageProofPicker({
      input: document.getElementById('proof-file-input'),
      dropzone: document.getElementById('dropzone-proof-standalone'),
      previewContainer: document.getElementById('preview-proof-standalone'),
      errorEl: document.getElementById('err-proof-file'),
      required: true,
    });

    if (proofRegCodeInput) {
      proofRegCodeInput.addEventListener('input', function () {
        setFieldError(proofRegCodeInput, document.getElementById('err-proof-reg-code'), '');
      });
    }
    if (proofPhoneInput) {
      proofPhoneInput.addEventListener('input', function () {
        setFieldError(proofPhoneInput, document.getElementById('err-proof-phone'), '');
      });
    }

    proofForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isUploadingProof) return;
      if (proofSuccessBox) proofSuccessBox.hidden = true;

      var firstErr = null;
      var regCode = proofRegCodeInput ? proofRegCodeInput.value.trim().toUpperCase() : '';
      var phone = proofPhoneInput ? proofPhoneInput.value.trim() : '';

      var errCode = !REG_CODE_REGEX.test(regCode)
        ? 'Masukkan kode pendaftaran yang valid (contoh: ABA-2026-0001).'
        : '';
      setFieldError(proofRegCodeInput, document.getElementById('err-proof-reg-code'), errCode);
      if (errCode && !firstErr) firstErr = proofRegCodeInput;

      var errPhone = !PHONE_REGEX.test(stripPhoneFormatting(phone))
        ? 'Masukkan nomor telepon yang digunakan saat mendaftar.'
        : '';
      setFieldError(proofPhoneInput, document.getElementById('err-proof-phone'), errPhone);
      if (errPhone && !firstErr) firstErr = proofPhoneInput;

      var fileValid = standalonePicker.validate(true);
      if (!fileValid && !firstErr) {
        firstErr = document.getElementById('proof-file-input');
      }

      if (firstErr) {
        firstErr.focus();
        toast('Lengkapi kode pendaftaran, nomor telepon, dan foto bukti transfer.', 'warning');
        return;
      }

      if (!window.ABA_API) {
        toast('Layanan server belum siap. Muat ulang halaman lalu coba lagi.', 'warning');
        return;
      }

      var origHtml = proofSubmitBtn ? proofSubmitBtn.innerHTML : '';
      isUploadingProof = true;
      if (proofSubmitBtn) {
        proofSubmitBtn.disabled = true;
        proofSubmitBtn.textContent = 'Mengirim bukti pembayaran...';
      }

      try {
        var uploadedClaim = await standalonePicker.ensureUploaded();
        var linkRes = await window.ABA_API.attachPpdbPaymentProof({
          regCode: regCode,
          noTelepon: phone,
          buktiBayar: uploadedClaim,
        });

        var linked = (linkRes && linkRes.data) || {};
        if (proofSuccessMsg) {
          proofSuccessMsg.textContent =
            'Bukti pembayaran untuk ' +
            (linked.namaAnak || 'calon siswa') +
            ' (Kode ' +
            (linked.regCode || regCode) +
            ') berhasil dikirim dan terhubung dengan data pendaftaran siswa.';
        }
        if (proofSuccessBox) proofSuccessBox.hidden = false;

        proofForm.reset();
        standalonePicker.clear();
        toast('Bukti pembayaran berhasil dikirim!', 'success');
      } catch (err) {
        toast(
          (err && err.message) || 'Gagal mengunggah bukti pembayaran. Periksa kode pendaftaran dan nomor telepon Anda.',
          'warning'
        );
      } finally {
        isUploadingProof = false;
        if (proofSubmitBtn) {
          proofSubmitBtn.disabled = false;
          proofSubmitBtn.innerHTML = origHtml;
          if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons({ nodes: [proofSubmitBtn] });
          }
        }
      }
    });
  }
})();
