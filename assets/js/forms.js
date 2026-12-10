(function () {
  'use strict';

  var ALLOWED_DOC_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
  var ALLOWED_PROOF_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
  var ALLOWED_PROOF_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
  var MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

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

  function refreshIcons(node) {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons(node ? { nodes: [node] } : undefined);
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
      "Transfer ke Bank Syariah Indonesia (BSI) No. Rek. <code>7297224586</code> a.n. <strong>Putri Mardika Margayanti</strong> (Bendahara PPDB BA 'Aisyiyah Pacitan), cantumkan berita <code>PPDB26_Nama Anak</code>, lalu unggah foto bukti pembayaran di bawah ini untuk membuka formulir pendaftaran.",
    'Transfer Bank BRI':
      "Transfer ke Bank Rakyat Indonesia (BRI) No. Rek. <code>006701006532536</code> a.n. <strong>Putri Mardika Margayanti</strong> (Bendahara PPDB BA 'Aisyiyah Pacitan), cantumkan berita <code>PPDB26_Nama Anak</code>, lalu unggah foto bukti pembayaran di bawah ini untuk membuka formulir pendaftaran.",
    'Tunai di Loket TU Sekolah':
      "Lakukan pembayaran tunai (cash) langsung di loket Tata Usaha BA 'Aisyiyah Pacitan pada jam kerja Senin - Sabtu, lalu unggah foto kuitansi resmi dari bendahara di bawah ini untuk membuka formulir pendaftaran.",
  };

  document.querySelectorAll('input[name="saluran_bayar"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (channelDetailBox && radio.checked) {
        var instr = CHANNEL_INSTRUCTIONS[radio.value] || '';
        channelDetailBox.innerHTML = '<strong>Instruksi:</strong> ' + instr;
      }
      var verifiedChannelEl = document.getElementById('ppdb-verified-channel');
      if (verifiedChannelEl && radio.checked) {
        verifiedChannelEl.textContent = radio.value;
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

  // 3. PPDB 2-Stage Payment Gate + Official Registration Form
  var form = document.getElementById('ppdb-form');
  if (!form) return;

  var DRAFT_STORAGE_KEY = 'aba_ppdb_draft_v2';
  var REF_DATE_STR = '2026-07-01T00:00:00';
  var DOC_INPUT_SLOTS = {
    'doc-akta': 'akta',
    'doc-kk': 'kk',
  };

  var lastSubmittedPayload = null;
  var saveTimer = null;
  var isSubmitting = false;
  var isUnlocking = false;
  var paymentGateUnlocked = false;
  var uploadedDocCache = {
    akta: null,
    kk: null,
  };

  // Stage 1 / Stepper Elements
  var stage1El = document.getElementById('ppdb-stage-1');
  var stage2El = document.getElementById('ppdb-stage-2');
  var unlockBtn = document.getElementById('ppdb-unlock-btn');
  var gateHintEl = document.getElementById('ppdb-gate-hint');
  var backStage1Btn = document.getElementById('ppdb-back-stage1-btn');
  var stepPill1 = document.getElementById('ppdb-step-pill-1');
  var stepPill2 = document.getElementById('ppdb-step-pill-2');
  var step1Status = document.getElementById('ppdb-step1-status');
  var step2Num = document.getElementById('ppdb-step2-num');
  var step2Status = document.getElementById('ppdb-step2-status');
  var verifiedFileNameEl = document.getElementById('ppdb-verified-file-name');
  var verifiedChannelEl = document.getElementById('ppdb-verified-channel');

  // Stage 2 Elements
  var submitBtn = document.getElementById('ppdb-submit-btn');
  var draftStatusEl = document.getElementById('ppdb-draft-status');
  var clearDraftBtn = document.getElementById('ppdb-clear-draft');
  var birthInput = document.getElementById('tanggal-lahir');
  var ageHint = document.getElementById('usia-hint');
  var printSheetEl = document.getElementById('ppdb-print-sheet');
  var kartuNamaMuridEl = document.getElementById('kartu-nama-murid');
  var kartuTempatLahirEl = document.getElementById('kartu-tempat-lahir');
  var kartuTanggalLahirEl = document.getElementById('kartu-tanggal-lahir');
  var kartuNamaOrtuEl = document.getElementById('kartu-nama-ortu');
  var kartuPekerjaanEl = document.getElementById('kartu-pekerjaan');
  var kartuAlamatEl = document.getElementById('kartu-alamat');

  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  function radioVal(name) {
    var checked = form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : '';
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
    var day = parseInt(parts[2], 10);
    if (isNaN(day) || mIdx < 0 || mIdx > 11) return dateStr;
    return day + ' ' + months[mIdx] + ' ' + parts[0];
  }

  function getFileSignature(file) {
    if (!file) return '';
    return [file.name || '', file.size || 0, file.lastModified || 0, file.type || ''].join('::');
  }

  function clearDocCacheSlot(slot) {
    if (slot && Object.prototype.hasOwnProperty.call(uploadedDocCache, slot)) {
      uploadedDocCache[slot] = null;
    }
  }

  function clearAllDocCache() {
    uploadedDocCache.akta = null;
    uploadedDocCache.kk = null;
    if (mainProofPicker) {
      mainProofPicker.clearCache();
    }
  }

  // Reusable Image Proof Picker (Bukti Pembayaran - WAJIB)
  function createImageProofPicker(options) {
    var input = options.input;
    var dropzone = options.dropzone;
    var previewContainer = options.previewContainer;
    var errorEl = options.errorEl;
    var onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;
    var activeObjectUrl = null;
    var cachedUpload = null;

    function notify(isValid) {
      if (onStateChange) onStateChange(Boolean(isValid));
    }

    function revokePreview() {
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
        activeObjectUrl = null;
      }
    }

    function clearSelection(showRequiredMsg) {
      revokePreview();
      cachedUpload = null;
      if (input) input.value = '';
      if (dropzone) dropzone.classList.remove('has-file');
      if (previewContainer) {
        previewContainer.innerHTML = '';
        previewContainer.hidden = true;
      }
      setFieldError(
        input,
        errorEl,
        showRequiredMsg ? 'Bukti pembayaran transfer wajib diunggah sebelum melanjutkan.' : '',
        dropzone
      );
      notify(false);
    }

    function validate(showRequiredError) {
      var files = input && input.files;
      if (!files || files.length === 0) {
        revokePreview();
        cachedUpload = null;
        if (dropzone) dropzone.classList.remove('has-file');
        if (previewContainer) {
          previewContainer.innerHTML = '';
          previewContainer.hidden = true;
        }
        setFieldError(
          input,
          errorEl,
          showRequiredError ? 'Bukti pembayaran transfer wajib diunggah sebelum melanjutkan.' : '',
          dropzone
        );
        notify(false);
        return false;
      }

      var file = files[0];
      var lowerName = String(file.name || '').toLowerCase();
      var validExt = ALLOWED_PROOF_EXTENSIONS.some(function (ext) {
        return lowerName.endsWith(ext);
      });
      var validMime = !file.type || ALLOWED_PROOF_MIMES.indexOf(file.type.toLowerCase()) !== -1;

      if (!validExt || !validMime) {
        clearSelection(false);
        setFieldError(input, errorEl, 'Format file harus gambar JPG, PNG, atau WebP.', dropzone);
        return false;
      }

      if (file.size <= 0) {
        clearSelection(false);
        setFieldError(input, errorEl, 'File gambar tidak boleh kosong.', dropzone);
        return false;
      }

      if (file.size > MAX_FILE_BYTES) {
        clearSelection(false);
        setFieldError(input, errorEl, 'Ukuran foto bukti pembayaran maksimal 2 MB.', dropzone);
        return false;
      }

      setFieldError(input, errorEl, '', dropzone);
      if (dropzone) dropzone.classList.add('has-file');

      var sig = getFileSignature(file);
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
        sizeEl.textContent = formatBytes(file.size) + ' - Siap diverifikasi';
        meta.appendChild(nameEl);
        meta.appendChild(sizeEl);

        var removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'shrink-0 min-h-[44px] px-3.5 rounded-full border border-sage-200 text-xs font-semibold text-ink hover:bg-sage-50';
        removeBtn.textContent = 'Hapus Foto';
        removeBtn.addEventListener('click', function () {
          clearSelection(false);
          if (input) input.focus();
        });

        row.appendChild(meta);
        row.appendChild(removeBtn);
        card.appendChild(imgWrap);
        card.appendChild(row);
        previewContainer.appendChild(card);
      }

      notify(true);
      return true;
    }

    async function ensureUploaded() {
      var files = input && input.files;
      if (!files || files.length === 0) {
        throw { message: 'Bukti pembayaran transfer wajib diunggah sebelum melanjutkan.' };
      }
      var file = files[0];
      var sig = getFileSignature(file);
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
      clear: function () {
        clearSelection(false);
      },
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

  function updateGateUI(hasValidFile) {
    if (unlockBtn) {
      unlockBtn.disabled = !hasValidFile || isUnlocking;
      unlockBtn.setAttribute('aria-disabled', String(!hasValidFile || isUnlocking));
    }
    if (gateHintEl) {
      if (hasValidFile) {
        gateHintEl.innerHTML =
          '<i data-lucide="check-circle-2" class="w-4 h-4 text-sage-700 shrink-0" aria-hidden="true"></i>' +
          '<span class="text-sage-800 font-medium">Foto bukti pembayaran siap. Klik tombol di samping untuk membuka formulir pendaftaran.</span>';
      } else {
        gateHintEl.innerHTML =
          '<i data-lucide="lock" class="w-4 h-4 text-accent-700 shrink-0" aria-hidden="true"></i>' +
          '<span>Unggah foto bukti pembayaran terlebih dahulu untuk membuka formulir pendaftaran.</span>';
      }
      refreshIcons(gateHintEl);
    }
  }

  function showStage1(reLock) {
    if (reLock) {
      paymentGateUnlocked = false;
    }
    if (stage1El) stage1El.hidden = false;
    if (stage2El) stage2El.hidden = true;

    if (stepPill1) {
      stepPill1.className = 'flex items-center gap-3 p-4 rounded-md border-2 border-sage-600 bg-sage-50';
    }
    if (step1Status) {
      step1Status.textContent = paymentGateUnlocked
        ? 'Terunggah (klik lanjut jika sudah sesuai)'
        : 'Wajib diunggah sebelum lanjut';
    }
    if (stepPill2) {
      stepPill2.className = 'flex items-center gap-3 p-4 rounded-md border border-sage-200 bg-cream/70 opacity-75';
    }
    if (step2Num) {
      step2Num.className = 'w-9 h-9 rounded-full bg-sage-100 text-muted font-display font-extrabold text-sm flex items-center justify-center shrink-0';
      step2Num.innerHTML = '<i data-lucide="lock" class="w-4 h-4" aria-hidden="true"></i>';
      refreshIcons(step2Num);
    }
    if (step2Status) {
      step2Status.textContent = 'Terkunci sebelum upload bukti bayar';
    }
  }

  function showStage2() {
    paymentGateUnlocked = true;
    if (verifiedFileNameEl) {
      verifiedFileNameEl.textContent = mainProofPicker ? mainProofPicker.getFileName() || 'Bukti Pembayaran' : 'Bukti Pembayaran';
    }
    if (verifiedChannelEl) {
      verifiedChannelEl.textContent = radioVal('saluran_bayar') || 'Transfer Bank BSI';
    }
    if (stage1El) stage1El.hidden = true;
    if (stage2El) stage2El.hidden = false;

    if (stepPill1) {
      stepPill1.className = 'flex items-center gap-3 p-4 rounded-md border border-sage-300 bg-sage-50/70';
    }
    if (step1Status) {
      step1Status.textContent = 'Terunggah & terverifikasi';
    }
    if (stepPill2) {
      stepPill2.className = 'flex items-center gap-3 p-4 rounded-md border-2 border-sage-600 bg-sage-50';
    }
    if (step2Num) {
      step2Num.className = 'w-9 h-9 rounded-full bg-sage-600 text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0';
      step2Num.textContent = '2';
    }
    if (step2Status) {
      step2Status.textContent = 'Terbuka - silakan lengkapi data';
    }
  }

  var mainProofPicker = createImageProofPicker({
    input: document.getElementById('doc-bukti-bayar'),
    dropzone: document.getElementById('dropzone-bukti-bayar'),
    previewContainer: document.getElementById('preview-bukti-bayar'),
    errorEl: document.getElementById('err-doc-bukti-bayar'),
    onStateChange: function (hasValidFile) {
      if (!hasValidFile) {
        paymentGateUnlocked = false;
        showStage1(true);
      }
      updateGateUI(hasValidFile);
    },
  });

  if (unlockBtn) {
    unlockBtn.addEventListener('click', async function () {
      if (isUnlocking) return;

      var rencanaOk = Boolean(radioVal('rencana_bayar'));
      setFieldError(
        form.querySelector('input[name="rencana_bayar"]'),
        document.getElementById('err-rencana-bayar'),
        rencanaOk ? '' : 'Pilih skema pembayaran.'
      );

      var saluranOk = Boolean(radioVal('saluran_bayar'));
      setFieldError(
        form.querySelector('input[name="saluran_bayar"]'),
        document.getElementById('err-saluran-bayar'),
        saluranOk ? '' : 'Pilih saluran pembayaran.'
      );

      var proofOk = mainProofPicker.validate(true);
      if (!rencanaOk || !saluranOk || !proofOk) {
        toast('Unggah foto bukti pembayaran transfer yang valid terlebih dahulu.', 'warning');
        return;
      }

      if (!window.ABA_API) {
        toast('Layanan server belum siap. Muat ulang halaman lalu coba lagi.', 'warning');
        return;
      }

      var origHtml = unlockBtn.innerHTML;
      isUnlocking = true;
      unlockBtn.disabled = true;
      unlockBtn.setAttribute('aria-disabled', 'true');
      unlockBtn.textContent = 'Memverifikasi bukti pembayaran...';

      try {
        await mainProofPicker.ensureUploaded();
        showStage2();
        toast('Bukti pembayaran terverifikasi! Silakan lengkapi formulir pendaftaran.', 'success');
        var secTop = document.getElementById('formulir-ppdb');
        if (secTop) {
          secTop.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            block: 'start',
          });
        }
      } catch (err) {
        setFieldError(
          document.getElementById('doc-bukti-bayar'),
          document.getElementById('err-doc-bukti-bayar'),
          (err && err.message) || 'Gagal mengunggah bukti pembayaran. Pastikan file gambar valid (JPG/PNG/WebP maks. 2 MB).',
          document.getElementById('dropzone-bukti-bayar')
        );
        toast((err && err.message) || 'Gagal memverifikasi bukti pembayaran.', 'warning');
      } finally {
        isUnlocking = false;
        unlockBtn.innerHTML = origHtml;
        refreshIcons(unlockBtn);
        updateGateUI(mainProofPicker.hasFile());
      }
    });
  }

  if (backStage1Btn) {
    backStage1Btn.addEventListener('click', function () {
      showStage1(false);
      updateGateUI(mainProofPicker.hasFile());
    });
  }

  // Required Document Validation (Akta & KK)
  function validateFileInput(input, required) {
    var errorId = input.getAttribute('data-error-target');
    var errorEl = errorId ? document.getElementById(errorId) : null;
    var dropzone = input.closest('[data-dropzone]');
    var preview = dropzone ? dropzone.querySelector('[data-file-preview]') : null;
    var files = input.files;

    if (!files || files.length === 0) {
      if (dropzone) dropzone.classList.remove('has-file');
      if (preview) {
        preview.innerHTML = '';
        preview.hidden = true;
      }
      if (required) {
        setFieldError(input, errorEl, 'Berkas ini wajib dilampirkan.', dropzone);
        return false;
      }
      setFieldError(input, errorEl, '', dropzone);
      return true;
    }

    var file = files[0];
    var lowerName = file.name.toLowerCase();
    var validExt = ALLOWED_DOC_EXTENSIONS.some(function (ext) {
      return lowerName.endsWith(ext);
    });

    if (!validExt) {
      input.value = '';
      if (dropzone) dropzone.classList.remove('has-file');
      if (preview) {
        preview.innerHTML = '';
        preview.hidden = true;
      }
      setFieldError(input, errorEl, 'Format file harus PDF, JPG, atau PNG.', dropzone);
      return false;
    }

    if (file.size > MAX_FILE_BYTES) {
      input.value = '';
      if (dropzone) dropzone.classList.remove('has-file');
      if (preview) {
        preview.innerHTML = '';
        preview.hidden = true;
      }
      setFieldError(input, errorEl, 'Ukuran file maksimal 2 MB. Kompres atau pilih file lain.', dropzone);
      return false;
    }

    setFieldError(input, errorEl, '', dropzone);
    if (dropzone) dropzone.classList.add('has-file');

    if (preview) {
      preview.hidden = false;
      preview.innerHTML = '';

      var wrap = document.createElement('div');
      wrap.className = 'flex items-center justify-between gap-3 rounded-sm bg-white border border-sage-200 px-3 py-2 text-xs';

      var info = document.createElement('div');
      info.className = 'min-w-0';
      var nameEl = document.createElement('p');
      nameEl.className = 'font-semibold text-ink truncate';
      nameEl.textContent = file.name;
      var metaEl = document.createElement('p');
      metaEl.className = 'text-muted';
      metaEl.textContent = formatBytes(file.size) + ' - Siap dikirim';
      info.appendChild(nameEl);
      info.appendChild(metaEl);

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'shrink-0 min-h-[44px] px-3 rounded-full border border-sage-200 text-xs font-semibold text-ink hover:bg-sage-50';
      removeBtn.textContent = 'Hapus';
      removeBtn.addEventListener('click', function () {
        input.value = '';
        clearDocCacheSlot(DOC_INPUT_SLOTS[input.id]);
        validateFileInput(input, false);
        input.focus();
      });

      wrap.appendChild(info);
      wrap.appendChild(removeBtn);
      preview.appendChild(wrap);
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

    var birth = new Date(birthInput.value + 'T00:00:00');
    var refDate = new Date(REF_DATE_STR);
    if (isNaN(birth.getTime())) return;

    var years = refDate.getFullYear() - birth.getFullYear();
    var months = refDate.getMonth() - birth.getMonth();
    if (refDate.getDate() < birth.getDate()) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    if (years < 0) {
      ageHint.textContent = 'Tanggal lahir belum valid. Periksa kembali tahun lahir anak.';
      return;
    }

    var recommendation =
      years < 4
        ? 'Di bawah usia minimal Kelompok A (konsultasikan dengan panitia PPDB).'
        : years < 5
        ? 'Rekomendasi: Kelompok A (TK A).'
        : years <= 6
        ? 'Rekomendasi: Kelompok B (TK B).'
        : 'Usia di atas 6 tahun (silakan konfirmasi ke panitia PPDB).';

    ageHint.textContent =
      'Usia per 1 Juli 2026: ' + years + ' tahun ' + months + ' bulan. ' + recommendation;
  }

  if (birthInput) {
    birthInput.addEventListener('change', updateAgeHint);
  }

  // Live Kartu Pendaftaran Bidirectional Sync
  function setSyncedInput(el, value) {
    if (!el || document.activeElement === el) return;
    if (el.value !== value) {
      el.value = value;
    }
  }

  function syncFromKartu(el) {
    if (!el || !el.id) return;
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
      var targetOrtu = document.getElementById('nama-ayah');
      if (targetOrtu) {
        targetOrtu.value = el.value;
        setFieldError(targetOrtu, document.getElementById('err-nama-ayah'), '');
      }
    } else if (el.id === 'kartu-pekerjaan') {
      var targetJob = document.getElementById('pekerjaan-ayah');
      if (targetJob) {
        targetJob.value = el.value;
        setFieldError(targetJob, document.getElementById('err-pekerjaan-ayah'), '');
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
    var namaAnakRaw = (document.getElementById('nama-anak') || {}).value || '';
    var tempatLahirRaw = (document.getElementById('tempat-lahir') || {}).value || '';
    var tanggalLahirRaw = birthInput ? birthInput.value : '';
    var ortuNameRaw = (document.getElementById('nama-ayah') || {}).value || '';
    var ortuJobRaw = (document.getElementById('pekerjaan-ayah') || {}).value || '';
    var alamatRaw = (document.getElementById('alamat') || {}).value || '';

    setSyncedInput(kartuNamaMuridEl, namaAnakRaw);
    setSyncedInput(kartuTempatLahirEl, tempatLahirRaw);
    setSyncedInput(kartuTanggalLahirEl, tanggalLahirRaw);
    setSyncedInput(kartuNamaOrtuEl, ortuNameRaw);
    setSyncedInput(kartuPekerjaanEl, ortuJobRaw);
    setSyncedInput(kartuAlamatEl, alamatRaw);
  }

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

  // Autosave Draft (localStorage)
  function saveDraft() {
    try {
      var data = {
        fields: {},
        radios: {},
        savedAt: new Date().toISOString(),
      };

      form.querySelectorAll('input, select, textarea').forEach(function (el) {
        if (!el.name || el.type === 'file' || el.name === 'persetujuan') return;
        if (el.type === 'radio') {
          if (el.checked) data.radios[el.name] = el.value;
        } else if (el.type !== 'checkbox') {
          data.fields[el.name] = el.value;
        }
      });

      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));

      if (draftStatusEl) {
        var now = new Date();
        var hh = String(now.getHours()).padStart(2, '0');
        var mm = String(now.getMinutes()).padStart(2, '0');
        draftStatusEl.textContent = 'Draft tersimpan otomatis pukul ' + hh + '.' + mm + ' WIB di browser ini.';
      }
    } catch (err) {
      // Ignore storage quota / private mode cleanly
    }
  }

  function scheduleDraftSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 280);
  }

  function restoreDraft() {
    try {
      var raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;

      if (data.fields) {
        Object.keys(data.fields).forEach(function (name) {
          var el = form.querySelector('[name="' + name + '"]');
          if (el && el.type !== 'file' && el.type !== 'radio' && el.type !== 'checkbox') {
            el.value = data.fields[name];
          }
        });
      }

      if (data.radios) {
        Object.keys(data.radios).forEach(function (name) {
          var target = form.querySelector('input[type="radio"][name="' + name + '"][value="' + data.radios[name] + '"]');
          if (target) {
            target.checked = true;
            if (name === 'saluran_bayar' && channelDetailBox && CHANNEL_INSTRUCTIONS[target.value]) {
              channelDetailBox.innerHTML = '<strong>Instruksi:</strong> ' + CHANNEL_INSTRUCTIONS[target.value];
            }
          }
        });
      }

      updateAgeHint();
      updateKartuPendaftaran();

      if (draftStatusEl) {
        draftStatusEl.textContent = 'Draft pengisian sebelumnya berhasil dipulihkan (berkas perlu dipilih ulang).';
      }
    } catch (err) {
      // Ignore malformed draft
    }
  }

  function clearDraft() {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (err) {
      // Ignore storage error
    }
  }

  // Wire file inputs (Akta & KK)
  form.querySelectorAll('[data-file-input]').forEach(function (input) {
    input.addEventListener('change', function () {
      clearDocCacheSlot(DOC_INPUT_SLOTS[input.id]);
      validateFileInput(input, false);
    });
  });

  // Live error clearing, Kartu Pendaftaran sync & draft save
  form.addEventListener('input', function (e) {
    var target = e.target;
    if (!target || target.type === 'file') return;
    if (target.id && target.id.indexOf('kartu-') === 0) {
      syncFromKartu(target);
    }
    var errId = target.getAttribute('aria-describedby');
    if (errId) {
      errId.split(' ').forEach(function (id) {
        if (id.indexOf('err-') === 0) {
          setFieldError(target, document.getElementById(id), '');
        }
      });
    }
    updateKartuPendaftaran();
    scheduleDraftSave();
  });

  form.addEventListener('change', function (e) {
    var target = e.target;
    if (!target || target.type === 'file') return;
    if (target.id && target.id.indexOf('kartu-') === 0) {
      syncFromKartu(target);
    }
    updateKartuPendaftaran();
    scheduleDraftSave();
  });

  // Validation Helpers
  function validatePhone(value, isWaStrict) {
    var cleaned = value.replace(/[\s\-()]/g, '');
    if (isWaStrict) {
      return /^(08|628|\+628)[0-9]{8,13}$/.test(cleaned);
    }
    return /^(0|\+?62)[0-9]{7,14}$/.test(cleaned);
  }

  function validateDateNotFuture(dateStr) {
    if (!dateStr) return false;
    var d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return false;
    return d <= new Date();
  }

  function validateStage2Form() {
    var firstInvalid = null;

    function rec(field, errId, msg) {
      var errEl = errId ? document.getElementById(errId) : null;
      setFieldError(field, errEl, msg);
      if (msg && !firstInvalid && field) firstInvalid = field;
    }

    // Identitas Anak & Program
    rec(document.getElementById('kelompok-belajar'), 'err-kelompok-belajar', val('kelompok-belajar') ? '' : 'Pilih kelompok belajar yang dituju.');
    rec(form.querySelector('input[name="program_kelas"]'), 'err-program-kelas', radioVal('program_kelas') ? '' : 'Pilih program kelas yang diinginkan.');
    rec(document.getElementById('ukuran-hijau'), 'err-ukuran-hijau', val('ukuran-hijau') ? '' : 'Pilih ukuran seragam hijau.');
    rec(document.getElementById('ukuran-batik'), 'err-ukuran-batik', val('ukuran-batik') ? '' : 'Pilih ukuran seragam batik.');
    rec(document.getElementById('ukuran-olga'), 'err-ukuran-olga', val('ukuran-olga') ? '' : 'Pilih ukuran seragam olahraga.');

    rec(document.getElementById('nama-anak'), 'err-nama-anak', val('nama-anak').length >= 3 ? '' : 'Masukkan nama lengkap anak minimal 3 karakter.');
    rec(document.getElementById('nik-anak'), 'err-nik-anak', /^\d{16}$/.test(val('nik-anak')) ? '' : 'NIK anak harus terdiri dari 16 digit angka.');
    rec(form.querySelector('input[name="jenis_kelamin"]'), 'err-jenis-kelamin', radioVal('jenis_kelamin') ? '' : 'Pilih jenis kelamin anak.');
    rec(document.getElementById('tempat-lahir'), 'err-tempat-lahir', val('tempat-lahir').length >= 2 ? '' : 'Masukkan kota/kabupaten tempat lahir anak.');
    rec(
      birthInput,
      'err-tanggal-lahir',
      validateDateNotFuture(val('tanggal-lahir')) ? '' : 'Pilih tanggal lahir anak yang valid (tidak melebihi hari ini).'
    );
    rec(document.getElementById('alamat'), 'err-alamat', val('alamat').length >= 5 ? '' : 'Tuliskan alamat jalan/dusun minimal 5 karakter.');
    rec(document.getElementById('alamat-rt'), 'err-alamat-rt', val('alamat-rt') ? '' : 'Isi RT.');
    rec(document.getElementById('alamat-rw'), 'err-alamat-rw', val('alamat-rw') ? '' : 'Isi RW.');
    rec(document.getElementById('desa-kelurahan'), 'err-desa-kelurahan', val('desa-kelurahan').length >= 2 ? '' : 'Masukkan desa/kelurahan.');
    rec(document.getElementById('kecamatan'), 'err-kecamatan', val('kecamatan').length >= 2 ? '' : 'Masukkan kecamatan.');
    rec(document.getElementById('kabupaten'), 'err-kabupaten', val('kabupaten').length >= 2 ? '' : 'Masukkan kabupaten.');
    rec(
      document.getElementById('no-whatsapp'),
      'err-no-whatsapp',
      validatePhone(val('no-whatsapp'), true) ? '' : 'Masukkan nomor WhatsApp aktif yang valid (contoh: 081234567890).'
    );

    // A. Identitas Orang Tua / Wali
    rec(document.getElementById('penghasilan-sebulan'), 'err-penghasilan-sebulan', val('penghasilan-sebulan') ? '' : 'Pilih kisaran penghasilan orang tua sebulan.');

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

    // B. Berkas Wajib (Akta & KK)
    var docAkta = document.getElementById('doc-akta');
    if (docAkta && !validateFileInput(docAkta, true) && !firstInvalid) firstInvalid = docAkta;

    var docKk = document.getElementById('doc-kk');
    if (docKk && !validateFileInput(docKk, true) && !firstInvalid) firstInvalid = docKk;

    // Persetujuan
    var consent = document.getElementById('persetujuan');
    rec(
      consent,
      'err-persetujuan',
      consent && consent.checked ? '' : 'Centang pernyataan kebenaran data pendaftaran terlebih dahulu.'
    );

    return firstInvalid;
  }

  // Collect Summary Payload for Print Sheet, CSV & Modal
  function collectFullPayload(regCode) {
    var groupSelect = document.getElementById('kelompok-belajar');
    var groupLabel = groupSelect && groupSelect.selectedIndex >= 0
      ? groupSelect.options[groupSelect.selectedIndex].text
      : '-';
    var groupShort = groupSelect && groupSelect.value === 'kelompok-a'
      ? 'Kelompok A'
      : groupSelect && groupSelect.value === 'kelompok-b'
      ? 'Kelompok B'
      : 'Kelompok A / B';

    var aktaFile = document.getElementById('doc-akta') && document.getElementById('doc-akta').files[0];
    var kkFile = document.getElementById('doc-kk') && document.getElementById('doc-kk').files[0];
    var buktiBayarFile = document.getElementById('doc-bukti-bayar') && document.getElementById('doc-bukti-bayar').files[0];

    var submittedDateText = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    return {
      regCode: regCode,
      submittedDateText: submittedDateText,
      kelompokLabel: groupLabel,
      kelompokShort: groupShort,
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
      rencanaBayar: radioVal('rencana_bayar') || '-',
      saluranBayar: radioVal('saluran_bayar') || '-',
      dokumenList: [
        buktiBayarFile ? 'Bukti Bayar: ' + buktiBayarFile.name : '',
        aktaFile ? 'Akta: ' + aktaFile.name : '',
        kkFile ? 'KK: ' + kkFile.name : '',
      ].filter(Boolean).join(', ') || '-',
    };
  }

  // Render Official Printable Sheet (#ppdb-print-sheet - clean without deleted B/C/Surat Pernyataan)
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

    var html =
      kopHtml +
      '<div class="print-doc-heading">' +
        '<p class="print-doc-title">FORMULIR PENDAFTARAN PESERTA DIDIK BARU TA 2026/2027</p>' +
        '<p class="print-doc-ref">Kode Referensi: <strong>' + escapeHtml(p.regCode) + '</strong> | Tanggal Isi: ' + escapeHtml(p.submittedDateText) + '</p>' +
      '</div>' +

      '<div class="print-section">' +
        '<p class="print-section-title">I. KARTU PENDAFTARAN, PROGRAM &amp; PEMBAYARAN</p>' +
        '<table class="print-table">' +
          rowHtml('Kelompok & Program', p.kelompokShort + ' | ' + p.programKelas) +
          rowHtml('Nama Murid', p.namaAnak) +
          rowHtml('Tempat & Tanggal Lahir', p.ttlAnak) +
          rowHtml('Nama Orang Tua', p.namaAyah + ' & ' + p.namaIbu) +
          rowHtml('Pekerjaan & Penghasilan/Bln', p.pekerjaanAyah + ' | ' + p.penghasilanSebulan) +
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
      '</div>';

    printSheetEl.innerHTML = html;
  }

  // CSV Export (UTF-8 BOM)
  function downloadCsv(p) {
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
      ['Skema & Saluran Pembayaran', p.rencanaBayar + ' - ' + p.saluranBayar],
      ['Berkas Dilampirkan', p.dokumenList],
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
  var modalClose = document.getElementById('ppdb-modal-close');
  var modalDone = document.getElementById('ppdb-modal-done');
  var modalCode = document.getElementById('ppdb-modal-code');
  var modalSummary = document.getElementById('ppdb-modal-summary');
  var modalWaBtn = document.getElementById('ppdb-modal-wa');
  var modalPrintBtn = document.getElementById('ppdb-print-btn');
  var modalCsvBtn = document.getElementById('ppdb-download-csv-btn');
  var previousFocus = null;

  function getFocusableInModal() {
    if (!modal) return [];
    return Array.prototype.slice.call(
      modal.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    );
  }

  function openModal() {
    if (!modal) return;
    previousFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (modalClose) modalClose.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalDone) modalDone.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
  }

  if (modalPrintBtn) {
    modalPrintBtn.addEventListener('click', function () {
      if (!lastSubmittedPayload) return;
      renderPrintSheet(lastSubmittedPayload);
      window.print();
    });
  }

  if (modalCsvBtn) {
    modalCsvBtn.addEventListener('click', function () {
      if (!lastSubmittedPayload) return;
      downloadCsv(lastSubmittedPayload);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (!modal || modal.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
    } else if (e.key === 'Tab') {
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

  function addSummaryRow(label, value) {
    if (!modalSummary) return;
    var row = document.createElement('div');
    row.className = 'py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm';
    var dt = document.createElement('dt');
    dt.className = 'text-muted font-medium';
    dt.textContent = label;
    var dd = document.createElement('dd');
    dd.className = 'font-semibold text-ink sm:text-right';
    dd.textContent = value;
    row.appendChild(dt);
    row.appendChild(dd);
    modalSummary.appendChild(row);
  }

  function nullableText(id) {
    var v = val(id);
    return v === '' ? null : v;
  }

  function nullableInt(id) {
    var v = val(id);
    if (v === '') return null;
    var n = parseInt(v, 10);
    return isNaN(n) ? null : n;
  }

  function collectApiPayload(uploadedDocs) {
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
      penandatanganPernyataan: null,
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
      wali: null,
      keluargaKesehatan: {},
      riwayatPenyakit: [],
      documents: {
        akta: uploadedDocs.akta,
        kk: uploadedDocs.kk,
        foto: null,
        buktiBayar: uploadedDocs.buktiBayar,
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
    rencanaBayar: { radioName: 'rencana_bayar', errId: 'err-rencana-bayar', stage: 1 },
    saluranBayar: { radioName: 'saluran_bayar', errId: 'err-saluran-bayar', stage: 1 },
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
    documents: { inputId: 'doc-akta', errId: 'err-doc-akta', isDropzone: true },
    'documents.akta': { inputId: 'doc-akta', errId: 'err-doc-akta', isDropzone: true },
    'documents.kk': { inputId: 'doc-kk', errId: 'err-doc-kk', isDropzone: true },
    'documents.buktiBayar': { inputId: 'doc-bukti-bayar', errId: 'err-doc-bukti-bayar', isDropzone: true, stage: 1 },
  };

  function resolveFieldDescriptor(fieldPath) {
    if (!fieldPath) return null;
    if (BACKEND_FIELD_MAP[fieldPath]) return BACKEND_FIELD_MAP[fieldPath];
    if (fieldPath.indexOf('documents.akta.') === 0) return BACKEND_FIELD_MAP['documents.akta'];
    if (fieldPath.indexOf('documents.kk.') === 0) return BACKEND_FIELD_MAP['documents.kk'];
    if (fieldPath.indexOf('documents.buktiBayar.') === 0) return BACKEND_FIELD_MAP['documents.buktiBayar'];
    return null;
  }

  function applyBackendErrors(err, activeSlot) {
    var firstFocusTarget = null;
    var needsStage1 = false;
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
      if (activeSlot.key === 'bukti_bayar') needsStage1 = true;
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

        if (desc.errId && assignedErrIds[desc.errId]) return;
        if (desc.errId) assignedErrIds[desc.errId] = true;
        if (desc.stage === 1) needsStage1 = true;

        setFieldError(targetEl, errEl, item.message || err.message, dropzone);
        if (!firstFocusTarget && targetEl) firstFocusTarget = targetEl;
      });
    }

    if (err && err.status === 409 && typeof err.message === 'string') {
      if (/nik/i.test(err.message)) {
        var nikEl = document.getElementById('nik-anak');
        setFieldError(nikEl, document.getElementById('err-nik-anak'), err.message);
        if (!firstFocusTarget && nikEl) firstFocusTarget = nikEl;
      }
      if (/berkas|dokumen|bukti/i.test(err.message)) {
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

    if (needsStage1) {
      showStage1(true);
      updateGateUI(mainProofPicker.hasFile());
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

    // Hard gate: cannot proceed without valid uploaded payment proof
    if (!paymentGateUnlocked || !mainProofPicker.hasFile()) {
      showStage1(true);
      mainProofPicker.validate(true);
      updateGateUI(mainProofPicker.hasFile());
      var proofInput = document.getElementById('doc-bukti-bayar');
      if (proofInput) proofInput.focus();
      toast('Unggah bukti pembayaran transfer terlebih dahulu di Tahap 1 sebelum mengirim pendaftaran.', 'warning');
      return;
    }

    var firstInvalid = validateStage2Form();
    if (firstInvalid) {
      firstInvalid.focus();
      firstInvalid.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'center',
      });
      toast('Mohon lengkapi bagian formulir yang bertanda merah terlebih dahulu.', 'warning');
      return;
    }

    if (!window.ABA_API) {
      toast('Layanan API belum siap. Muat ulang halaman lalu coba lagi.', 'warning');
      return;
    }

    var aktaInput = document.getElementById('doc-akta');
    var kkInput = document.getElementById('doc-kk');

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
        buktiBayar: null,
      };

      activeSlot = {
        key: 'bukti_bayar',
        inputEl: document.getElementById('doc-bukti-bayar'),
        errId: 'err-doc-bukti-bayar',
      };
      if (submitBtn) {
        submitBtn.textContent = 'Memastikan bukti pembayaran...';
      }
      uploadedDocs.buktiBayar = await mainProofPicker.ensureUploaded();

      for (var i = 0; i < uploadSlots.length; i += 1) {
        var slot = uploadSlots[i];
        activeSlot = slot;
        if (submitBtn) {
          submitBtn.textContent = 'Mengunggah berkas (' + (i + 1) + '/' + uploadSlots.length + ')...';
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
          'Pembayaran: ' + payload.rencanaBayar + ' via ' + payload.saluranBayar + ' (bukti transfer sudah diunggah di website).';
        modalWaBtn.setAttribute(
          'href',
          'https://wa.me/' + window.SCHOOL_CONFIG.whatsappNumber + '?text=' + encodeURIComponent(waMsg)
        );
      }

      clearDraft();
      clearAllDocCache();
      if (draftStatusEl) {
        draftStatusEl.textContent = 'Pendaftaran terkirim (' + regCode + '). Draft browser dibersihkan.';
      }
      toast('Pendaftaran dan bukti pembayaran berhasil disimpan dengan kode ' + regCode + '.', 'success');
      openModal();
    } catch (err) {
      applyBackendErrors(err, activeSlot);
      toast((err && err.message) || 'Gagal menyimpan pendaftaran. Silakan periksa kembali data Anda.', 'warning');
    } finally {
      isSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origBtnHtml;
        refreshIcons(submitBtn);
      }
    }
  });

  function resetAllFormUI() {
    clearDraft();
    clearAllDocCache();
    if (mainProofPicker) mainProofPicker.clear();
    showStage1(true);
    updateGateUI(false);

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
      if (ageHint) ageHint.textContent = 'Patokan usia dihitung per 1 Juli 2026.';
      if (draftStatusEl) draftStatusEl.textContent = 'Pengisian tersimpan otomatis sebagai draft di browser ini.';
      updateKartuPendaftaran();
    }, 0);
  }

  form.addEventListener('reset', resetAllFormUI);

  if (clearDraftBtn) {
    clearDraftBtn.addEventListener('click', function () {
      clearDraft();
      if (stage2El) {
        stage2El.querySelectorAll('input, select, textarea').forEach(function (el) {
          if (el.type === 'file') {
            el.value = '';
          } else if (el.type === 'checkbox') {
            el.checked = false;
          } else if (el.type === 'radio') {
            el.checked = el.defaultChecked;
          } else if (el.tagName === 'SELECT') {
            el.selectedIndex = 0;
          } else {
            el.value = el.defaultValue || '';
          }
          el.removeAttribute('aria-invalid');
          el.classList.remove('is-error');
        });
        stage2El.querySelectorAll('.form-error').forEach(function (err) {
          err.textContent = '';
          err.hidden = true;
        });
        stage2El.querySelectorAll('[data-dropzone]').forEach(function (dz) {
          dz.classList.remove('has-file', 'is-error');
          var pv = dz.querySelector('[data-file-preview]');
          if (pv) {
            pv.innerHTML = '';
            pv.hidden = true;
          }
        });
      }
      uploadedDocCache.akta = null;
      uploadedDocCache.kk = null;
      if (ageHint) ageHint.textContent = 'Patokan usia dihitung per 1 Juli 2026.';
      if (draftStatusEl) draftStatusEl.textContent = 'Draft isian formulir berhasil dibersihkan.';
      updateKartuPendaftaran();
      toast('Draft isian formulir berhasil dibersihkan.', 'info');
    });
  }

  // Initial state: Stage 1 locked until valid payment proof uploaded; restore saved field draft silently
  restoreDraft();
  updateKartuPendaftaran();
  showStage1(true);
  updateGateUI(false);
})();
