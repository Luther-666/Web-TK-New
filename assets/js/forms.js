(function () {
  'use strict';

  var ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
  var MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

  function toast(message, type) {
    if (window.ABA && typeof window.ABA.toast === 'function') {
      window.ABA.toast(message, type);
    }
  }

  // 1. Copy-to-clipboard handler (honest check for placeholder bank numbers)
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

  // 1b. Interactive Payment Tabs & Form Channel Instructions (ppdb.html)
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

  var channelDetailBox = document.getElementById('payment-channel-detail');
  var CHANNEL_INSTRUCTIONS = {
    'Transfer Bank BSI':
      "Transfer ke Bank Syariah Indonesia (BSI) No. Rek. <code>7297224586</code> a.n. <strong>Putri Mardika Margayanti</strong> (Bendahara PPDB BA 'Aisyiyah Pacitan), cantumkan berita <code>PPDB26_Nama Anak</code>, lalu unggah foto bukti transfer pada kolom di bawah atau di bagian Pembayaran (atau kirim via WhatsApp).",
    'Transfer Bank BRI':
      "Transfer ke Bank Rakyat Indonesia (BRI) No. Rek. <code>006701006532536</code> a.n. <strong>Putri Mardika Margayanti</strong> (Bendahara PPDB BA 'Aisyiyah Pacitan), cantumkan berita <code>PPDB26_Nama Anak</code>, lalu unggah foto bukti transfer pada kolom di bawah atau di bagian Pembayaran (atau kirim via WhatsApp).",
    'Tunai di Loket TU Sekolah':
      "Lakukan pembayaran tunai (cash) langsung melalui admin / Tata Usaha BA 'Aisyiyah Pacitan pada jam kerja Senin - Sabtu dan simpan kuitansi resmi dari bendahara.",
  };

  document.querySelectorAll('input[name="saluran_bayar"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (channelDetailBox && radio.checked) {
        var instr = CHANNEL_INSTRUCTIONS[radio.value] || '';
        channelDetailBox.innerHTML = '<strong>Instruksi:</strong> ' + instr;
      }
    });
  });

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
      if (field) {
        field.classList.toggle('is-error', Boolean(msg));
        if (msg) field.setAttribute('aria-invalid', 'true');
        else field.removeAttribute('aria-invalid');
      }
      if (errEl) {
        errEl.textContent = msg || '';
        errEl.hidden = !msg;
      }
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

      var targetErr = !cTarget || cTarget.value.trim().length < 5 ? 'Masukkan nomor WhatsApp atau email yang dapat dihubungi.' : '';
      setContactErr(cTarget, 'err-kontak-tujuan', targetErr);
      if (targetErr && !firstErr) firstErr = cTarget;

      var msgErr = !cMsg || cMsg.value.trim().length < 10 ? 'Tuliskan pesan minimal 10 karakter.' : '';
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
              if (!firstServerErrField && target[0]) {
                firstServerErrField = target[0];
              }
            }
          });
        }
        if (firstServerErrField) {
          firstServerErrField.focus();
        }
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

  // 2c. Reusable Image Proof Picker & Standalone Payment Proof Uploader
  var ALLOWED_PROOF_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
  var ALLOWED_PROOF_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
  var PROOF_PHONE_REGEX = /^(0|\+?62)[0-9]{7,14}$/;
  var REG_CODE_REGEX = /^ABA-\d{4}-\d{4,}$/i;

  function setProofFieldError(field, errorEl, message, dropzone) {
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

  function formatProofBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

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
      setProofFieldError(input, errorEl, '', dropzone);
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
          setProofFieldError(input, errorEl, 'Silakan pilih foto bukti pembayaran terlebih dahulu.', dropzone);
          return false;
        }
        setProofFieldError(input, errorEl, '', dropzone);
        return true;
      }

      var file = files[0];
      var lowerName = String(file.name || '').toLowerCase();
      var validExt = ALLOWED_PROOF_EXTENSIONS.some(function (ext) {
        return lowerName.endsWith(ext);
      });
      var validMime = !file.type || ALLOWED_PROOF_MIMES.indexOf(file.type.toLowerCase()) !== -1;

      if (!validExt || !validMime) {
        clearSelection();
        setProofFieldError(input, errorEl, 'Format file harus gambar JPG, PNG, atau WebP.', dropzone);
        return false;
      }

      if (file.size <= 0) {
        clearSelection();
        setProofFieldError(input, errorEl, 'File gambar tidak boleh kosong.', dropzone);
        return false;
      }

      if (file.size > MAX_FILE_BYTES) {
        clearSelection();
        setProofFieldError(input, errorEl, 'Ukuran foto bukti pembayaran maksimal 2 MB.', dropzone);
        return false;
      }

      setProofFieldError(input, errorEl, '', dropzone);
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
        sizeEl.textContent = formatProofBytes(file.size) + ' - Siap dikirim';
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
      clearCache: function () {
        cachedUpload = null;
      },
      ensureUploaded: ensureUploaded,
      hasFile: function () {
        return Boolean(input && input.files && input.files.length > 0);
      },
      getFileName: function () {
        return input && input.files && input.files[0] ? input.files[0].name : '';
      },
    };
  }

  var proofRegCodeInput = document.getElementById('proof-reg-code');
  var proofPhoneInput = document.getElementById('proof-phone');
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
        setProofFieldError(proofRegCodeInput, document.getElementById('err-proof-reg-code'), '');
      });
    }
    if (proofPhoneInput) {
      proofPhoneInput.addEventListener('input', function () {
        setProofFieldError(proofPhoneInput, document.getElementById('err-proof-phone'), '');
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
      setProofFieldError(proofRegCodeInput, document.getElementById('err-proof-reg-code'), errCode);
      if (errCode && !firstErr) firstErr = proofRegCodeInput;

      var cleanPhone = String(phone || '').replace(/[\s\-()]/g, '');
      var errPhone = !PROOF_PHONE_REGEX.test(cleanPhone)
        ? 'Masukkan nomor telepon yang digunakan saat mendaftar.'
        : '';
      setProofFieldError(proofPhoneInput, document.getElementById('err-proof-phone'), errPhone);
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

  // 3. PPDB Vertical Official Form, Live Sync, Autosave, Print & CSV Export
  var form = document.getElementById('ppdb-form');
  if (!form) return;

  var DRAFT_STORAGE_KEY = 'aba_ppdb_draft_v1';
  var REF_DATE_STR = '2026-07-01T00:00:00';
  var DOC_INPUT_SLOTS = {
    'doc-akta': 'akta',
    'doc-kk': 'kk',
    'doc-foto': 'foto',
  };

  var lastSubmittedPayload = null;
  var saveTimer = null;
  var isSubmitting = false;
  var uploadedDocCache = {
    akta: null,
    kk: null,
    foto: null,
  };

  var submitBtn = document.getElementById('ppdb-submit-btn');
  var draftStatusEl = document.getElementById('ppdb-draft-status');
  var clearDraftBtn = document.getElementById('ppdb-clear-draft');
  var birthInput = document.getElementById('tanggal-lahir');
  var ageHint = document.getElementById('usia-hint');
  var statementPreviewBox = document.getElementById('pernyataan-preview');
  var waliCustomBox = document.getElementById('wali-custom-fields');
  var diseaseListEl = document.getElementById('riwayat-penyakit-list');
  var addDiseaseBtn = document.getElementById('add-disease-row');
  var printSheetEl = document.getElementById('ppdb-print-sheet');
  var kartuNamaMuridEl = document.getElementById('kartu-nama-murid');
  var kartuTempatLahirEl = document.getElementById('kartu-tempat-lahir');
  var kartuTanggalLahirEl = document.getElementById('kartu-tanggal-lahir');
  var kartuNamaOrtuEl = document.getElementById('kartu-nama-ortu');
  var kartuPekerjaanEl = document.getElementById('kartu-pekerjaan');
  var kartuAlamatEl = document.getElementById('kartu-alamat');
  var mainProofPicker = createImageProofPicker({
    input: document.getElementById('doc-bukti-bayar'),
    dropzone: document.getElementById('dropzone-bukti-bayar'),
    previewContainer: document.getElementById('preview-bukti-bayar'),
    errorEl: document.getElementById('err-doc-bukti-bayar'),
    required: false,
  });

  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  function radioVal(name) {
    var checked = form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : '';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateId(dateStr) {
    if (!dateStr) return '-';
    var parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    var months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    var mIdx = parseInt(parts[1], 10) - 1;
    var monthName = months[mIdx] || parts[1];
    return parseInt(parts[2], 10) + ' ' + monthName + ' ' + parts[0];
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

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function getFileSignature(file) {
    if (!file) return '';
    return file.name + ':' + file.size + ':' + file.lastModified;
  }

  function clearDocCacheSlot(slot) {
    if (slot && Object.prototype.hasOwnProperty.call(uploadedDocCache, slot)) {
      uploadedDocCache[slot] = null;
    }
  }

  function clearAllDocCache() {
    uploadedDocCache.akta = null;
    uploadedDocCache.kk = null;
    uploadedDocCache.foto = null;
    if (mainProofPicker) {
      mainProofPicker.clearCache();
    }
  }

  function validateFileInput(input, required) {
    var errorId = input.getAttribute('data-error-target');
    var errorEl = errorId ? document.getElementById(errorId) : null;
    var dropzone = input.closest('[data-dropzone]');
    var previewEl = dropzone ? dropzone.querySelector('[data-file-preview]') : null;
    var files = input.files;
    var slotKey = DOC_INPUT_SLOTS[input.id];

    if (!files || files.length === 0) {
      clearDocCacheSlot(slotKey);
      if (dropzone) dropzone.classList.remove('has-file');
      if (previewEl) {
        previewEl.innerHTML = '';
        previewEl.hidden = true;
      }
      if (required) {
        setFieldError(input, errorEl, 'Berkas ini wajib dipilih sebelum melanjutkan pendaftaran.', dropzone);
        return false;
      }
      setFieldError(input, errorEl, '', dropzone);
      return true;
    }

    var file = files[0];
    var lowerName = file.name.toLowerCase();
    var validExt = ALLOWED_EXTENSIONS.some(function (ext) {
      return lowerName.endsWith(ext);
    });

    if (!validExt) {
      input.value = '';
      clearDocCacheSlot(slotKey);
      if (dropzone) dropzone.classList.remove('has-file');
      if (previewEl) {
        previewEl.innerHTML = '';
        previewEl.hidden = true;
      }
      setFieldError(input, errorEl, 'Format file harus PDF, JPG, atau PNG.', dropzone);
      return false;
    }

    if (file.size > MAX_FILE_BYTES) {
      input.value = '';
      clearDocCacheSlot(slotKey);
      if (dropzone) dropzone.classList.remove('has-file');
      if (previewEl) {
        previewEl.innerHTML = '';
        previewEl.hidden = true;
      }
      setFieldError(input, errorEl, 'Ukuran file maksimal 2 MB.', dropzone);
      return false;
    }

    setFieldError(input, errorEl, '', dropzone);
    if (dropzone) dropzone.classList.add('has-file');

    if (previewEl) {
      previewEl.hidden = false;
      previewEl.innerHTML = '';

      var infoWrap = document.createElement('div');
      infoWrap.className = 'flex items-center justify-between gap-3 rounded-sm bg-white border border-sage-200 px-3 py-2 text-xs';

      var meta = document.createElement('div');
      meta.className = 'min-w-0';
      var nameSpan = document.createElement('p');
      nameSpan.className = 'font-semibold text-ink truncate';
      nameSpan.textContent = file.name;
      var sizeSpan = document.createElement('p');
      sizeSpan.className = 'text-muted';
      sizeSpan.textContent = formatBytes(file.size) + ' - Siap dilampirkan';
      meta.appendChild(nameSpan);
      meta.appendChild(sizeSpan);

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'shrink-0 min-h-[44px] px-3.5 rounded-full border border-sage-200 text-xs font-semibold text-ink hover:bg-sage-50';
      removeBtn.textContent = 'Hapus';
      removeBtn.addEventListener('click', function () {
        input.value = '';
        clearDocCacheSlot(slotKey);
        validateFileInput(input, false);
        input.focus();
      });

      infoWrap.appendChild(meta);
      infoWrap.appendChild(removeBtn);
      previewEl.appendChild(infoWrap);
    }

    return true;
  }

  // Birth date recommendation hint (reference: 1 Juli 2026)
  function updateAgeHint() {
    if (!birthInput || !ageHint) return;
    if (!birthInput.value) {
      ageHint.textContent = 'Patokan usia dihitung per 1 Juli 2026.';
      return;
    }
    var dob = new Date(birthInput.value + 'T00:00:00');
    var refDate = new Date(REF_DATE_STR);
    if (isNaN(dob.getTime())) return;

    var months =
      (refDate.getFullYear() - dob.getFullYear()) * 12 +
      (refDate.getMonth() - dob.getMonth());
    if (refDate.getDate() < dob.getDate()) months -= 1;

    var years = Math.floor(months / 12);
    var remMonths = Math.max(0, months % 12);

    if (years < 3 || years > 8) {
      ageHint.textContent =
        'Perkiraan usia pada 1 Juli 2026: ' + years + ' tahun ' + remMonths + ' bulan. Mohon pastikan tanggal lahir benar.';
    } else if (years < 4) {
      ageHint.textContent =
        'Perkiraan usia pada 1 Juli 2026: ' + years + ' tahun ' + remMonths + ' bulan (konsultasikan kesiapan masuk Kelompok A).';
    } else if (years === 4) {
      ageHint.textContent =
        'Perkiraan usia pada 1 Juli 2026: ' + years + ' tahun ' + remMonths + ' bulan. Rekomendasi: Kelompok A.';
    } else {
      ageHint.textContent =
        'Perkiraan usia pada 1 Juli 2026: ' + years + ' tahun ' + remMonths + ' bulan. Rekomendasi: Kelompok B.';
    }
  }

  if (birthInput) {
    birthInput.addEventListener('change', function () {
      updateAgeHint();
      updateKartuPendaftaran();
    });
  }
  if (kartuTanggalLahirEl) {
    kartuTanggalLahirEl.addEventListener('change', function () {
      syncFromKartu(kartuTanggalLahirEl);
      updateStatementPreview();
      scheduleDraftSave();
    });
  }

  // Dynamic Disease History Table
  function getDiseaseRows() {
    if (!diseaseListEl) return [];
    var rows = [];
    diseaseListEl.querySelectorAll('.disease-row').forEach(function (row) {
      var jenis = row.querySelector('input[name="penyakit_jenis[]"]');
      var waktu = row.querySelector('input[name="penyakit_waktu[]"]');
      var lama = row.querySelector('input[name="penyakit_lama[]"]');
      rows.push({
        jenis: jenis ? jenis.value.trim() : '',
        waktu: waktu ? waktu.value.trim() : '',
        lama: lama ? lama.value.trim() : '',
      });
    });
    return rows;
  }

  function createDiseaseRow(data) {
    var row = document.createElement('div');
    row.className = 'disease-row grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-sm bg-cream border border-sage-100 items-end';

    var col1 = document.createElement('div');
    col1.className = 'md:col-span-5';
    col1.innerHTML = '<label class="form-label text-xs">Jenis Penyakit</label><input type="text" name="penyakit_jenis[]" class="form-input" placeholder="Misal: Demam berdarah / Alergi dingin">';
    col1.querySelector('input').value = (data && data.jenis) || '';

    var col2 = document.createElement('div');
    col2.className = 'md:col-span-3';
    col2.innerHTML = '<label class="form-label text-xs">Waktu Menderita</label><input type="text" name="penyakit_waktu[]" class="form-input" placeholder="Misal: Usia 3 th / 2024">';
    col2.querySelector('input').value = (data && data.waktu) || '';

    var col3 = document.createElement('div');
    col3.className = 'md:col-span-3';
    col3.innerHTML = '<label class="form-label text-xs">Lamanya Menderita</label><input type="text" name="penyakit_lama[]" class="form-input" placeholder="Misal: 5 hari">';
    col3.querySelector('input').value = (data && data.lama) || '';

    var col4 = document.createElement('div');
    col4.className = 'md:col-span-1 flex justify-end';
    var delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.setAttribute('data-remove-disease', '');
    delBtn.setAttribute('aria-label', 'Hapus baris riwayat penyakit');
    delBtn.className = 'inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-sm border border-sage-200 bg-white text-muted hover:text-red-700 hover:bg-red-50';
    delBtn.innerHTML = '<i data-lucide="trash-2" class="w-4 h-4" aria-hidden="true"></i>';
    col4.appendChild(delBtn);

    row.appendChild(col1);
    row.appendChild(col2);
    row.appendChild(col3);
    row.appendChild(col4);
    bindDiseaseRow(row);
    return row;
  }

  function bindDiseaseRow(row) {
    if (!row) return;
    row.querySelectorAll('input').forEach(function (inp) {
      inp.addEventListener('input', scheduleDraftSave);
    });
    var delBtn = row.querySelector('[data-remove-disease]');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        if (!diseaseListEl) return;
        var allRows = diseaseListEl.querySelectorAll('.disease-row');
        if (allRows.length <= 1) {
          row.querySelectorAll('input').forEach(function (inp) {
            inp.value = '';
          });
        } else {
          diseaseListEl.removeChild(row);
        }
        scheduleDraftSave();
      });
    }
  }

  if (diseaseListEl) {
    diseaseListEl.querySelectorAll('.disease-row').forEach(bindDiseaseRow);
  }

  if (addDiseaseBtn && diseaseListEl) {
    addDiseaseBtn.addEventListener('click', function () {
      var existing = diseaseListEl.querySelectorAll('.disease-row');
      if (existing.length >= 5) {
        toast('Maksimal 5 baris riwayat penyakit.', 'info');
        return;
      }
      var newRow = createDiseaseRow();
      diseaseListEl.appendChild(newRow);
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ nodes: [newRow] });
      }
      var firstInp = newRow.querySelector('input');
      if (firstInp) firstInp.focus();
      scheduleDraftSave();
    });
  }

  // Live Kartu Pendaftaran Bidirectional Sync
  function setSyncedInput(el, value) {
    if (!el || document.activeElement === el) return;
    if (el.value !== value) {
      el.value = value;
    }
  }

  function getActiveParentPair() {
    var signerChoice = radioVal('penandatangan_pernyataan') || 'Ayah';
    if (signerChoice === 'Ibu') {
      return {
        nameId: 'nama-ibu',
        nameErr: 'err-nama-ibu',
        jobId: 'pekerjaan-ibu',
        jobErr: 'err-pekerjaan-ibu',
      };
    }
    if (signerChoice === 'Wali Lainnya') {
      return {
        nameId: 'wali-nama',
        nameErr: 'err-wali-nama',
        jobId: 'wali-pekerjaan',
        jobErr: 'err-wali-pekerjaan',
      };
    }
    return {
      nameId: 'nama-ayah',
      nameErr: 'err-nama-ayah',
      jobId: 'pekerjaan-ayah',
      jobErr: 'err-pekerjaan-ayah',
    };
  }

  function syncFromKartu(el) {
    if (!el || !el.id) return;
    var pair = getActiveParentPair();
    if (el.id === 'kartu-nama-murid') {
      var targetNama = document.getElementById('nama-anak');
      if (targetNama) {
        targetNama.value = el.value;
        setFieldError(targetNama, document.getElementById('err-nama-anak'), '');
      }
    } else if (el.id === 'kartu-tempat-lahir') {
      var targetTmp = document.getElementById('tempat-lahir');
      if (targetTmp) {
        targetTmp.value = el.value;
        setFieldError(targetTmp, document.getElementById('err-tempat-lahir'), '');
      }
    } else if (el.id === 'kartu-tanggal-lahir') {
      if (birthInput) {
        birthInput.value = el.value;
        setFieldError(birthInput, document.getElementById('err-tanggal-lahir'), '');
        updateAgeHint();
      }
    } else if (el.id === 'kartu-nama-ortu') {
      var targetOrtu = document.getElementById(pair.nameId);
      if (targetOrtu) {
        targetOrtu.value = el.value;
        setFieldError(targetOrtu, document.getElementById(pair.nameErr), '');
      }
    } else if (el.id === 'kartu-pekerjaan') {
      var targetJob = document.getElementById(pair.jobId);
      if (targetJob) {
        targetJob.value = el.value;
        setFieldError(targetJob, document.getElementById(pair.jobErr), '');
      }
    } else if (el.id === 'kartu-alamat') {
      var targetAddr = document.getElementById('alamat');
      if (targetAddr) {
        targetAddr.value = el.value;
        setFieldError(targetAddr, document.getElementById('err-alamat'), '');
      }
    }
  }

  function updateKartuPendaftaran() {
    var pair = getActiveParentPair();
    var namaAnakRaw = (document.getElementById('nama-anak') || {}).value || '';
    var tempatLahirRaw = (document.getElementById('tempat-lahir') || {}).value || '';
    var tanggalLahirRaw = birthInput ? birthInput.value : '';
    var ortuNameRaw = (document.getElementById(pair.nameId) || {}).value || '';
    var ortuJobRaw = (document.getElementById(pair.jobId) || {}).value || '';
    var alamatRaw = (document.getElementById('alamat') || {}).value || '';

    setSyncedInput(kartuNamaMuridEl, namaAnakRaw);
    setSyncedInput(kartuTempatLahirEl, tempatLahirRaw);
    setSyncedInput(kartuTanggalLahirEl, tanggalLahirRaw);
    setSyncedInput(kartuNamaOrtuEl, ortuNameRaw);
    setSyncedInput(kartuPekerjaanEl, ortuJobRaw);
    setSyncedInput(kartuAlamatEl, alamatRaw);
  }

  // Live Statement Data & Preview (Step 6)
  function getFullAddressText() {
    var parts = [
      val('alamat'),
      val('alamat-rt') || val('alamat-rw') ? 'RT ' + (val('alamat-rt') || '-') + ' / RW ' + (val('alamat-rw') || '-') : '',
      val('desa-kelurahan') ? 'Desa/Kel. ' + val('desa-kelurahan') : '',
      val('kecamatan') ? 'Kec. ' + val('kecamatan') : '',
      val('kabupaten') ? 'Kab. ' + val('kabupaten') : '',
      val('kode-pos') ? val('kode-pos') : '',
    ].filter(Boolean);
    return parts.join(', ') || '-';
  }

  function getStatementData() {
    var signerChoice = radioVal('penandatangan_pernyataan') || 'Ayah';
    var fullAddr = getFullAddressText();
    var groupSelect = document.getElementById('kelompok-belajar');
    var groupShort = groupSelect && groupSelect.value === 'kelompok-a'
      ? 'Kelompok A'
      : groupSelect && groupSelect.value === 'kelompok-b'
      ? 'Kelompok B'
      : 'Kelompok A / B';

    var signerName = '-';
    var signerJob = '-';
    var signerTelp = val('no-whatsapp') || '-';
    var relation = 'Orang Tua';

    if (signerChoice === 'Ibu') {
      signerName = val('nama-ibu') || '-';
      signerJob = val('pekerjaan-ibu') || '-';
      signerTelp = val('telp-ibu') || val('no-whatsapp') || '-';
      relation = (val('status-ibu') || 'Ibu Kandung') + ' Calon Peserta Didik';
    } else if (signerChoice === 'Wali Lainnya') {
      signerName = val('wali-nama') || '-';
      signerJob = val('wali-pekerjaan') || '-';
      signerTelp = val('wali-telp') || val('no-whatsapp') || '-';
      relation = val('wali-hubungan') || 'Wali Calon Peserta Didik';
    } else {
      signerName = val('nama-ayah') || '-';
      signerJob = val('pekerjaan-ayah') || '-';
      signerTelp = val('telp-ayah') || val('no-whatsapp') || '-';
      relation = (val('status-ayah') || 'Ayah Kandung') + ' Calon Peserta Didik';
    }

    return {
      signerChoice: signerChoice,
      signerName: signerName,
      signerJob: signerJob,
      signerAddress: fullAddr,
      signerTelp: signerTelp,
      agama: val('agama-anak') || 'Islam',
      childName: val('nama-anak') || '-',
      gender: radioVal('jenis_kelamin') || '-',
      groupShort: groupShort,
      relation: relation,
    };
  }

  function updateStatementPreview() {
    var signerChoice = radioVal('penandatangan_pernyataan') || 'Ayah';
    if (waliCustomBox) {
      waliCustomBox.hidden = signerChoice !== 'Wali Lainnya';
    }
    if (!statementPreviewBox) return;

    var st = getStatementData();
    statementPreviewBox.innerHTML = '';

    var intro = document.createElement('p');
    intro.className = 'font-medium';
    intro.textContent = 'Yang bertanda tangan di bawah ini:';
    statementPreviewBox.appendChild(intro);

    var dl = document.createElement('dl');
    dl.className = 'grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 p-3.5 rounded-sm bg-white border border-sage-200 text-xs sm:text-sm';
    var pairs = [
      ['Nama Orang Tua / Wali', st.signerName],
      ['Pekerjaan', st.signerJob],
      ['Alamat Orang Tua / Wali', st.signerAddress],
      ['Telepon / HP', st.signerTelp],
      ['Agama', st.agama],
      ['Jenis Kelamin Peserta Didik', st.gender],
      ['Diterima di Kelas', st.groupShort],
      ['Hubungan dengan Calon Peserta Didik', st.relation],
    ];
    pairs.forEach(function (pair) {
      var wrap = document.createElement('div');
      var dt = document.createElement('dt');
      dt.className = 'text-xs text-muted';
      dt.textContent = pair[0];
      var dd = document.createElement('dd');
      dd.className = 'font-semibold text-ink';
      dd.textContent = pair[1];
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      dl.appendChild(wrap);
    });
    statementPreviewBox.appendChild(dl);

    var titleEl = document.createElement('p');
    titleEl.className = 'font-display font-bold text-center text-ink pt-2 tracking-wide';
    titleEl.textContent = 'MENYATAKAN';
    statementPreviewBox.appendChild(titleEl);

    var bodyP = document.createElement('p');
    bodyP.textContent =
      'Bahwa saya selaku orang tua/wali peserta didik yang bernama ' +
      st.childName +
      ' Kelas ' +
      st.groupShort +
      " BA 'Aisyiyah Pacitan, menyatakan dengan sesungguhnya:";
    statementPreviewBox.appendChild(bodyP);

    var ol = document.createElement('ol');
    ol.className = 'list-decimal list-inside space-y-1.5 text-ink';
    var li1 = document.createElement('li');
    li1.textContent = 'Bersedia membimbing dan mengawasi peserta didik tersebut di atas untuk menaati tata tertib Madrasah.';
    var li2 = document.createElement('li');
    li2.textContent = 'Tidak keberatan peserta didik di atas menerima sanksi sesuai dengan ketentuan Madrasah.';
    ol.appendChild(li1);
    ol.appendChild(li2);
    statementPreviewBox.appendChild(ol);

    var closeP = document.createElement('p');
    closeP.textContent = 'Demikian surat pernyataan ini saya buat dengan sebenarnya serta penuh rasa tanggung jawab.';
    statementPreviewBox.appendChild(closeP);

    var metaSign = document.createElement('p');
    metaSign.className = 'pt-2 text-xs text-muted';
    metaSign.textContent =
      "Dokumen cetak/PDF nanti disertai kolom tanda tangan Orang Tua/Wali dan mengetahui Kepala BA 'Aisyiyah Pacitan (Endah Kurnia Dewi, S.Pd - NBA. 0218.7508.34031).";
    statementPreviewBox.appendChild(metaSign);
  }

  form.querySelectorAll('input[name="penandatangan_pernyataan"]').forEach(function (r) {
    r.addEventListener('change', updateStatementPreview);
  });

  // Autosave Draft (localStorage)
  function saveDraft() {
    try {
      var fields = {};
      form.querySelectorAll('input, select, textarea').forEach(function (el) {
        if (!el.id || el.type === 'file' || el.type === 'radio' || el.type === 'checkbox') return;
        if (el.name && el.name.indexOf('penyakit_') === 0) return;
        fields[el.id] = el.value;
      });

      var radios = {};
      form.querySelectorAll('input[type="radio"]:checked').forEach(function (r) {
        radios[r.name] = r.value;
      });

      var imunisasi = [];
      form.querySelectorAll('input[name="imunisasi"]:checked').forEach(function (c) {
        imunisasi.push(c.value);
      });

      var draft = {
        fields: fields,
        radios: radios,
        imunisasi: imunisasi,
        diseases: getDiseaseRows(),
        updatedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };

      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      if (draftStatusEl) {
        draftStatusEl.textContent = 'Draft tersimpan otomatis pukul ' + draft.updatedAt + ' WIB di browser ini.';
      }
    } catch (err) {
      // Ignore storage quota or private mode errors safely
    }
  }

  function scheduleDraftSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 250);
  }

  function restoreDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return false;
      var draft = JSON.parse(raw);
      if (!draft || typeof draft !== 'object') return false;

      if (draft.fields) {
        Object.keys(draft.fields).forEach(function (id) {
          var el = document.getElementById(id);
          if (el && el.type !== 'file') {
            el.value = draft.fields[id];
          }
        });
      }

      if (draft.radios) {
        Object.keys(draft.radios).forEach(function (name) {
          var valToSet = draft.radios[name];
          form.querySelectorAll('input[name="' + name + '"]').forEach(function (r) {
            r.checked = r.value === valToSet;
          });
        });
      }

      if (Array.isArray(draft.imunisasi)) {
        form.querySelectorAll('input[name="imunisasi"]').forEach(function (c) {
          c.checked = draft.imunisasi.indexOf(c.value) !== -1;
        });
      }

      if (diseaseListEl && Array.isArray(draft.diseases) && draft.diseases.length > 0) {
        diseaseListEl.innerHTML = '';
        draft.diseases.forEach(function (rowObj) {
          diseaseListEl.appendChild(createDiseaseRow(rowObj));
        });
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
          window.lucide.createIcons({ nodes: [diseaseListEl] });
        }
      }

      updateAgeHint();
      if (draftStatusEl && draft.updatedAt) {
        draftStatusEl.textContent = 'Draft terakhir dipulihkan (tersimpan pukul ' + draft.updatedAt + ' WIB).';
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  function clearDraft() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (err) {
      // Ignore safely
    }
  }

  // Wire file inputs
  form.querySelectorAll('[data-file-input]').forEach(function (fileInput) {
    fileInput.addEventListener('change', function () {
      clearDocCacheSlot(DOC_INPUT_SLOTS[fileInput.id]);
      validateFileInput(fileInput, fileInput.hasAttribute('data-required'));
    });
  });

  // Live error clearing, Kartu Pendaftaran + Surat Pernyataan sync & draft save
  form.querySelectorAll('input:not([type="file"]), select, textarea').forEach(function (el) {
    var eventName = el.type === 'radio' || el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(eventName, function () {
      var errId = el.getAttribute('aria-describedby') || el.getAttribute('data-error-target');
      if (errId && errId.indexOf('err-') !== -1) {
        var cleanId = errId.split(' ').filter(function (part) {
          return part.indexOf('err-') === 0;
        })[0];
        var errEl = cleanId ? document.getElementById(cleanId) : null;
        setFieldError(el, errEl, '');
      }
      if (el.name === 'jenis_kelamin') setFieldError(el, document.getElementById('err-jenis-kelamin'), '');
      if (el.name === 'program_kelas') setFieldError(el, document.getElementById('err-program-kelas'), '');
      if (el.name === 'rencana_bayar') setFieldError(el, document.getElementById('err-rencana-bayar'), '');
      if (el.name === 'saluran_bayar') setFieldError(el, document.getElementById('err-saluran-bayar'), '');
      if (el.id && el.id.indexOf('kartu-') === 0) {
        syncFromKartu(el);
      } else {
        updateKartuPendaftaran();
      }
      updateStatementPreview();
      scheduleDraftSave();
    });
  });

  // Validation Helpers
  function validatePhone(value, isWaStrict) {
    var cleaned = String(value || '').replace(/[\s\-()]/g, '');
    if (isWaStrict) {
      return /^(08|628|\+628)[0-9]{8,13}$/.test(cleaned);
    }
    return /^(0|\+?62)[0-9]{7,14}$/.test(cleaned);
  }

  function validateDateNotFuture(dateStr) {
    if (!dateStr) return false;
    var dt = new Date(dateStr + 'T00:00:00');
    var today = new Date();
    return !isNaN(dt.getTime()) && dt <= today;
  }

  function validateForm() {
    var firstInvalid = null;

    function rec(el, errId, msg) {
      var errEl = errId ? document.getElementById(errId) : null;
      setFieldError(el, errEl, msg);
      if (msg && !firstInvalid && el) {
        firstInvalid = el;
      }
    }

    // Kartu Pendaftaran & Program
    rec(document.getElementById('penghasilan-sebulan'), 'err-penghasilan-sebulan', val('penghasilan-sebulan') ? '' : 'Pilih kisaran penghasilan bulanan.');
    rec(document.getElementById('kelompok-belajar'), 'err-kelompok-belajar', val('kelompok-belajar') ? '' : 'Pilih kelompok belajar yang dituju.');
    rec(form.querySelector('input[name="program_kelas"]'), 'err-program-kelas', radioVal('program_kelas') ? '' : 'Pilih program layanan.');
    rec(document.getElementById('ukuran-hijau'), 'err-ukuran-hijau', val('ukuran-hijau') ? '' : 'Pilih ukuran seragam hijau.');
    rec(document.getElementById('ukuran-batik'), 'err-ukuran-batik', val('ukuran-batik') ? '' : 'Pilih ukuran seragam batik.');
    rec(document.getElementById('ukuran-olga'), 'err-ukuran-olga', val('ukuran-olga') ? '' : 'Pilih ukuran seragam olahraga.');

    // Identitas Anak (1 s.d. 12)
    rec(document.getElementById('nama-anak'), 'err-nama-anak', val('nama-anak').length >= 3 ? '' : 'Masukkan nama lengkap anak (minimal 3 karakter).');
    rec(document.getElementById('nik-anak'), 'err-nik-anak', /^\d{16}$/.test(val('nik-anak')) ? '' : 'NIK anak harus 16 digit angka.');
    rec(form.querySelector('input[name="jenis_kelamin"]'), 'err-jenis-kelamin', radioVal('jenis_kelamin') ? '' : 'Pilih jenis kelamin calon peserta didik.');
    rec(document.getElementById('tempat-lahir'), 'err-tempat-lahir', val('tempat-lahir').length >= 2 ? '' : 'Masukkan tempat lahir anak.');

    var tglMsg = '';
    if (!val('tanggal-lahir')) tglMsg = 'Pilih tanggal lahir anak.';
    else if (!validateDateNotFuture(val('tanggal-lahir'))) tglMsg = 'Tanggal lahir tidak boleh melebihi hari ini.';
    rec(birthInput, 'err-tanggal-lahir', tglMsg);

    rec(document.getElementById('alamat'), 'err-alamat', val('alamat').length >= 5 ? '' : 'Masukkan alamat rumah secara jelas.');
    rec(document.getElementById('alamat-rt'), 'err-alamat-rt', val('alamat-rt') ? '' : 'Isi RT.');
    rec(document.getElementById('alamat-rw'), 'err-alamat-rw', val('alamat-rw') ? '' : 'Isi RW.');
    rec(document.getElementById('desa-kelurahan'), 'err-desa-kelurahan', val('desa-kelurahan').length >= 2 ? '' : 'Masukkan desa atau kelurahan.');
    rec(document.getElementById('kecamatan'), 'err-kecamatan', val('kecamatan').length >= 2 ? '' : 'Masukkan kecamatan.');
    rec(document.getElementById('kabupaten'), 'err-kabupaten', val('kabupaten').length >= 2 ? '' : 'Masukkan kabupaten.');
    rec(
      document.getElementById('no-whatsapp'),
      'err-no-whatsapp',
      validatePhone(val('no-whatsapp'), true) ? '' : 'Masukkan nomor WhatsApp aktif diawali 08 atau 628 (10–15 digit).'
    );

    // A. Identitas Orang Tua / Wali (1. Ayah & 2. Ibu)
    rec(document.getElementById('nama-ayah'), 'err-nama-ayah', val('nama-ayah').length >= 2 ? '' : 'Masukkan nama lengkap ayah/wali.');
    rec(document.getElementById('tempat-lahir-ayah'), 'err-tempat-lahir-ayah', val('tempat-lahir-ayah').length >= 2 ? '' : 'Masukkan tempat lahir ayah.');
    rec(
      document.getElementById('tanggal-lahir-ayah'),
      'err-tanggal-lahir-ayah',
      validateDateNotFuture(val('tanggal-lahir-ayah')) ? '' : 'Pilih tanggal lahir ayah yang valid.'
    );
    rec(document.getElementById('nik-ayah'), 'err-nik-ayah', /^\d{16}$/.test(val('nik-ayah')) ? '' : 'NIK ayah harus 16 digit angka.');
    rec(document.getElementById('pendidikan-ayah'), 'err-pendidikan-ayah', val('pendidikan-ayah') ? '' : 'Pilih pendidikan tertinggi ayah.');
    rec(document.getElementById('pekerjaan-ayah'), 'err-pekerjaan-ayah', val('pekerjaan-ayah').length >= 2 ? '' : 'Masukkan pekerjaan ayah.');
    rec(
      document.getElementById('telp-ayah'),
      'err-telp-ayah',
      validatePhone(val('telp-ayah'), false) ? '' : 'Masukkan nomor telepon/HP ayah yang valid.'
    );

    rec(document.getElementById('nama-ibu'), 'err-nama-ibu', val('nama-ibu').length >= 2 ? '' : 'Masukkan nama lengkap ibu/wali.');
    rec(document.getElementById('tempat-lahir-ibu'), 'err-tempat-lahir-ibu', val('tempat-lahir-ibu').length >= 2 ? '' : 'Masukkan tempat lahir ibu.');
    rec(
      document.getElementById('tanggal-lahir-ibu'),
      'err-tanggal-lahir-ibu',
      validateDateNotFuture(val('tanggal-lahir-ibu')) ? '' : 'Pilih tanggal lahir ibu yang valid.'
    );
    rec(document.getElementById('nik-ibu'), 'err-nik-ibu', /^\d{16}$/.test(val('nik-ibu')) ? '' : 'NIK ibu harus 16 digit angka.');
    rec(document.getElementById('pendidikan-ibu'), 'err-pendidikan-ibu', val('pendidikan-ibu') ? '' : 'Pilih pendidikan terakhir ibu.');
    rec(document.getElementById('pekerjaan-ibu'), 'err-pekerjaan-ibu', val('pekerjaan-ibu').length >= 2 ? '' : 'Masukkan pekerjaan ibu.');
    rec(
      document.getElementById('telp-ibu'),
      'err-telp-ibu',
      validatePhone(val('telp-ibu'), false) ? '' : 'Masukkan nomor telepon/HP ibu yang valid.'
    );

    var emailVal = val('email-ortu');
    rec(
      document.getElementById('email-ortu'),
      'err-email-ortu',
      !emailVal || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal) ? '' : 'Format email tidak valid.'
    );

    // D. Pembayaran & Berkas
    rec(form.querySelector('input[name="rencana_bayar"]'), 'err-rencana-bayar', radioVal('rencana_bayar') ? '' : 'Pilih skema pembayaran.');
    rec(form.querySelector('input[name="saluran_bayar"]'), 'err-saluran-bayar', radioVal('saluran_bayar') ? '' : 'Pilih saluran pembayaran.');

    var docAkta = document.getElementById('doc-akta');
    if (docAkta && !validateFileInput(docAkta, true) && !firstInvalid) firstInvalid = docAkta;

    var docKk = document.getElementById('doc-kk');
    if (docKk && !validateFileInput(docKk, true) && !firstInvalid) firstInvalid = docKk;

    var docFoto = document.getElementById('doc-foto');
    if (docFoto && !validateFileInput(docFoto, false) && !firstInvalid) firstInvalid = docFoto;

    if (mainProofPicker && !mainProofPicker.validate(false) && !firstInvalid) {
      firstInvalid = document.getElementById('doc-bukti-bayar');
    }

    // E. Surat Pernyataan & Persetujuan
    if (radioVal('penandatangan_pernyataan') === 'Wali Lainnya') {
      rec(document.getElementById('wali-nama'), 'err-wali-nama', val('wali-nama').length >= 2 ? '' : 'Masukkan nama wali.');
      rec(document.getElementById('wali-hubungan'), 'err-wali-hubungan', val('wali-hubungan').length >= 2 ? '' : 'Masukkan hubungan dengan calon siswa.');
      rec(document.getElementById('wali-pekerjaan'), 'err-wali-pekerjaan', val('wali-pekerjaan').length >= 2 ? '' : 'Masukkan pekerjaan wali.');
      rec(
        document.getElementById('wali-telp'),
        'err-wali-telp',
        validatePhone(val('wali-telp'), false) ? '' : 'Masukkan nomor telepon/HP wali.'
      );
    }

    var consent = document.getElementById('persetujuan');
    rec(
      consent,
      'err-persetujuan',
      consent && consent.checked ? '' : 'Centang pernyataan persetujuan pendaftaran terlebih dahulu.'
    );

    return firstInvalid;
  }

  // Collect Complete Payload for Print Sheet, CSV, Modal & Optional API Hook
  function collectFullPayload(regCode) {
    var groupSelect = document.getElementById('kelompok-belajar');
    var groupLabel = groupSelect && groupSelect.selectedIndex >= 0
      ? groupSelect.options[groupSelect.selectedIndex].text
      : '-';

    var imunList = [];
    form.querySelectorAll('input[name="imunisasi"]:checked').forEach(function (c) {
      imunList.push(c.value);
    });
    if (val('imunisasi-lainnya')) {
      imunList.push(val('imunisasi-lainnya'));
    }

    var aktaFile = document.getElementById('doc-akta') && document.getElementById('doc-akta').files[0];
    var kkFile = document.getElementById('doc-kk') && document.getElementById('doc-kk').files[0];
    var fotoFile = document.getElementById('doc-foto') && document.getElementById('doc-foto').files[0];
    var buktiBayarFile = document.getElementById('doc-bukti-bayar') && document.getElementById('doc-bukti-bayar').files[0];

    var statement = getStatementData();
    var submittedDateText = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    return {
      regCode: regCode,
      submittedDateText: submittedDateText,
      kelompokLabel: groupLabel,
      kelompokShort: statement.groupShort,
      programKelas: radioVal('program_kelas') || '-',
      namaAnak: val('nama-anak'),
      namaPanggilan: val('nama-panggilan') || '-',
      nikAnak: val('nik-anak'),
      jenisKelamin: radioVal('jenis_kelamin') || '-',
      agama: val('agama-anak') || 'Islam',
      tempatLahir: val('tempat-lahir'),
      tanggalLahir: formatDateId(val('tanggal-lahir')),
      ttlAnak: val('tempat-lahir') + ', ' + formatDateId(val('tanggal-lahir')),
      alamatJalan: val('alamat'),
      rtRw: (val('alamat-rt') || '-') + ' / ' + (val('alamat-rw') || '-'),
      desaKelurahan: val('desa-kelurahan'),
      kecamatan: val('kecamatan'),
      kabupaten: val('kabupaten'),
      kodePos: val('kode-pos') || '-',
      alamatLengkap: getFullAddressText(),
      noWa: val('no-whatsapp'),
      jumlahSaudara: val('jumlah-saudara') || '-',
      statusAnak: val('status-anak') || '-',
      asalSekolah: val('asal-sekolah') || '-',
      ukuranHijau: val('ukuran-hijau') || '-',
      ukuranBatik: val('ukuran-batik') || '-',
      ukuranOlga: val('ukuran-olga') || '-',
      ukuranSeragamSummary: 'Hijau: ' + val('ukuran-hijau') + ', Batik: ' + val('ukuran-batik') + ', Olga: ' + val('ukuran-olga'),
      statusAyah: val('status-ayah'),
      namaAyah: val('nama-ayah'),
      ttlAyah: val('tempat-lahir-ayah') + ', ' + formatDateId(val('tanggal-lahir-ayah')),
      nikAyah: val('nik-ayah'),
      pendidikanAyah: val('pendidikan-ayah'),
      pekerjaanAyah: val('pekerjaan-ayah'),
      telpAyah: val('telp-ayah'),
      statusIbu: val('status-ibu'),
      namaIbu: val('nama-ibu'),
      ttlIbu: val('tempat-lahir-ibu') + ', ' + formatDateId(val('tanggal-lahir-ibu')),
      nikIbu: val('nik-ibu'),
      pendidikanIbu: val('pendidikan-ibu'),
      pekerjaanIbu: val('pekerjaan-ibu'),
      telpIbu: val('telp-ibu'),
      penghasilanSebulan: val('penghasilan-sebulan'),
      emailOrtu: val('email-ortu') || '-',
      statusRumah: radioVal('status_rumah') || '-',
      penghuniTotal: val('penghuni-total') || '-',
      penghuniDewasa: val('penghuni-dewasa') || '-',
      penghuniAnak: val('penghuni-anak') || '-',
      tempatBermain: radioVal('tempat_bermain') || '-',
      pergaulanSebaya: radioVal('pergaulan_sebaya') || '-',
      makanPagi: radioVal('makan_pagi') || '-',
      makanSiang: radioVal('makan_siang') || '-',
      makanSore: radioVal('makan_sore') || '-',
      makanSela: radioVal('makan_sela') || '-',
      hubunganAyah: radioVal('hubungan_ayah') || '-',
      hubunganIbu: radioVal('hubungan_ibu') || '-',
      hubunganSaudara: radioVal('hubungan_saudara') || '-',
      bakMandiri: radioVal('bak_mandiri') || '-',
      babMandiri: radioVal('bab_mandiri') || '-',
      tidurMalamJam: val('tidur-malam-jam') || '-',
      bangunPagiJam: val('bangun-pagi-jam') || '-',
      kualitasTidurMalam: radioVal('kualitas_tidur_malam') || '-',
      tidurSiangJam: (val('tidur-siang-mulai') || '-') + ' s.d. ' + (val('tidur-siang-selesai') || '-'),
      frekuensiTidurSiang: radioVal('frekuensi_tidur_siang') || '-',
      kencingTidur: radioVal('kencing_tidur') || '-',
      mulutTidur: radioVal('mulut_tidur') || '-',
      catatanTidur: val('catatan-tidur') || '-',
      kondisiKandungan: (radioVal('kondisi_kandungan') || '-') + (val('ket-kandungan') ? ' (' + val('ket-kandungan') + ')' : ''),
      perkembangan12Bln: (radioVal('perkembangan_12bln') || '-') + (val('ket-perkembangan') ? ' (' + val('ket-perkembangan') + ')' : ''),
      disusuiOleh: radioVal('disusui_oleh') || '-',
      lamaAsi: val('lama-asi') ? val('lama-asi') + ' bulan' : '-',
      jenisSusu: radioVal('jenis_susu') || '-',
      makananTambahan: val('makanan-tambahan') || '-',
      kelainanTubuh: val('kelainan-tubuh') || '-',
      bakatAnak: val('bakat-anak') || '-',
      penyakitKeras: val('penyakit-keras') || '-',
      riwayatPenyakit: getDiseaseRows().filter(function (r) {
        return r.jenis || r.waktu || r.lama;
      }),
      imunisasi: imunList.length > 0 ? imunList.join(', ') : '-',
      rencanaBayar: radioVal('rencana_bayar') || '-',
      saluranBayar: radioVal('saluran_bayar') || '-',
      dokumenList: [aktaFile ? aktaFile.name : '', kkFile ? kkFile.name : '', fotoFile ? fotoFile.name : '', buktiBayarFile ? 'Bukti Bayar: ' + buktiBayarFile.name : ''].filter(Boolean).join(', ') || '-',
      statement: statement,
    };
  }

  // Render Official Printable Packet (#ppdb-print-sheet - zero h1-h6 headings)
  function renderPrintSheet(p) {
    if (!printSheetEl) return;

    function rowHtml(label, value) {
      return '<tr><th>' + escapeHtml(label) + '</th><td>' + escapeHtml(value || '-') + '</td></tr>';
    }

    var kopHtml =
      '<div class="print-kop">' +
        '<img src="assets/images/logo/logo-aisyiyah.png" alt="Logo Aisyiyah" class="print-kop-logo">' +
        '<div class="print-kop-text">' +
          '<p class="print-kop-title">BUSTANUL ATHFAL \'AISYIYAH PACITAN</p>' +
          '<p class="print-kop-sub">(STATUS TERAKREDITASI A)</p>' +
          '<p class="print-kop-meta">Jln. H. Samanhudi No. 05 Telp. (0357) 882993 Pacitan</p>' +
          '<p class="print-kop-meta">email : abapacitan@gmail.com - fb : Bustanul Athfal Aisyiyah Pacitan</p>' +
        '</div>' +
      '</div>';

    var diseaseRows = p.riwayatPenyakit.slice();
    while (diseaseRows.length < 3) {
      diseaseRows.push({ jenis: '-', waktu: '-', lama: '-' });
    }
    var diseaseTableHtml =
      '<table class="print-table print-grid-table">' +
        '<thead><tr><th>Jenis Penyakit</th><th>Waktu Menderita</th><th>Lamanya Menderita</th></tr></thead>' +
        '<tbody>' +
        diseaseRows.map(function (r) {
          return '<tr><td>' + escapeHtml(r.jenis || '-') + '</td><td>' + escapeHtml(r.waktu || '-') + '</td><td>' + escapeHtml(r.lama || '-') + '</td></tr>';
        }).join('') +
        '</tbody>' +
      '</table>';

    var html =
      kopHtml +
      '<div class="print-doc-heading">' +
        '<p class="print-doc-title">FORMULIR PENDAFTARAN PESERTA DIDIK BARU TA 2026/2027</p>' +
        '<p class="print-doc-ref">Kode Referensi: <strong>' + escapeHtml(p.regCode) + '</strong> | Tanggal Isi: ' + escapeHtml(p.submittedDateText) + '</p>' +
      '</div>' +

      '<div class="print-section">' +
        '<p class="print-section-title">I. KARTU PENDAFTARAN, PROGRAM &amp; SERAGAM</p>' +
        '<table class="print-table">' +
          rowHtml('Kelompok & Program', p.kelompokShort + ' | ' + p.programKelas) +
          rowHtml('Nama Murid', p.namaAnak) +
          rowHtml('Tempat & Tanggal Lahir', p.ttlAnak) +
          rowHtml('Nama Orang Tua / Wali', p.statement.signerName + ' (' + p.statement.relation + ')') +
          rowHtml('Pekerjaan & Penghasilan/Bln', p.statement.signerJob + ' | ' + p.penghasilanSebulan) +
          rowHtml('Agama / Alamat Rumah', p.agama + ' | ' + p.alamatLengkap) +
          rowHtml('Ukuran Seragam (3 Stel)', p.ukuranSeragamSummary + ' (Konfirmasi pengambilan ke PJ Seragam)') +
          rowHtml('Pembayaran & Berkas Digital', p.rencanaBayar + ' (' + p.saluranBayar + ') | Berkas: ' + p.dokumenList) +
        '</table>' +
      '</div>' +

      '<div class="print-section">' +
        '<p class="print-section-title">II. KETERANGAN TENTANG IDENTITAS ANAK</p>' +
        '<table class="print-table">' +
          rowHtml('Nama Lengkap / Panggilan', p.namaAnak + ' (' + p.namaPanggilan + ')') +
          rowHtml('NIK Anak', p.nikAnak) +
          rowHtml('Jenis Kelamin / Agama', p.jenisKelamin + ' / ' + p.agama) +
          rowHtml('Tempat, Tanggal Lahir', p.ttlAnak) +
          rowHtml('Alamat Lengkap', p.alamatJalan + ', RT/RW ' + p.rtRw) +
          rowHtml('Desa/Kel. / Kec. / Kab. / Pos', p.desaKelurahan + ' / ' + p.kecamatan + ' / ' + p.kabupaten + ' / ' + p.kodePos) +
          rowHtml('Nomor Telepon / WhatsApp', p.noWa) +
          rowHtml('Jumlah Saudara / Status Anak', p.jumlahSaudara + ' / ' + p.statusAnak) +
          rowHtml('Asal Sekolah / PAUD Sebelumnya', p.asalSekolah) +
        '</table>' +
      '</div>' +

      '<div class="print-section">' +
        '<p class="print-section-title">III. KETERANGAN TENTANG IDENTITAS ORANG TUA / WALI</p>' +
        '<table class="print-table">' +
          rowHtml(p.statusAyah, p.namaAyah + ' | TTL: ' + p.ttlAyah + ' | NIK: ' + p.nikAyah) +
          rowHtml('Pendidikan / Pekerjaan / Telp Ayah', p.pendidikanAyah + ' | ' + p.pekerjaanAyah + ' | ' + p.telpAyah) +
          rowHtml(p.statusIbu, p.namaIbu + ' | TTL: ' + p.ttlIbu + ' | NIK: ' + p.nikIbu) +
          rowHtml('Pendidikan / Pekerjaan / Telp Ibu', p.pendidikanIbu + ' | ' + p.pekerjaanIbu + ' | ' + p.telpIbu) +
          rowHtml('Penghasilan Sebulan / Email', p.penghasilanSebulan + ' | ' + p.emailOrtu) +
        '</table>' +
      '</div>' +

      '<div class="print-section">' +
        '<p class="print-section-title">IV. KEADAAN ANAK DALAM KELUARGA &amp; KESEHATAN ANAK</p>' +
        '<table class="print-table">' +
          rowHtml('Keadaan Rumah & Penghuni', p.statusRumah + ' (Total: ' + p.penghuniTotal + ', Dewasa: ' + p.penghuniDewasa + ', Anak: ' + p.penghuniAnak + ')') +
          rowHtml('Tempat Bermain & Teman Sebaya', 'Bermain luar: ' + p.tempatBermain + ' | Pergaulan sebaya: ' + p.pergaulanSebaya) +
          rowHtml('Nafsu Makan', 'Pagi: ' + p.makanPagi + ', Siang: ' + p.makanSiang + ', Sore: ' + p.makanSore + ', Sela: ' + p.makanSela) +
          rowHtml('Hubungan Keluarga', 'Ayah: ' + p.hubunganAyah + ', Ibu: ' + p.hubunganIbu + ', Saudara: ' + p.hubunganSaudara) +
          rowHtml('Kebersihan BAK / BAB', 'BAK: ' + p.bakMandiri + ' | BAB: ' + p.babMandiri) +
          rowHtml('Tidur Malam & Siang', 'Malam: ' + p.tidurMalamJam + '–' + p.bangunPagiJam + ' (' + p.kualitasTidurMalam + ') | Siang: ' + p.tidurSiangJam + ' (' + p.frekuensiTidurSiang + ')') +
          rowHtml('Kebiasaan Tidur Lain', 'Mengompol: ' + p.kencingTidur + ' | Mulut: ' + p.mulutTidur + ' | Catatan: ' + p.catatanTidur) +
          rowHtml('Kandungan & Perkembangan 12 Bln', 'Kandungan: ' + p.kondisiKandungan + ' | 12 Bulan Pertama: ' + p.perkembangan12Bln) +
          rowHtml('Pemberian ASI & Susu', 'Disusui: ' + p.disusuiOleh + ' (' + p.lamaAsi + ') | Susu: ' + p.jenisSusu) +
          rowHtml('Makanan >6 Bln & Kelainan Tubuh', 'MPASI: ' + p.makananTambahan + ' | Kelainan: ' + p.kelainanTubuh) +
          rowHtml('Bakat & Penyakit Keras', 'Bakat: ' + p.bakatAnak + ' | Penyakit keras: ' + p.penyakitKeras) +
          rowHtml('Imunisasi / Vaksin', p.imunisasi) +
        '</table>' +
        diseaseTableHtml +
      '</div>' +

      '<div class="print-page-break print-statement-block">' +
        kopHtml +
        '<div class="print-doc-heading">' +
          '<p class="print-doc-title">SURAT PERNYATAAN ORANG TUA / WALI</p>' +
        '</div>' +
        '<p>Yang bertanda tangan di bawah ini:</p>' +
        '<table class="print-table">' +
          rowHtml('Nama Orang Tua / Wali', p.statement.signerName) +
          rowHtml('Pekerjaan Orang Tua / Wali', p.statement.signerJob) +
          rowHtml('Alamat Orang Tua / Wali', p.statement.signerAddress) +
          rowHtml('Telepon / HP Orang Tua / Wali', p.statement.signerTelp) +
          rowHtml('Agama / Jenis Kelamin Anak', p.statement.agama + ' / ' + p.statement.gender) +
          rowHtml('Diterima di Kelas', p.statement.groupShort + ' (' + p.programKelas + ')') +
          rowHtml('Hubungan dengan Calon Peserta Didik', p.statement.relation) +
        '</table>' +
        '<div style="margin-top:12px;">' +
          '<p style="text-align:center;font-weight:700;margin:10px 0;">MENYATAKAN</p>' +
          '<p>Bahwa saya selaku orang tua/wali peserta didik yang bernama <strong>' + escapeHtml(p.namaAnak) + '</strong> Kelas <strong>' + escapeHtml(p.kelompokShort) + "</strong> BA 'Aisyiyah Pacitan.</p>" +
          '<p style="margin-top:6px;">Menyatakan dengan sesungguhnya:</p>' +
          '<ol style="padding-left:20px;margin:6px 0;">' +
            '<li>Bersedia membimbing dan mengawasi peserta didik tersebut di atas untuk menaati tata tertib Madrasah.</li>' +
            '<li>Tidak keberatan peserta didik di atas menerima sanksi sesuai dengan ketentuan Madrasah.</li>' +
          '</ol>' +
          '<p style="margin-top:8px;">Demikian surat pernyataan ini saya buat dengan sebenarnya serta penuh rasa tanggung jawab.</p>' +
        '</div>' +
        '<div class="print-sign-grid">' +
          '<div class="print-sign-box">' +
            '<p>Mengetahui,</p>' +
            "<p>Kepala BA 'Aisyiyah Pacitan</p>" +
            '<div class="print-sign-space"></div>' +
            '<p style="font-weight:700;text-decoration:underline;margin:0;">ENDAH KURNIA DEWI, S.Pd</p>' +
            '<p style="margin:2px 0 0;">NBA. 0218.7508.34031</p>' +
          '</div>' +
          '<div class="print-sign-box">' +
            '<p>Pacitan, ' + escapeHtml(p.submittedDateText) + '</p>' +
            '<p>Yang Membuat Pernyataan Orang Tua/Wali</p>' +
            '<div class="print-sign-space"></div>' +
            '<p style="font-weight:700;margin:0;">( ' + escapeHtml(p.statement.signerName) + ' )</p>' +
          '</div>' +
        '</div>' +
      '</div>';

    printSheetEl.innerHTML = html;
  }

  // CSV Export (UTF-8 BOM)
  function downloadCsv(p) {
    var diseaseSummary = p.riwayatPenyakit.map(function (r) {
      return [r.jenis, r.waktu, r.lama].filter(Boolean).join(' / ');
    }).join('; ') || '-';

    var rows = [
      ['Kode Referensi', p.regCode],
      ['Tanggal Pendaftaran', p.submittedDateText],
      ['Kelompok Belajar', p.kelompokLabel],
      ['Program Layanan', p.programKelas],
      ['Nama Lengkap Anak', p.namaAnak],
      ['Nama Panggilan', p.namaPanggilan],
      ['NIK Anak', p.nikAnak],
      ['Jenis Kelamin', p.jenisKelamin],
      ['Agama', p.agama],
      ['Tempat Tanggal Lahir Anak', p.ttlAnak],
      ['Alamat Lengkap', p.alamatLengkap],
      ['Nomor Telepon / WhatsApp', p.noWa],
      ['Jumlah Saudara', p.jumlahSaudara],
      ['Status Anak', p.statusAnak],
      ['Asal Sekolah / PAUD', p.asalSekolah],
      ['Ukuran Seragam', p.ukuranSeragamSummary],
      ['Ayah / Wali', p.statusAyah + ' - ' + p.namaAyah + ' (' + p.nikAyah + ')'],
      ['TTL / Pendidikan / Pekerjaan / Telp Ayah', p.ttlAyah + ' | ' + p.pendidikanAyah + ' | ' + p.pekerjaanAyah + ' | ' + p.telpAyah],
      ['Ibu / Wali', p.statusIbu + ' - ' + p.namaIbu + ' (' + p.nikIbu + ')'],
      ['TTL / Pendidikan / Pekerjaan / Telp Ibu', p.ttlIbu + ' | ' + p.pendidikanIbu + ' | ' + p.pekerjaanIbu + ' | ' + p.telpIbu],
      ['Penghasilan Sebulan', p.penghasilanSebulan],
      ['Email Orang Tua', p.emailOrtu],
      ['Status Rumah & Penghuni', p.statusRumah + ' (Total: ' + p.penghuniTotal + ', Dewasa: ' + p.penghuniDewasa + ', Anak: ' + p.penghuniAnak + ')'],
      ['Tempat Bermain & Pergaulan Sebaya', p.tempatBermain + ' | ' + p.pergaulanSebaya],
      ['Nafsu Makan', 'Pagi: ' + p.makanPagi + ', Siang: ' + p.makanSiang + ', Sore: ' + p.makanSore + ', Sela: ' + p.makanSela],
      ['Hubungan Keluarga', 'Ayah: ' + p.hubunganAyah + ', Ibu: ' + p.hubunganIbu + ', Saudara: ' + p.hubunganSaudara],
      ['Kemandirian Toilet', 'BAK: ' + p.bakMandiri + ', BAB: ' + p.babMandiri],
      ['Pola Tidur', 'Malam: ' + p.tidurMalamJam + '-' + p.bangunPagiJam + ' (' + p.kualitasTidurMalam + '), Siang: ' + p.tidurSiangJam + ' (' + p.frekuensiTidurSiang + '), Ngompol: ' + p.kencingTidur + ', Mulut: ' + p.mulutTidur + ', Catatan: ' + p.catatanTidur],
      ['Kesehatan & Kandungan', 'Kandungan: ' + p.kondisiKandungan + ' | 12 Bln: ' + p.perkembangan12Bln + ' | ASI: ' + p.disusuiOleh + ' (' + p.lamaAsi + ') | Susu: ' + p.jenisSusu],
      ['MPASI, Kelainan, Bakat, Penyakit Keras', p.makananTambahan + ' | Kelainan: ' + p.kelainanTubuh + ' | Bakat: ' + p.bakatAnak + ' | Penyakit Keras: ' + p.penyakitKeras],
      ['Riwayat Penyakit', diseaseSummary],
      ['Imunisasi', p.imunisasi],
      ['Skema & Saluran Pembayaran', p.rencanaBayar + ' - ' + p.saluranBayar],
      ['Berkas Dilampirkan', p.dokumenList],
      ['Penanda Tangan Surat Pernyataan', p.statement.signerName + ' (' + p.statement.relation + ')'],
    ];

    function csvCell(v) {
      return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    }

    var csvContent = '\uFEFF' + rows.map(function (r) {
      return csvCell(r[0]) + ',' + csvCell(r[1]);
    }).join('\r\n');

    var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    var slug = (p.namaAnak || 'calon-siswa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = 'Formulir_PPDB_' + p.regCode + '_' + slug + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 500);
    toast('Rekap data pendaftaran (.csv) berhasil diunduh.', 'success');
  }

  // 4. Confirmation Modal Management
  var modal = document.getElementById('ppdb-modal');
  var modalCloseBtn = document.getElementById('ppdb-modal-close');
  var modalDoneBtn = document.getElementById('ppdb-modal-done');
  var modalPrintBtn = document.getElementById('ppdb-print-btn');
  var modalCsvBtn = document.getElementById('ppdb-download-csv-btn');
  var modalWaBtn = document.getElementById('ppdb-modal-wa');
  var modalCode = document.getElementById('ppdb-modal-code');
  var modalSummary = document.getElementById('ppdb-modal-summary');

  function getFocusableInModal() {
    if (!modal) return [];
    return Array.prototype.slice.call(
      modal.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    );
  }

  function openModal() {
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (modalCloseBtn) modalCloseBtn.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (submitBtn && !submitBtn.hidden) submitBtn.focus();
  }

  if (modal) {
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
    if (modalDoneBtn) modalDoneBtn.addEventListener('click', closeModal);
    if (modalPrintBtn) {
      modalPrintBtn.addEventListener('click', function () {
        if (lastSubmittedPayload) {
          renderPrintSheet(lastSubmittedPayload);
        }
        window.print();
      });
    }
    if (modalCsvBtn) {
      modalCsvBtn.addEventListener('click', function () {
        if (lastSubmittedPayload) {
          downloadCsv(lastSubmittedPayload);
        }
      });
    }

    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === 'Tab') {
        var focusables = getFocusableInModal();
        if (focusables.length === 0) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  function addSummaryRow(label, value) {
    var dt = document.createElement('dt');
    dt.className = 'text-xs font-medium text-muted shrink-0';
    dt.textContent = label;
    var dd = document.createElement('dd');
    dd.className = 'text-sm font-semibold text-ink sm:text-right';
    dd.textContent = value;

    var row = document.createElement('div');
    row.className = 'flex flex-col sm:flex-row sm:justify-between gap-0.5 sm:gap-4 py-2 border-b border-sage-100 last:border-b-0';
    row.appendChild(dt);
    row.appendChild(dd);
    modalSummary.appendChild(row);
  }

  function nullableText(id) {
    var v = val(id);
    return v === '' ? null : v;
  }

  function nullableRadio(name) {
    var v = radioVal(name);
    return v === '' ? null : v;
  }

  function nullableInt(id) {
    var raw = val(id);
    if (raw === '') return null;
    var parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : raw;
  }

  function collectApiPayload(uploadedDocs) {
    var imunisasiChecked = [];
    form.querySelectorAll('input[name="imunisasi"]:checked').forEach(function (c) {
      imunisasiChecked.push(c.value);
    });

    var signerChoice = radioVal('penandatangan_pernyataan');
    var waliPayload = null;
    if (signerChoice === 'Wali Lainnya') {
      waliPayload = {
        relationStatus: val('wali-hubungan'),
        fullName: val('wali-nama'),
        occupation: val('wali-pekerjaan'),
        phone: val('wali-telp'),
      };
    }

    var riwayatPenyakit = getDiseaseRows()
      .filter(function (row) {
        return Boolean(row.jenis);
      })
      .map(function (row) {
        return {
          jenisPenyakit: row.jenis,
          waktuMenderita: row.waktu || null,
          lamaMenderita: row.lama || null,
        };
      });

    var consentEl = document.getElementById('persetujuan');

    return {
      academicYear: '2026/2027',
      kelompokBelajar: val('kelompok-belajar'),
      programKelas: radioVal('program_kelas'),
      ukuranHijau: val('ukuran-hijau'),
      ukuranBatik: val('ukuran-batik'),
      ukuranOlga: val('ukuran-olga'),
      penghasilanSebulan: val('penghasilan-sebulan'),
      emailOrtu: nullableText('email-ortu'),
      rencanaBayar: radioVal('rencana_bayar'),
      saluranBayar: radioVal('saluran_bayar'),
      penandatanganPernyataan: signerChoice,
      persetujuan: Boolean(consentEl && consentEl.checked),
      anak: {
        namaAnak: val('nama-anak'),
        namaPanggilan: nullableText('nama-panggilan'),
        nikAnak: val('nik-anak'),
        jenisKelamin: radioVal('jenis_kelamin'),
        agamaAnak: val('agama-anak') || 'Islam',
        tempatLahir: val('tempat-lahir'),
        tanggalLahir: val('tanggal-lahir'),
        alamatJalan: val('alamat'),
        alamatRt: val('alamat-rt'),
        alamatRw: val('alamat-rw'),
        desaKelurahan: val('desa-kelurahan'),
        kecamatan: val('kecamatan'),
        kabupaten: val('kabupaten'),
        kodePos: nullableText('kode-pos'),
        noWhatsapp: val('no-whatsapp'),
        jumlahSaudara: nullableInt('jumlah-saudara'),
        statusAnak: val('status-anak') || 'Orang Tua Lengkap',
        asalSekolah: nullableText('asal-sekolah'),
      },
      ayah: {
        relationStatus: val('status-ayah') || 'Ayah Kandung',
        fullName: val('nama-ayah'),
        birthPlace: val('tempat-lahir-ayah'),
        birthDate: val('tanggal-lahir-ayah'),
        nik: val('nik-ayah'),
        education: val('pendidikan-ayah'),
        occupation: val('pekerjaan-ayah'),
        phone: val('telp-ayah'),
      },
      ibu: {
        relationStatus: val('status-ibu') || 'Ibu Kandung',
        fullName: val('nama-ibu'),
        birthPlace: val('tempat-lahir-ibu'),
        birthDate: val('tanggal-lahir-ibu'),
        nik: val('nik-ibu'),
        education: val('pendidikan-ibu'),
        occupation: val('pekerjaan-ibu'),
        phone: val('telp-ibu'),
      },
      wali: waliPayload,
      keluargaKesehatan: {
        statusRumah: nullableRadio('status_rumah'),
        penghuniTotal: nullableInt('penghuni-total'),
        penghuniDewasa: nullableInt('penghuni-dewasa'),
        penghuniAnak: nullableInt('penghuni-anak'),
        tempatBermain: nullableRadio('tempat_bermain'),
        pergaulanSebaya: nullableRadio('pergaulan_sebaya'),
        makanPagi: nullableRadio('makan_pagi'),
        makanSiang: nullableRadio('makan_siang'),
        makanSore: nullableRadio('makan_sore'),
        makanSela: nullableRadio('makan_sela'),
        hubunganAyah: nullableRadio('hubungan_ayah'),
        hubunganIbu: nullableRadio('hubungan_ibu'),
        hubunganSaudara: nullableRadio('hubungan_saudara'),
        bakMandiri: nullableRadio('bak_mandiri'),
        babMandiri: nullableRadio('bab_mandiri'),
        tidurMalamJam: nullableText('tidur-malam-jam'),
        bangunPagiJam: nullableText('bangun-pagi-jam'),
        tidurSiangMulai: nullableText('tidur-siang-mulai'),
        tidurSiangSelesai: nullableText('tidur-siang-selesai'),
        kualitasTidurMalam: nullableRadio('kualitas_tidur_malam'),
        frekuensiTidurSiang: nullableRadio('frekuensi_tidur_siang'),
        kencingTidur: nullableRadio('kencing_tidur'),
        mulutTidur: nullableRadio('mulut_tidur'),
        catatanTidur: nullableText('catatan-tidur'),
        kondisiKandungan: nullableRadio('kondisi_kandungan'),
        ketKandungan: nullableText('ket-kandungan'),
        perkembangan12bln: nullableRadio('perkembangan_12bln'),
        ketPerkembangan: nullableText('ket-perkembangan'),
        disusuiOleh: nullableRadio('disusui_oleh'),
        lamaAsi: nullableInt('lama-asi'),
        jenisSusu: nullableRadio('jenis_susu'),
        makananTambahan: nullableText('makanan-tambahan'),
        kelainanTubuh: nullableText('kelainan-tubuh'),
        bakatAnak: nullableText('bakat-anak'),
        penyakitKeras: nullableText('penyakit-keras'),
        imunisasi: imunisasiChecked,
        imunisasiLainnya: nullableText('imunisasi-lainnya'),
      },
      riwayatPenyakit: riwayatPenyakit,
      documents: {
        akta: uploadedDocs.akta,
        kk: uploadedDocs.kk,
        foto: uploadedDocs.foto || null,
        buktiBayar: uploadedDocs.buktiBayar || null,
      },
    };
  }

  var BACKEND_FIELD_MAP = {
    penghasilanSebulan: { inputId: 'penghasilan-sebulan', errId: 'err-penghasilan-sebulan' },
    kelompokBelajar: { inputId: 'kelompok-belajar', errId: 'err-kelompok-belajar' },
    programKelas: { radioName: 'program_kelas', errId: 'err-program-kelas' },
    ukuranHijau: { inputId: 'ukuran-hijau', errId: 'err-ukuran-hijau' },
    ukuranBatik: { inputId: 'ukuran-batik', errId: 'err-ukuran-batik' },
    ukuranOlga: { inputId: 'ukuran-olga', errId: 'err-ukuran-olga' },
    emailOrtu: { inputId: 'email-ortu', errId: 'err-email-ortu' },
    rencanaBayar: { radioName: 'rencana_bayar', errId: 'err-rencana-bayar' },
    saluranBayar: { radioName: 'saluran_bayar', errId: 'err-saluran-bayar' },
    persetujuan: { inputId: 'persetujuan', errId: 'err-persetujuan' },
    'anak.namaAnak': { inputId: 'nama-anak', errId: 'err-nama-anak' },
    'anak.namaPanggilan': { inputId: 'nama-panggilan' },
    'anak.nikAnak': { inputId: 'nik-anak', errId: 'err-nik-anak' },
    'anak.jenisKelamin': { radioName: 'jenis_kelamin', errId: 'err-jenis-kelamin' },
    'anak.agamaAnak': { inputId: 'agama-anak' },
    'anak.tempatLahir': { inputId: 'tempat-lahir', errId: 'err-tempat-lahir' },
    'anak.tanggalLahir': { inputId: 'tanggal-lahir', errId: 'err-tanggal-lahir' },
    'anak.alamatJalan': { inputId: 'alamat', errId: 'err-alamat' },
    'anak.alamatRt': { inputId: 'alamat-rt', errId: 'err-alamat-rt' },
    'anak.alamatRw': { inputId: 'alamat-rw', errId: 'err-alamat-rw' },
    'anak.desaKelurahan': { inputId: 'desa-kelurahan', errId: 'err-desa-kelurahan' },
    'anak.kecamatan': { inputId: 'kecamatan', errId: 'err-kecamatan' },
    'anak.kabupaten': { inputId: 'kabupaten', errId: 'err-kabupaten' },
    'anak.kodePos': { inputId: 'kode-pos' },
    'anak.noWhatsapp': { inputId: 'no-whatsapp', errId: 'err-no-whatsapp' },
    'anak.jumlahSaudara': { inputId: 'jumlah-saudara' },
    'anak.statusAnak': { inputId: 'status-anak' },
    'anak.asalSekolah': { inputId: 'asal-sekolah' },
    'ayah.relationStatus': { inputId: 'status-ayah' },
    'ayah.fullName': { inputId: 'nama-ayah', errId: 'err-nama-ayah' },
    'ayah.birthPlace': { inputId: 'tempat-lahir-ayah', errId: 'err-tempat-lahir-ayah' },
    'ayah.birthDate': { inputId: 'tanggal-lahir-ayah', errId: 'err-tanggal-lahir-ayah' },
    'ayah.nik': { inputId: 'nik-ayah', errId: 'err-nik-ayah' },
    'ayah.education': { inputId: 'pendidikan-ayah', errId: 'err-pendidikan-ayah' },
    'ayah.occupation': { inputId: 'pekerjaan-ayah', errId: 'err-pekerjaan-ayah' },
    'ayah.phone': { inputId: 'telp-ayah', errId: 'err-telp-ayah' },
    'ibu.relationStatus': { inputId: 'status-ibu' },
    'ibu.fullName': { inputId: 'nama-ibu', errId: 'err-nama-ibu' },
    'ibu.birthPlace': { inputId: 'tempat-lahir-ibu', errId: 'err-tempat-lahir-ibu' },
    'ibu.birthDate': { inputId: 'tanggal-lahir-ibu', errId: 'err-tanggal-lahir-ibu' },
    'ibu.nik': { inputId: 'nik-ibu', errId: 'err-nik-ibu' },
    'ibu.education': { inputId: 'pendidikan-ibu', errId: 'err-pendidikan-ibu' },
    'ibu.occupation': { inputId: 'pekerjaan-ibu', errId: 'err-pekerjaan-ibu' },
    'ibu.phone': { inputId: 'telp-ibu', errId: 'err-telp-ibu' },
    wali: { inputId: 'wali-nama', errId: 'err-wali-nama' },
    'wali.fullName': { inputId: 'wali-nama', errId: 'err-wali-nama' },
    'wali.relationStatus': { inputId: 'wali-hubungan', errId: 'err-wali-hubungan' },
    'wali.occupation': { inputId: 'wali-pekerjaan', errId: 'err-wali-pekerjaan' },
    'wali.phone': { inputId: 'wali-telp', errId: 'err-wali-telp' },
    'keluargaKesehatan.penghuniTotal': { inputId: 'penghuni-total' },
    'keluargaKesehatan.penghuniDewasa': { inputId: 'penghuni-dewasa' },
    'keluargaKesehatan.penghuniAnak': { inputId: 'penghuni-anak' },
    'keluargaKesehatan.lamaAsi': { inputId: 'lama-asi' },
    documents: { inputId: 'doc-akta', errId: 'err-doc-akta', isDropzone: true },
    'documents.akta': { inputId: 'doc-akta', errId: 'err-doc-akta', isDropzone: true },
    'documents.kk': { inputId: 'doc-kk', errId: 'err-doc-kk', isDropzone: true },
    'documents.foto': { inputId: 'doc-foto', errId: 'err-doc-foto', isDropzone: true },
    'documents.buktiBayar': { inputId: 'doc-bukti-bayar', errId: 'err-doc-bukti-bayar', isDropzone: true },
  };

  function resolveFieldDescriptor(fieldPath) {
    if (!fieldPath) return null;
    if (BACKEND_FIELD_MAP[fieldPath]) {
      return BACKEND_FIELD_MAP[fieldPath];
    }
    if (fieldPath.indexOf('documents.akta.') === 0) return BACKEND_FIELD_MAP['documents.akta'];
    if (fieldPath.indexOf('documents.kk.') === 0) return BACKEND_FIELD_MAP['documents.kk'];
    if (fieldPath.indexOf('documents.foto.') === 0) return BACKEND_FIELD_MAP['documents.foto'];
    if (fieldPath.indexOf('documents.buktiBayar.') === 0) return BACKEND_FIELD_MAP['documents.buktiBayar'];
    return null;
  }

  function applyBackendErrors(err, activeSlot) {
    var firstFocusTarget = null;
    var assignedErrIds = {};

    if (activeSlot && activeSlot.inputEl) {
      var slotErrEl = activeSlot.errId ? document.getElementById(activeSlot.errId) : null;
      var slotDropzone = activeSlot.inputEl.closest('[data-dropzone]');
      setFieldError(
        activeSlot.inputEl,
        slotErrEl,
        (err && err.message) || 'Gagal mengunggah berkas persyaratan.',
        slotDropzone
      );
      firstFocusTarget = activeSlot.inputEl;
    }

    if (err && Array.isArray(err.errors)) {
      err.errors.forEach(function (item) {
        if (!item) return;
        var desc = resolveFieldDescriptor(item.field);
        if (!desc) return;

        var targetEl = desc.inputId
          ? document.getElementById(desc.inputId)
          : desc.radioName
          ? form.querySelector('input[name="' + desc.radioName + '"]')
          : null;
        var errEl = desc.errId ? document.getElementById(desc.errId) : null;
        var dropzone = desc.isDropzone && targetEl ? targetEl.closest('[data-dropzone]') : null;

        if (desc.errId && assignedErrIds[desc.errId]) {
          return;
        }
        if (desc.errId) {
          assignedErrIds[desc.errId] = true;
        }

        setFieldError(targetEl, errEl, item.message || err.message, dropzone);
        if (!firstFocusTarget && targetEl) {
          firstFocusTarget = targetEl;
        }
      });
    }

    if (err && err.status === 409 && typeof err.message === 'string') {
      if (/nik/i.test(err.message)) {
        var nikEl = document.getElementById('nik-anak');
        var nikErrEl = document.getElementById('err-nik-anak');
        setFieldError(nikEl, nikErrEl, err.message);
        if (!firstFocusTarget && nikEl) firstFocusTarget = nikEl;
      }
      if (/berkas|dokumen/i.test(err.message)) {
        clearAllDocCache();
      }
    }

    if (
      err &&
      ((err.status === 403 && /token|berkas/i.test(err.message || '')) ||
        (err.status === 400 && /kedaluwarsa|tidak ditemukan/i.test(err.message || '')))
    ) {
      clearAllDocCache();
    }

    if (firstFocusTarget) {
      firstFocusTarget.focus();
      firstFocusTarget.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (isSubmitting) return;

    var firstInvalid = validateForm();

    if (firstInvalid) {
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      toast('Mohon lengkapi bagian formulir yang bertanda merah terlebih dahulu.', 'warning');
      return;
    }

    if (!window.ABA_API) {
      toast('Layanan API belum siap. Muat ulang halaman lalu coba lagi.', 'warning');
      return;
    }

    var aktaInput = document.getElementById('doc-akta');
    var kkInput = document.getElementById('doc-kk');
    var fotoInput = document.getElementById('doc-foto');

    var uploadSlots = [
      {
        key: 'akta',
        inputEl: aktaInput,
        errId: 'err-doc-akta',
        file: aktaInput && aktaInput.files && aktaInput.files[0],
      },
      {
        key: 'kk',
        inputEl: kkInput,
        errId: 'err-doc-kk',
        file: kkInput && kkInput.files && kkInput.files[0],
      },
    ];

    if (fotoInput && fotoInput.files && fotoInput.files[0]) {
      uploadSlots.push({
        key: 'foto',
        inputEl: fotoInput,
        errId: 'err-doc-foto',
        file: fotoInput.files[0],
      });
    } else {
      clearDocCacheSlot('foto');
    }

    var origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    isSubmitting = true;
    if (submitBtn) {
      submitBtn.disabled = true;
    }

    var activeSlot = null;
    try {
      var uploadedDocs = {
        akta: null,
        kk: null,
        foto: null,
        buktiBayar: null,
      };
      var totalFiles = uploadSlots.length;

      for (var i = 0; i < totalFiles; i += 1) {
        var slot = uploadSlots[i];
        activeSlot = slot;
        if (submitBtn) {
          submitBtn.textContent = 'Mengunggah berkas (' + (i + 1) + '/' + totalFiles + ')...';
        }

        var sig = getFileSignature(slot.file);
        var cached = uploadedDocCache[slot.key];
        if (cached && cached.signature === sig && cached.id && cached.uploadToken) {
          uploadedDocs[slot.key] = {
            id: cached.id,
            uploadToken: cached.uploadToken,
          };
        } else {
          clearDocCacheSlot(slot.key);
          var uploadRes = await window.ABA_API.uploadPpdbDocument(slot.file, slot.key);
          var docData = uploadRes && uploadRes.data ? uploadRes.data : {};
          uploadedDocCache[slot.key] = {
            signature: sig,
            id: docData.id,
            uploadToken: docData.uploadToken,
          };
          uploadedDocs[slot.key] = {
            id: docData.id,
            uploadToken: docData.uploadToken,
          };
        }
      }

      if (mainProofPicker && mainProofPicker.hasFile()) {
        activeSlot = {
          key: 'bukti_bayar',
          inputEl: document.getElementById('doc-bukti-bayar'),
          errId: 'err-doc-bukti-bayar',
        };
        if (submitBtn) {
          submitBtn.textContent = 'Mengunggah bukti pembayaran...';
        }
        uploadedDocs.buktiBayar = await mainProofPicker.ensureUploaded();
      }

      activeSlot = null;
      if (submitBtn) {
        submitBtn.textContent = 'Menyimpan pendaftaran...';
      }

      var apiPayload = collectApiPayload(uploadedDocs);
      var regRes = await window.ABA_API.submitPpdbRegistration(apiPayload);
      var regCode = regRes && regRes.data && regRes.data.regCode ? regRes.data.regCode : '';

      var payload = collectFullPayload(regCode);
      lastSubmittedPayload = payload;
      renderPrintSheet(payload);

      if (modalCode) modalCode.textContent = regCode;
      if (modalSummary) {
        modalSummary.innerHTML = '';
        addSummaryRow('Nama Calon Siswa', payload.namaAnak + ' (' + payload.nikAnak + ')');
        addSummaryRow('Kelompok & Program', payload.kelompokShort + ' - ' + payload.programKelas);
        addSummaryRow('Ukuran Seragam (3 Stel)', payload.ukuranSeragamSummary);
        addSummaryRow('Orang Tua / Wali', payload.namaAyah + ' & ' + payload.namaIbu);
        addSummaryRow('Penanda Tangan Pernyataan', payload.statement.signerName + ' (' + payload.statement.relation + ')');
        addSummaryRow('Nomor WhatsApp', payload.noWa);
        addSummaryRow('Skema & Saluran Bayar', payload.rencanaBayar + ' (' + payload.saluranBayar + ')');
        addSummaryRow('Dokumen Terlampir', payload.dokumenList);
      }

      if (modalWaBtn && window.SCHOOL_CONFIG) {
        var waMsg =
          "Assalamu'alaikum, saya telah mengisi Formulir Pendaftaran PPDB BA 'Aisyiyah Pacitan TA 2026/2027.\n" +
          'Kode Referensi: ' + regCode + '\n' +
          'Nama Anak: ' + payload.namaAnak + ' (' + payload.jenisKelamin + ')\n' +
          'TTL: ' + payload.ttlAnak + '\n' +
          'Kelompok & Program: ' + payload.kelompokShort + ' / ' + payload.programKelas + '\n' +
          'Ukuran Seragam: ' + payload.ukuranSeragamSummary + '\n' +
          'Orang Tua: ' + payload.namaAyah + ' & ' + payload.namaIbu + '\n' +
          'Pembayaran: ' + payload.rencanaBayar + ' via ' + payload.saluranBayar + '\n' +
          'Saya siap melampirkan PDF Formulir Resmi, Surat Pernyataan, serta berkas Akta & KK.';
        modalWaBtn.setAttribute(
          'href',
          'https://wa.me/' + window.SCHOOL_CONFIG.whatsappNumber + '?text=' + encodeURIComponent(waMsg)
        );
      }

      if (!uploadedDocs.buktiBayar) {
        if (proofRegCodeInput) proofRegCodeInput.value = regCode;
        if (proofPhoneInput) proofPhoneInput.value = payload.noWa;
      }

      clearDraft();
      clearAllDocCache();
      if (mainProofPicker) mainProofPicker.clearCache();
      if (draftStatusEl) {
        draftStatusEl.textContent = 'Pendaftaran terkirim (' + regCode + '). Draft browser dibersihkan.';
      }
      toast('Pendaftaran berhasil disimpan dengan kode ' + regCode + '.', 'success');
      openModal();
    } catch (err) {
      applyBackendErrors(err, activeSlot);
      toast((err && err.message) || 'Gagal menyimpan pendaftaran. Silakan periksa kembali data Anda.', 'warning');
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

  function resetAllFormUI() {
    clearDraft();
    clearAllDocCache();
    if (mainProofPicker) mainProofPicker.clear();
    setTimeout(function () {
      form.querySelectorAll('[aria-invalid]').forEach(function (el) {
        el.removeAttribute('aria-invalid');
        el.classList.remove('is-error');
      });
      form.querySelectorAll('.form-error').forEach(function (err) {
        err.textContent = '';
        err.hidden = true;
      });
      form.querySelectorAll('[data-dropzone]').forEach(function (dz) {
        dz.classList.remove('has-file', 'is-error');
        var pv = dz.querySelector('[data-file-preview]');
        if (pv) {
          pv.innerHTML = '';
          pv.hidden = true;
        }
      });
      if (diseaseListEl) {
        diseaseListEl.innerHTML = '';
        diseaseListEl.appendChild(createDiseaseRow());
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
          window.lucide.createIcons({ nodes: [diseaseListEl] });
        }
      }
      if (ageHint) ageHint.textContent = 'Patokan usia dihitung per 1 Juli 2026.';
      if (draftStatusEl) draftStatusEl.textContent = 'Pengisian tersimpan otomatis sebagai draft di browser ini.';
      updateKartuPendaftaran();
      updateStatementPreview();
    }, 0);
  }

  form.addEventListener('reset', resetAllFormUI);

  if (clearDraftBtn) {
    clearDraftBtn.addEventListener('click', function () {
      form.reset();
      toast('Draft dan isian formulir berhasil direset.', 'info');
    });
  }

  // Restore Draft & Initial Live Sync
  restoreDraft();
  updateKartuPendaftaran();
  updateStatementPreview();
})();