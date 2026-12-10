(function () {
  'use strict';

  var DEFAULT_GALLERY_CATEGORIES = [
    'keagamaan',
    'belajar',
    'kreativitas',
    'fasilitas',
    'kegiatan',
    'ekstrakurikuler',
    'prestasi',
    'parenting'
  ];

  var CATEGORY_META = {
    keagamaan: { label: 'Keagamaan', badge: 'text-bg-warning' },
    belajar: { label: 'Belajar', badge: 'text-bg-success' },
    kreativitas: { label: 'Kreativitas', badge: 'text-bg-info' },
    fasilitas: { label: 'Fasilitas', badge: 'text-bg-secondary' },
    kegiatan: { label: 'Kegiatan', badge: 'text-bg-primary' },
    ekstrakurikuler: { label: 'Ekstrakurikuler', badge: 'text-bg-success' },
    prestasi: { label: 'Prestasi', badge: 'text-bg-warning' },
    parenting: { label: 'Parenting', badge: 'text-bg-info' }
  };

  function slugifyCategory(raw) {
    return String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-');
  }

  function getCategoryMeta(slug) {
    var key = String(slug || '').trim().toLowerCase();
    if (CATEGORY_META[key]) {
      return CATEGORY_META[key];
    }
    var label = key
      .split('-')
      .filter(Boolean)
      .map(function (part) {
        return part.charAt(0).toUpperCase() + part.slice(1);
      })
      .join(' ');
    return {
      label: label || 'Galeri',
      badge: 'text-bg-primary'
    };
  }

  var MAX_IMAGE_BYTES = 2 * 1024 * 1024;
  var ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

  // Panel DOM
  var panelAppearance = document.getElementById('panel-appearance');
  if (!panelAppearance) return;

  var refreshBtn = document.getElementById('cms-refresh-btn');
  var retryBtn = document.getElementById('cms-retry-btn');
  var loadingEl = document.getElementById('cms-loading');
  var errorEl = document.getElementById('cms-error');
  var errorMsgEl = document.getElementById('cms-error-msg');
  var contentWrap = document.getElementById('cms-content-wrap');

  var subtabButtons = Array.prototype.slice.call(document.querySelectorAll('[data-cms-subtab]'));
  var subtabPanes = Array.prototype.slice.call(document.querySelectorAll('[data-cms-pane]'));

  // Hero DOM
  var heroSlidesGrid = document.getElementById('cms-hero-slides-grid');
  var addHeroSlideBtn = document.getElementById('cms-add-hero-slide-btn');
  var heroTextForm = document.getElementById('cms-hero-text-form');
  var heroFormAlert = document.getElementById('cms-hero-form-alert');
  var heroHeadingInput = document.getElementById('cms-hero-heading');
  var heroSubtitleInput = document.getElementById('cms-hero-subtitle');
  var heroCtaPrimaryInput = document.getElementById('cms-hero-cta-primary');
  var heroCtaSecondaryInput = document.getElementById('cms-hero-cta-secondary');
  var heroInfoLineInput = document.getElementById('cms-hero-info-line');
  var heroTextSubmitBtn = document.getElementById('cms-hero-text-submit');

  // Principal DOM
  var principalForm = document.getElementById('cms-principal-form');
  var principalAlert = document.getElementById('cms-principal-alert');
  var principalPreview = document.getElementById('cms-principal-preview');
  var principalFileInput = document.getElementById('cms-principal-file-input');
  var principalPhotoUrlInput = document.getElementById('cms-principal-photo-url');
  var principalUploadBtn = document.getElementById('cms-principal-upload-btn');
  var principalRemovePhotoBtn = document.getElementById('cms-principal-remove-photo-btn');
  var principalUploadStatus = document.getElementById('cms-principal-upload-status');
  var principalNameInput = document.getElementById('cms-principal-name');
  var principalRoleInput = document.getElementById('cms-principal-role');
  var principalHeadingInput = document.getElementById('cms-principal-heading');
  var principalSalutationInput = document.getElementById('cms-principal-salutation');
  var principalParagraphsInput = document.getElementById('cms-principal-paragraphs');
  var principalSubmitBtn = document.getElementById('cms-principal-submit');

  // Facilities DOM
  var addFacilityBtn = document.getElementById('cms-add-facility-btn');
  var facilitiesGrid = document.getElementById('cms-facilities-grid');

  // Gallery DOM
  var addGalleryBtn = document.getElementById('cms-add-gallery-btn');
  var homeQuotaBadge = document.getElementById('cms-home-quota-badge');
  var galleryFiltersWrap = document.getElementById('cms-gallery-filters');
  var galleryGrid = document.getElementById('cms-gallery-grid');

  // Hallway DOM
  var hallwayForm = document.getElementById('cms-hallway-form');
  var hallwayAlert = document.getElementById('cms-hallway-alert');
  var hallwayPreview = document.getElementById('cms-hallway-preview');
  var hallwayFileInput = document.getElementById('cms-hallway-file-input');
  var hallwayPhotoUrlInput = document.getElementById('cms-hallway-photo-url');
  var hallwayUploadBtn = document.getElementById('cms-hallway-upload-btn');
  var hallwayRemovePhotoBtn = document.getElementById('cms-hallway-remove-photo-btn');
  var hallwayUploadStatus = document.getElementById('cms-hallway-upload-status');
  var hallwayTitleInput = document.getElementById('cms-hallway-title');
  var hallwaySubtitleInput = document.getElementById('cms-hallway-subtitle');
  var hallwayRoomsInput = document.getElementById('cms-hallway-rooms');
  var hallwaySubmitBtn = document.getElementById('cms-hallway-submit');

  // Achievements DOM
  var addAchievementBtn = document.getElementById('cms-add-achievement-btn');
  var achievementsGrid = document.getElementById('cms-achievements-grid');

  // Reusable CMS Modal DOM
  var cmsModal = document.getElementById('admin-cms-modal');
  var cmsModalEyebrow = document.getElementById('admin-cms-modal-eyebrow');
  var cmsModalTitle = document.getElementById('admin-cms-modal-title');
  var cmsModalClose = document.getElementById('admin-cms-modal-close');
  var cmsModalCancel = document.getElementById('admin-cms-modal-cancel');
  var cmsForm = document.getElementById('admin-cms-form');
  var cmsFormAlert = document.getElementById('admin-cms-form-alert');
  var cmsFormSubmit = document.getElementById('admin-cms-form-submit');

  var modalPhotoRequired = document.getElementById('cms-modal-photo-required');
  var modalUploadStatus = document.getElementById('cms-modal-upload-status');
  var modalFileInput = document.getElementById('cms-modal-file-input');
  var modalUploadBtn = document.getElementById('cms-modal-upload-btn');
  var modalRemovePhotoBtn = document.getElementById('cms-modal-remove-photo-btn');
  var modalPreviewWrap = document.getElementById('cms-modal-preview-wrap');
  var modalPreviewImg = document.getElementById('cms-modal-preview-img');
  var modalImageUrlInput = document.getElementById('cms-modal-image-url');

  var fieldsHero = document.getElementById('cms-fields-hero');
  var heroSlideAltInput = document.getElementById('cms-hero-slide-alt');

  var fieldsFacility = document.getElementById('cms-fields-facility');
  var facilityTitleInput = document.getElementById('cms-facility-title');
  var facilityIconSelect = document.getElementById('cms-facility-icon');
  var facilityDescInput = document.getElementById('cms-facility-desc');
  var facilityAltInput = document.getElementById('cms-facility-alt');

  var fieldsGallery = document.getElementById('cms-fields-gallery');
  var galleryTitleInput = document.getElementById('cms-gallery-title');
  var galleryCategorySelect = document.getElementById('cms-gallery-category');
  var galleryCustomCategoryWrap = document.getElementById('cms-gallery-custom-category-wrap');
  var galleryCustomCategoryInput = document.getElementById('cms-gallery-custom-category');
  var galleryShortInput = document.getElementById('cms-gallery-short');
  var galleryCaptionInput = document.getElementById('cms-gallery-caption');
  var galleryAltInput = document.getElementById('cms-gallery-alt');
  var galleryBadgeInput = document.getElementById('cms-gallery-badge');
  var galleryShowHomeInput = document.getElementById('cms-gallery-show-home');
  var galleryHomeFeaturedInput = document.getElementById('cms-gallery-home-featured');

  var fieldsAchievement = document.getElementById('cms-fields-achievement');
  var achievementTitleInput = document.getElementById('cms-achievement-title');
  var achievementYearInput = document.getElementById('cms-achievement-year');
  var achievementCategoryInput = document.getElementById('cms-achievement-category');
  var achievementDescInput = document.getElementById('cms-achievement-desc');
  var achievementAltInput = document.getElementById('cms-achievement-alt');

  var modalSortOrderInput = document.getElementById('cms-modal-sort-order');
  var modalActiveInput = document.getElementById('cms-modal-active');

  var cmsState = {
    activeSubtab: 'hero',
    galleryFilter: 'semua',
    requestSeq: 0,
    data: null,
    isSavingHeroText: false,
    isSavingPrincipal: false,
    isUploadingPrincipal: false,
    principalPendingMediaIds: [],
    isSavingHallway: false,
    isUploadingHallway: false,
    hallwayPendingMediaIds: [],
    modal: {
      mode: null,
      editingId: null,
      isSaving: false,
      isUploading: false,
      pendingMediaIds: []
    }
  };

  function getAdminBridge() {
    return window.ABA_ADMIN || null;
  }

  function esc(str) {
    var bridge = getAdminBridge();
    if (bridge && typeof bridge.escapeHtml === 'function') {
      return bridge.escapeHtml(str);
    }
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function previewSrc(url) {
    var bridge = getAdminBridge();
    if (bridge && typeof bridge.resolveAdminPreviewSrc === 'function') {
      return bridge.resolveAdminPreviewSrc(url);
    }
    return '';
  }

  function toast(msg, type) {
    var bridge = getAdminBridge();
    if (bridge && typeof bridge.toast === 'function') {
      bridge.toast(msg, type);
    }
  }

  function refreshIcons(node) {
    var bridge = getAdminBridge();
    if (bridge && typeof bridge.refreshIcons === 'function') {
      bridge.refreshIcons(node);
    }
  }

  function setAlert(el, msg) {
    var bridge = getAdminBridge();
    if (bridge && typeof bridge.setAlertBox === 'function') {
      bridge.setAlertBox(el, msg);
    }
  }

  function formatBytes(bytes) {
    var bridge = getAdminBridge();
    if (bridge && typeof bridge.formatBytes === 'function') {
      return bridge.formatBytes(bytes);
    }
    return String(bytes || 0) + ' B';
  }

  function cleanupMedia(ids, keepUrl) {
    var bridge = getAdminBridge();
    if (bridge && typeof bridge.cleanupUnreferencedMediaList === 'function') {
      bridge.cleanupUnreferencedMediaList(ids, keepUrl);
    }
  }

  function validateClientImageFile(file) {
    if (!file) return 'Pilih file gambar terlebih dahulu.';
    if (ALLOWED_IMAGE_TYPES.indexOf(file.type) === -1) {
      return 'Format foto harus JPG, PNG, atau WebP.';
    }
    if (file.size <= 0) {
      return 'File foto kosong.';
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return 'Ukuran foto maksimal 2 MB.';
    }
    return '';
  }

  function parseParagraphLines(rawText) {
    return String(rawText || '')
      .replace(/\r\n/g, '\n')
      .split(/\n+/)
      .map(function (line) {
        return line.trim();
      })
      .filter(Boolean);
  }

  function setPanelView(mode, errText) {
    if (loadingEl) loadingEl.hidden = mode !== 'loading';
    if (errorEl) errorEl.hidden = mode !== 'error';
    if (contentWrap) contentWrap.hidden = mode !== 'content';
    if (mode === 'error' && errorMsgEl) {
      errorMsgEl.textContent = errText || 'Terjadi gangguan saat memuat pengaturan tampilan.';
    }
  }

  function switchSubtab(key) {
    cmsState.activeSubtab = key;
    subtabButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-cms-subtab') === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    subtabPanes.forEach(function (pane) {
      pane.hidden = pane.getAttribute('data-cms-pane') !== key;
    });
    refreshIcons(contentWrap);
  }

  subtabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchSubtab(btn.getAttribute('data-cms-subtab'));
    });
  });

  // =========================================================================
  // RENDERERS
  // =========================================================================
  function renderHeroSection() {
    var data = cmsState.data;
    if (!data) return;

    var slides = Array.isArray(data.heroSlides) ? data.heroSlides : [];
    var activeCount = slides.filter(function (s) {
      return s.isActive;
    }).length;

    if (heroSlidesGrid) {
      if (slides.length === 0) {
        heroSlidesGrid.innerHTML =
          '<div class="col-12"><div class="alert alert-light border small mb-0">Belum ada slide banner. Tambahkan minimal 1 foto slide.</div></div>';
      } else {
        heroSlidesGrid.innerHTML = slides
          .map(function (slide) {
            var src = previewSrc(slide.imageUrl);
            var statusBadge = slide.isActive
              ? '<span class="badge text-bg-success">Aktif</span>'
              : '<span class="badge text-bg-secondary">Nonaktif</span>';
            var disableDelete = slide.isActive && activeCount <= 1;

            return (
              '<div class="col-12 col-md-6 col-xl-3">' +
              '  <div class="card h-100 mb-0 overflow-hidden border">' +
              (src
                ? '<img src="' + esc(src) + '" alt="' + esc(slide.altText) + '" class="cms-media-thumb">'
                : '<div class="cms-media-placeholder"><i data-lucide="image" class="lucide-icon-lg" aria-hidden="true"></i><span class="small">Tanpa Foto</span></div>') +
              '    <div class="card-body p-3 d-flex flex-column justify-content-between gap-2">' +
              '      <div>' +
              '        <div class="d-flex flex-wrap align-items-center gap-1 mb-2">' +
              statusBadge +
              '          <span class="badge text-bg-light border">Urutan ' + esc(String(slide.sortOrder)) + '</span>' +
              '        </div>' +
              '        <p class="small text-body-secondary mb-0">' + esc(slide.altText) + '</p>' +
              '      </div>' +
              '      <div class="d-flex flex-wrap gap-2 pt-2 border-top">' +
              '        <button type="button" data-cms-edit-hero="' + esc(String(slide.id)) + '" class="btn btn-outline-primary btn-sm flex-fill">Edit</button>' +
              '        <button type="button" data-cms-delete-hero="' + esc(String(slide.id)) + '" class="btn btn-outline-danger btn-sm"' +
              (disableDelete ? ' disabled title="Minimal 1 slide aktif harus tersedia"' : '') +
              '>Hapus</button>' +
              '      </div>' +
              '    </div>' +
              '  </div>' +
              '</div>'
            );
          })
          .join('');

        heroSlidesGrid.querySelectorAll('[data-cms-edit-hero]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = Number(btn.getAttribute('data-cms-edit-hero'));
            var found = slides.find(function (s) {
              return s.id === id;
            });
            if (found) openCmsModal('hero', found);
          });
        });

        heroSlidesGrid.querySelectorAll('[data-cms-delete-hero]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = Number(btn.getAttribute('data-cms-delete-hero'));
            var found = slides.find(function (s) {
              return s.id === id;
            });
            if (!found) return;
            confirmDelete(
              'Hapus Slide Banner',
              'Apakah Anda yakin ingin menghapus slide banner "' + found.altText + '"?',
              async function () {
                await window.ABA_API.deleteAdminHeroSlide(found.id);
                toast('Slide banner berhasil dihapus.', 'success');
                await loadSiteContent();
              }
            );
          });
        });
      }
    }

    var hero = data.hero || {};
    if (heroHeadingInput) heroHeadingInput.value = hero.heading || '';
    if (heroSubtitleInput) heroSubtitleInput.value = hero.subtitle || '';
    if (heroCtaPrimaryInput) heroCtaPrimaryInput.value = hero.primaryCtaLabel || '';
    if (heroCtaSecondaryInput) heroCtaSecondaryInput.value = hero.secondaryCtaLabel || '';
    if (heroInfoLineInput) heroInfoLineInput.value = hero.infoLine || '';
    setAlert(heroFormAlert, '');
  }

  function renderPrincipalPreview(url, name) {
    var src = previewSrc(url);
    if (principalPreview) {
      if (src) {
        principalPreview.innerHTML =
          '<img src="' + esc(src) + '" alt="' + esc(name || 'Foto Kepala Sekolah') + '">';
      } else {
        principalPreview.innerHTML =
          '<i data-lucide="user-round" class="lucide-icon-lg text-secondary mb-2" aria-hidden="true"></i>' +
          '<span class="small text-body-secondary px-2">Belum ada foto Kepala Sekolah</span>';
        refreshIcons(principalPreview);
      }
    }
    if (principalRemovePhotoBtn) {
      principalRemovePhotoBtn.hidden = !String(url || '').trim();
    }
  }

  function renderPrincipalSection() {
    var data = cmsState.data;
    if (!data) return;
    var p = data.principalGreeting || {};

    if (principalPhotoUrlInput) principalPhotoUrlInput.value = p.photoUrl || '';
    if (principalNameInput) principalNameInput.value = p.name || '';
    if (principalRoleInput) principalRoleInput.value = p.role || '';
    if (principalHeadingInput) principalHeadingInput.value = p.heading || '';
    if (principalSalutationInput) principalSalutationInput.value = p.salutation || '';
    if (principalParagraphsInput) {
      principalParagraphsInput.value = Array.isArray(p.paragraphs) ? p.paragraphs.join('\n\n') : '';
    }
    setAlert(principalAlert, '');
    renderPrincipalPreview(p.photoUrl || '', p.name || '');
  }

  function renderFacilitiesSection() {
    var data = cmsState.data;
    if (!data || !facilitiesGrid) return;
    var facilities = Array.isArray(data.facilities) ? data.facilities : [];

    if (facilities.length === 0) {
      facilitiesGrid.innerHTML =
        '<div class="col-12"><div class="alert alert-light border small mb-0">Belum ada data fasilitas sekolah. Klik Tambah Fasilitas untuk menambahkan.</div></div>';
      return;
    }

    facilitiesGrid.innerHTML = facilities
      .map(function (item) {
        var src = previewSrc(item.imageUrl);
        var statusBadge = item.isActive
          ? '<span class="badge text-bg-success">Aktif</span>'
          : '<span class="badge text-bg-secondary">Nonaktif</span>';
        var photoBadge = src
          ? ''
          : '<span class="badge text-bg-warning">Belum Ada Foto</span>';

        return (
          '<div class="col-12 col-md-6 col-xl-3">' +
          '  <div class="card h-100 mb-0 overflow-hidden border">' +
          (src
            ? '<img src="' + esc(src) + '" alt="' + esc(item.imageAlt || item.title) + '" class="cms-media-thumb">'
            : '<div class="cms-media-placeholder"><i data-lucide="image-off" class="lucide-icon-lg" aria-hidden="true"></i><span class="small fw-semibold">Belum ada foto</span><span class="small">Klik Edit untuk unggah foto</span></div>') +
          '    <div class="card-body p-3 d-flex flex-column justify-content-between gap-2">' +
          '      <div>' +
          '        <div class="d-flex flex-wrap align-items-center gap-1 mb-2">' +
          statusBadge +
          photoBadge +
          '          <span class="badge text-bg-light border">Urutan ' + esc(String(item.sortOrder)) + '</span>' +
          '        </div>' +
          '        <h4 class="h6 fw-bold mb-1">' + esc(item.title) + '</h4>' +
          '        <p class="small text-body-secondary mb-0">' + esc(item.description) + '</p>' +
          '      </div>' +
          '      <div class="d-flex flex-wrap gap-2 pt-2 border-top">' +
          '        <button type="button" data-cms-edit-facility="' + esc(String(item.id)) + '" class="btn btn-outline-primary btn-sm flex-fill">Edit / Foto</button>' +
          '        <button type="button" data-cms-delete-facility="' + esc(String(item.id)) + '" class="btn btn-outline-danger btn-sm">Hapus</button>' +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          '</div>'
        );
      })
      .join('');

    facilitiesGrid.querySelectorAll('[data-cms-edit-facility]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-cms-edit-facility'));
        var found = facilities.find(function (f) {
          return f.id === id;
        });
        if (found) openCmsModal('facility', found);
      });
    });

    facilitiesGrid.querySelectorAll('[data-cms-delete-facility]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-cms-delete-facility'));
        var found = facilities.find(function (f) {
          return f.id === id;
        });
        if (!found) return;
        confirmDelete(
          'Hapus Fasilitas Sekolah',
          'Apakah Anda yakin ingin menghapus fasilitas "' + found.title + '"?',
          async function () {
            await window.ABA_API.deleteAdminFacility(found.id);
            toast('Fasilitas sekolah berhasil dihapus.', 'success');
            await loadSiteContent();
          }
        );
      });
    });
  }

  function getDistinctGalleryCategories(items) {
    var seen = {};
    var list = [];
    (items || []).forEach(function (item) {
      var slug = String((item && item.category) || '').trim().toLowerCase();
      if (slug && !seen[slug]) {
        seen[slug] = true;
        list.push(slug);
      }
    });
    return list;
  }

  function populateGalleryCategorySelect(selectedSlug) {
    if (!galleryCategorySelect) return;
    var items = (cmsState.data && cmsState.data.galleryItems) || [];
    var seen = {};
    var allCats = [];

    DEFAULT_GALLERY_CATEGORIES.concat(getDistinctGalleryCategories(items)).forEach(function (slug) {
      if (slug && !seen[slug]) {
        seen[slug] = true;
        allCats.push(slug);
      }
    });
    if (selectedSlug && !seen[selectedSlug]) {
      allCats.push(selectedSlug);
    }

    galleryCategorySelect.innerHTML =
      allCats
        .map(function (slug) {
          var meta = getCategoryMeta(slug);
          return '<option value="' + esc(slug) + '">' + esc(meta.label) + '</option>';
        })
        .join('') +
      '<option value="__custom__">+ Tambah Kategori Baru...</option>';

    galleryCategorySelect.value = selectedSlug || 'keagamaan';
    if (galleryCustomCategoryWrap) galleryCustomCategoryWrap.hidden = true;
    if (galleryCustomCategoryInput) galleryCustomCategoryInput.value = '';
  }

  function renderGalleryFilterButtons(items) {
    if (!galleryFiltersWrap) return;
    var activeCats = getDistinctGalleryCategories(items);
    var filterOrder = ['semua', 'home'].concat(activeCats);
    if (filterOrder.indexOf(cmsState.galleryFilter) === -1) {
      cmsState.galleryFilter = 'semua';
    }

    galleryFiltersWrap.innerHTML = filterOrder
      .map(function (key) {
        var label = key === 'semua' ? 'Semua' : key === 'home' ? 'Di Beranda' : getCategoryMeta(key).label;
        var active = cmsState.galleryFilter === key;
        return (
          '<button type="button" data-cms-gallery-filter="' +
          esc(key) +
          '" aria-pressed="' +
          String(active) +
          '" class="btn ' +
          (active ? 'btn-success' : 'btn-outline-secondary') +
          ' btn-sm">' +
          esc(label) +
          '</button>'
        );
      })
      .join('');

    galleryFiltersWrap.querySelectorAll('[data-cms-gallery-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        cmsState.galleryFilter = btn.getAttribute('data-cms-gallery-filter') || 'semua';
        renderGallerySection();
        refreshIcons(galleryGrid);
      });
    });
  }

  function renderGallerySection() {
    var data = cmsState.data;
    if (!data || !galleryGrid) return;
    var items = Array.isArray(data.galleryItems) ? data.galleryItems : [];
    renderGalleryFilterButtons(items);
    var meta = data.meta || {};
    var homeCount = Number(
      meta.homeActivitiesCount != null
        ? meta.homeActivitiesCount
        : items.filter(function (i) {
            return i.isActive && i.showOnHome;
          }).length
    );
    var maxHome = Number(meta.maxHomeActivities || 5);

    if (homeQuotaBadge) {
      homeQuotaBadge.textContent = homeCount + ' / ' + maxHome + ' foto di Beranda';
      homeQuotaBadge.className =
        'badge ' + (homeCount >= maxHome ? 'text-bg-warning' : 'text-bg-info');
    }

    var filtered = items.filter(function (item) {
      if (cmsState.galleryFilter === 'semua') return true;
      if (cmsState.galleryFilter === 'home') return Boolean(item.isActive && item.showOnHome);
      return item.category === cmsState.galleryFilter;
    });

    if (filtered.length === 0) {
      galleryGrid.innerHTML =
        '<div class="col-12"><div class="alert alert-light border small mb-0">Tidak ada foto galeri pada filter ini.</div></div>';
      return;
    }

    galleryGrid.innerHTML = filtered
      .map(function (item) {
        var src = previewSrc(item.imageUrl);
        var catMeta = getCategoryMeta(item.category);
        var homeBadge = item.isHomeFeatured
          ? '<span class="badge text-bg-primary">Utama Beranda</span>'
          : item.showOnHome
          ? '<span class="badge text-bg-success">Di Beranda</span>'
          : '';
        var inactiveBadge = item.isActive
          ? ''
          : '<span class="badge text-bg-secondary">Nonaktif</span>';

        return (
          '<div class="col-12 col-md-6 col-xl-4">' +
          '  <div class="card h-100 mb-0 overflow-hidden border">' +
          (src
            ? '<img src="' + esc(src) + '" alt="' + esc(item.imageAlt || item.title) + '" class="cms-media-thumb">'
            : '<div class="cms-media-placeholder"><i data-lucide="image" class="lucide-icon-lg" aria-hidden="true"></i><span class="small">Tanpa Foto</span></div>') +
          '    <div class="card-body p-3 d-flex flex-column justify-content-between gap-2">' +
          '      <div>' +
          '        <div class="d-flex flex-wrap align-items-center gap-1 mb-2">' +
          '          <span class="badge ' + esc(catMeta.badge) + '">' + esc(catMeta.label) + '</span>' +
          homeBadge +
          inactiveBadge +
          '          <span class="badge text-bg-light border">Urutan ' + esc(String(item.sortOrder)) + '</span>' +
          '        </div>' +
          '        <h4 class="h6 fw-bold mb-1">' + esc(item.title) + '</h4>' +
          '        <p class="small text-body-secondary mb-0">' + esc(item.shortDescription || item.caption) + '</p>' +
          '      </div>' +
          '      <div class="d-flex flex-wrap gap-2 pt-2 border-top">' +
          '        <button type="button" data-cms-toggle-home="' + esc(String(item.id)) + '" class="btn ' +
          (item.showOnHome ? 'btn-warning text-dark' : 'btn-outline-success') +
          ' btn-sm flex-fill">' +
          (item.showOnHome ? 'Lepas Beranda' : 'Tampil Beranda') +
          '</button>' +
          '        <button type="button" data-cms-edit-gallery="' + esc(String(item.id)) + '" class="btn btn-outline-primary btn-sm">Edit</button>' +
          '        <button type="button" data-cms-delete-gallery="' + esc(String(item.id)) + '" class="btn btn-outline-danger btn-sm">Hapus</button>' +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          '</div>'
        );
      })
      .join('');

    galleryGrid.querySelectorAll('[data-cms-toggle-home]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = Number(btn.getAttribute('data-cms-toggle-home'));
        var found = items.find(function (g) {
          return g.id === id;
        });
        if (!found || !window.ABA_API) return;

        var nextShow = !found.showOnHome;
        btn.disabled = true;
        try {
          await window.ABA_API.updateAdminGalleryItem(found.id, {
            showOnHome: nextShow,
            isHomeFeatured: nextShow ? found.isHomeFeatured : false,
            isActive: nextShow ? true : found.isActive
          });
          toast(
            nextShow
              ? '"' + found.title + '" sekarang ditampilkan di Beranda.'
              : '"' + found.title + '" dilepas dari Beranda.',
            'success'
          );
          await loadSiteContent();
        } catch (err) {
          if (err && err.status === 401) return;
          toast((err && err.message) || 'Gagal mengubah tampilan Beranda.', 'warning');
          btn.disabled = false;
        }
      });
    });

    galleryGrid.querySelectorAll('[data-cms-edit-gallery]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-cms-edit-gallery'));
        var found = items.find(function (g) {
          return g.id === id;
        });
        if (found) openCmsModal('gallery', found);
      });
    });

    galleryGrid.querySelectorAll('[data-cms-delete-gallery]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-cms-delete-gallery'));
        var found = items.find(function (g) {
          return g.id === id;
        });
        if (!found) return;
        confirmDelete(
          'Hapus Foto Galeri',
          'Apakah Anda yakin ingin menghapus foto "' + found.title + '" dari galeri?',
          async function () {
            await window.ABA_API.deleteAdminGalleryItem(found.id);
            toast('Foto galeri berhasil dihapus.', 'success');
            await loadSiteContent();
          }
        );
      });
    });
  }

  function renderHallwayPreview(url, title) {
    var src = previewSrc(url);
    if (hallwayPreview) {
      if (src) {
        hallwayPreview.innerHTML =
          '<img src="' + esc(src) + '" alt="' + esc(title || 'Foto Lorong Sekolah') + '">';
      } else {
        hallwayPreview.innerHTML =
          '<i data-lucide="camera" class="lucide-icon-lg text-secondary mb-2" aria-hidden="true"></i>' +
          '<span class="small text-body-secondary px-2">Belum ada foto lorong sekolah</span>';
        refreshIcons(hallwayPreview);
      }
    }
    if (hallwayRemovePhotoBtn) {
      hallwayRemovePhotoBtn.hidden = !String(url || '').trim();
    }
  }

  function renderHallwaySection() {
    var data = cmsState.data;
    if (!data) return;
    var h = data.hallwayInfo || {};
    if (hallwayPhotoUrlInput) hallwayPhotoUrlInput.value = h.photoUrl || '';
    if (hallwayTitleInput) hallwayTitleInput.value = h.title || '';
    if (hallwaySubtitleInput) hallwaySubtitleInput.value = h.subtitle || '';
    if (hallwayRoomsInput) {
      var rooms = Array.isArray(h.rooms) ? h.rooms : [];
      hallwayRoomsInput.value = rooms
        .map(function (r) {
          return [r.name || '', r.tag || '', r.description || ''].join(' | ');
        })
        .join('\n');
    }
    setAlert(hallwayAlert, '');
    renderHallwayPreview(h.photoUrl || '', h.title || '');
  }

  function renderAchievementsSection() {
    var data = cmsState.data;
    if (!data || !achievementsGrid) return;
    var items = Array.isArray(data.achievements) ? data.achievements : [];

    if (items.length === 0) {
      achievementsGrid.innerHTML =
        '<div class="col-12"><div class="alert alert-light border small mb-0">Belum ada data prestasi resmi sekolah. Klik <strong>Tambah Prestasi</strong> untuk menampilkan pencapaian sekolah di halaman Prestasi.</div></div>';
      return;
    }

    achievementsGrid.innerHTML = items
      .map(function (item) {
        var src = previewSrc(item.imageUrl);
        var statusBadge = item.isActive
          ? '<span class="badge text-bg-success">Aktif</span>'
          : '<span class="badge text-bg-secondary">Nonaktif</span>';

        return (
          '<div class="col-12 col-md-6 col-xl-4">' +
          '  <div class="card h-100 mb-0 overflow-hidden border">' +
          (src
            ? '<img src="' + esc(src) + '" alt="' + esc(item.imageAlt || item.title) + '" class="cms-media-thumb">'
            : '<div class="cms-media-placeholder"><i data-lucide="trophy" class="lucide-icon-lg" aria-hidden="true"></i><span class="small fw-semibold">Tanpa Foto</span></div>') +
          '    <div class="card-body p-3 d-flex flex-column justify-content-between gap-2">' +
          '      <div>' +
          '        <div class="d-flex flex-wrap align-items-center gap-1 mb-2">' +
          statusBadge +
          '          <span class="badge text-bg-warning">' + esc(item.achievementYear) + '</span>' +
          '          <span class="badge text-bg-light border">' + esc(item.category || 'Prestasi Sekolah') + '</span>' +
          '        </div>' +
          '        <h4 class="h6 fw-bold mb-1">' + esc(item.title) + '</h4>' +
          '        <p class="small text-body-secondary mb-0">' + esc(item.description) + '</p>' +
          '      </div>' +
          '      <div class="d-flex flex-wrap gap-2 pt-2 border-top">' +
          '        <button type="button" data-cms-edit-achievement="' + esc(String(item.id)) + '" class="btn btn-outline-primary btn-sm flex-fill">Edit</button>' +
          '        <button type="button" data-cms-delete-achievement="' + esc(String(item.id)) + '" class="btn btn-outline-danger btn-sm">Hapus</button>' +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          '</div>'
        );
      })
      .join('');

    achievementsGrid.querySelectorAll('[data-cms-edit-achievement]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-cms-edit-achievement'));
        var found = items.find(function (a) {
          return a.id === id;
        });
        if (found) openCmsModal('achievement', found);
      });
    });

    achievementsGrid.querySelectorAll('[data-cms-delete-achievement]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-cms-delete-achievement'));
        var found = items.find(function (a) {
          return a.id === id;
        });
        if (!found) return;
        confirmDelete(
          'Hapus Prestasi Sekolah',
          'Apakah Anda yakin ingin menghapus data prestasi "' + found.title + '"?',
          async function () {
            await window.ABA_API.deleteAdminAchievement(found.id);
            toast('Data prestasi sekolah berhasil dihapus.', 'success');
            await loadSiteContent();
          }
        );
      });
    });
  }

  function renderAllCmsSections() {
    renderHeroSection();
    renderPrincipalSection();
    renderFacilitiesSection();
    renderGallerySection();
    renderHallwaySection();
    renderAchievementsSection();
    refreshIcons(contentWrap);
  }

  async function loadSiteContent() {
    if (!window.ABA_API) return;
    var seq = ++cmsState.requestSeq;
    setPanelView('loading');

    try {
      var res = await window.ABA_API.getAdminSiteContent();
      if (seq !== cmsState.requestSeq) return;
      cmsState.data = (res && res.data) || {};
      renderAllCmsSections();
      setPanelView('content');
      refreshIcons(contentWrap);
    } catch (err) {
      if (seq !== cmsState.requestSeq) return;
      if (err && err.status === 401) return;
      setPanelView('error', err && err.message);
      refreshIcons(errorEl);
    }
  }

  function confirmDelete(title, message, asyncAction) {
    var bridge = getAdminBridge();
    if (!bridge || typeof bridge.openConfirmDialog !== 'function') return;
    bridge.openConfirmDialog({
      title: title,
      message: message,
      confirmLabel: 'Ya, Hapus',
      onConfirm: async function () {
        try {
          await asyncAction();
          bridge.closeModal(bridge.confirmModal);
        } catch (err) {
          if (err && err.status === 401) return;
          bridge.closeModal(bridge.confirmModal);
          toast((err && err.message) || 'Gagal menghapus data.', 'warning');
        }
      }
    });
  }

  // =========================================================================
  // HERO TEXT & PRINCIPAL GREETING FORMS
  // =========================================================================
  if (heroTextForm) {
    heroTextForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (cmsState.isSavingHeroText || !window.ABA_API) return;
      setAlert(heroFormAlert, '');

      var payload = {
        heading: heroHeadingInput ? heroHeadingInput.value.trim() : '',
        subtitle: heroSubtitleInput ? heroSubtitleInput.value.trim() : '',
        primaryCtaLabel: heroCtaPrimaryInput ? heroCtaPrimaryInput.value.trim() : '',
        secondaryCtaLabel: heroCtaSecondaryInput ? heroCtaSecondaryInput.value.trim() : '',
        infoLine: heroInfoLineInput ? heroInfoLineInput.value.trim() : ''
      };

      if (payload.heading.length < 5 || payload.subtitle.length < 10) {
        setAlert(heroFormAlert, 'Judul minimal 5 karakter dan deskripsi minimal 10 karakter.');
        return;
      }

      var origHtml = heroTextSubmitBtn ? heroTextSubmitBtn.innerHTML : '';
      cmsState.isSavingHeroText = true;
      if (heroTextSubmitBtn) {
        heroTextSubmitBtn.disabled = true;
        heroTextSubmitBtn.textContent = 'Menyimpan...';
      }

      try {
        var res = await window.ABA_API.updateAdminHeroContent(payload);
        if (cmsState.data && res && res.data) {
          cmsState.data.hero = res.data;
        }
        toast('Teks banner utama berhasil diperbarui.', 'success');
      } catch (err) {
        if (err && err.status === 401) return;
        setAlert(heroFormAlert, (err && err.message) || 'Gagal menyimpan teks banner.');
      } finally {
        cmsState.isSavingHeroText = false;
        if (heroTextSubmitBtn) {
          heroTextSubmitBtn.disabled = false;
          heroTextSubmitBtn.innerHTML = origHtml;
          refreshIcons(heroTextSubmitBtn);
        }
      }
    });
  }

  if (principalUploadBtn && principalFileInput) {
    principalUploadBtn.addEventListener('click', function () {
      if (cmsState.isUploadingPrincipal) return;
      principalFileInput.click();
    });

    principalFileInput.addEventListener('change', async function () {
      var file = principalFileInput.files && principalFileInput.files[0];
      principalFileInput.value = '';
      if (!file || !window.ABA_API) return;

      var errMsg = validateClientImageFile(file);
      if (errMsg) {
        setAlert(principalAlert, errMsg);
        return;
      }

      setAlert(principalAlert, '');
      var origHtml = principalUploadBtn.innerHTML;
      cmsState.isUploadingPrincipal = true;
      principalUploadBtn.disabled = true;
      principalUploadBtn.textContent = 'Mengunggah...';
      if (principalUploadStatus) principalUploadStatus.textContent = 'Mengunggah foto kepala sekolah...';

      try {
        var res = await window.ABA_API.uploadAdminMedia(file);
        var media = res && res.data;
        if (!media || !media.url) {
          throw { message: 'Respons unggah foto tidak valid.' };
        }
        if (media.id) {
          cmsState.principalPendingMediaIds.push(media.id);
        }
        if (principalPhotoUrlInput) principalPhotoUrlInput.value = media.url;
        renderPrincipalPreview(media.url, principalNameInput ? principalNameInput.value : '');
        if (principalUploadStatus) {
          principalUploadStatus.textContent =
            'Foto terunggah (' + formatBytes(media.sizeBytes) + '). Klik Simpan Sambutan untuk menerapkan.';
        }
        toast('Foto kepala sekolah terunggah. Klik Simpan Sambutan.', 'success');
      } catch (err) {
        if (err && err.status === 401) return;
        var msg = (err && err.message) || 'Gagal mengunggah foto kepala sekolah.';
        setAlert(principalAlert, msg);
        if (principalUploadStatus) principalUploadStatus.textContent = msg;
      } finally {
        cmsState.isUploadingPrincipal = false;
        principalUploadBtn.disabled = false;
        principalUploadBtn.innerHTML = origHtml;
        refreshIcons(principalUploadBtn);
      }
    });
  }

  if (principalRemovePhotoBtn) {
    principalRemovePhotoBtn.addEventListener('click', function () {
      if (principalPhotoUrlInput) principalPhotoUrlInput.value = '';
      renderPrincipalPreview('', principalNameInput ? principalNameInput.value : '');
      if (principalUploadStatus) {
        principalUploadStatus.textContent =
          'Foto dikosongkan. Klik Simpan Sambutan untuk kembali ke placeholder.';
      }
    });
  }

  if (principalForm) {
    principalForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (cmsState.isSavingPrincipal || !window.ABA_API) return;
      setAlert(principalAlert, '');

      var paragraphs = parseParagraphLines(
        principalParagraphsInput ? principalParagraphsInput.value : ''
      );
      var nameVal = principalNameInput ? principalNameInput.value.trim() : '';
      var roleVal = principalRoleInput ? principalRoleInput.value.trim() : '';
      var headingVal = principalHeadingInput ? principalHeadingInput.value.trim() : '';
      var salutationVal = principalSalutationInput ? principalSalutationInput.value.trim() : '';
      var photoUrlVal = principalPhotoUrlInput ? principalPhotoUrlInput.value.trim() : '';

      if (nameVal.length < 3 || roleVal.length < 3 || headingVal.length < 5 || paragraphs.length === 0) {
        setAlert(principalAlert, 'Nama, jabatan, judul sambutan, dan minimal 1 paragraf wajib diisi.');
        return;
      }

      var origHtml = principalSubmitBtn ? principalSubmitBtn.innerHTML : '';
      cmsState.isSavingPrincipal = true;
      if (principalSubmitBtn) {
        principalSubmitBtn.disabled = true;
        principalSubmitBtn.textContent = 'Menyimpan...';
      }

      try {
        var res = await window.ABA_API.updateAdminPrincipalGreeting({
          photoUrl: photoUrlVal || null,
          photoAlt: 'Foto ' + nameVal,
          name: nameVal,
          role: roleVal,
          heading: headingVal,
          salutation: salutationVal,
          paragraphs: paragraphs
        });
        var pending = cmsState.principalPendingMediaIds.slice();
        cmsState.principalPendingMediaIds = [];
        cleanupMedia(pending, photoUrlVal || null);

        if (cmsState.data && res && res.data) {
          cmsState.data.principalGreeting = res.data;
        }
        renderPrincipalSection();
        if (principalUploadStatus) {
          principalUploadStatus.textContent = 'Perubahan foto & sambutan sudah aktif di Beranda dan Profil.';
        }
        toast('Sambutan & foto kepala sekolah berhasil disimpan.', 'success');
      } catch (err) {
        if (err && err.status === 401) return;
        setAlert(principalAlert, (err && err.message) || 'Gagal menyimpan sambutan kepala sekolah.');
      } finally {
        cmsState.isSavingPrincipal = false;
        if (principalSubmitBtn) {
          principalSubmitBtn.disabled = false;
          principalSubmitBtn.innerHTML = origHtml;
          refreshIcons(principalSubmitBtn);
        }
      }
    });
  }

  // Hallway & Rooms Upload / Submit
  if (hallwayUploadBtn && hallwayFileInput) {
    hallwayUploadBtn.addEventListener('click', function () {
      if (cmsState.isUploadingHallway) return;
      hallwayFileInput.click();
    });

    hallwayFileInput.addEventListener('change', async function () {
      var file = hallwayFileInput.files && hallwayFileInput.files[0];
      hallwayFileInput.value = '';
      if (!file || !window.ABA_API) return;

      var errMsg = validateClientImageFile(file);
      if (errMsg) {
        setAlert(hallwayAlert, errMsg);
        return;
      }

      setAlert(hallwayAlert, '');
      var origHtml = hallwayUploadBtn.innerHTML;
      cmsState.isUploadingHallway = true;
      hallwayUploadBtn.disabled = true;
      hallwayUploadBtn.textContent = 'Mengunggah...';
      if (hallwayUploadStatus) hallwayUploadStatus.textContent = 'Mengunggah foto lorong sekolah...';

      try {
        var res = await window.ABA_API.uploadAdminMedia(file);
        var media = res && res.data;
        if (!media || !media.url) throw { message: 'Respons unggah foto tidak valid.' };
        if (media.id) cmsState.hallwayPendingMediaIds.push(media.id);
        if (hallwayPhotoUrlInput) hallwayPhotoUrlInput.value = media.url;
        renderHallwayPreview(media.url, hallwayTitleInput ? hallwayTitleInput.value : '');
        if (hallwayUploadStatus) {
          hallwayUploadStatus.textContent =
            'Foto terunggah (' + formatBytes(media.sizeBytes) + '). Klik Simpan Info Lorong & Ruangan.';
        }
        toast('Foto lorong sekolah terunggah. Klik Simpan untuk menerapkan.', 'success');
      } catch (err) {
        if (err && err.status === 401) return;
        var msg = (err && err.message) || 'Gagal mengunggah foto lorong.';
        setAlert(hallwayAlert, msg);
        if (hallwayUploadStatus) hallwayUploadStatus.textContent = msg;
      } finally {
        cmsState.isUploadingHallway = false;
        hallwayUploadBtn.disabled = false;
        hallwayUploadBtn.innerHTML = origHtml;
        refreshIcons(hallwayUploadBtn);
      }
    });
  }

  if (hallwayRemovePhotoBtn) {
    hallwayRemovePhotoBtn.addEventListener('click', function () {
      if (hallwayPhotoUrlInput) hallwayPhotoUrlInput.value = '';
      renderHallwayPreview('', hallwayTitleInput ? hallwayTitleInput.value : '');
      if (hallwayUploadStatus) {
        hallwayUploadStatus.textContent = 'Foto lorong dikosongkan. Klik Simpan untuk kembali ke placeholder.';
      }
    });
  }

  if (hallwayForm) {
    hallwayForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (cmsState.isSavingHallway || !window.ABA_API) return;
      setAlert(hallwayAlert, '');

      var titleVal = hallwayTitleInput ? hallwayTitleInput.value.trim() : '';
      var subtitleVal = hallwaySubtitleInput ? hallwaySubtitleInput.value.trim() : '';
      var photoUrlVal = hallwayPhotoUrlInput ? hallwayPhotoUrlInput.value.trim() : '';
      var rawLines = parseParagraphLines(hallwayRoomsInput ? hallwayRoomsInput.value : '');
      var rooms = rawLines
        .map(function (line) {
          var parts = line.split('|').map(function (p) {
            return p.trim();
          });
          if (parts.length >= 3) {
            return { name: parts[0], tag: parts[1], description: parts.slice(2).join(' | ') };
          }
          if (parts.length === 2) {
            return { name: parts[0], tag: 'Ruang Sekolah', description: parts[1] };
          }
          return { name: parts[0], tag: 'Ruang Sekolah', description: 'Ruang belajar dan kegiatan ramah anak.' };
        })
        .filter(function (r) {
          return r.name.length >= 2 && r.description.length >= 5;
        });

      if (titleVal.length < 3 || subtitleVal.length < 10 || rooms.length === 0) {
        setAlert(hallwayAlert, 'Judul, deskripsi lingkungan sekolah, dan minimal 1 baris ruangan wajib diisi.');
        return;
      }

      var origHtml = hallwaySubmitBtn ? hallwaySubmitBtn.innerHTML : '';
      cmsState.isSavingHallway = true;
      if (hallwaySubmitBtn) {
        hallwaySubmitBtn.disabled = true;
        hallwaySubmitBtn.textContent = 'Menyimpan...';
      }

      try {
        var res = await window.ABA_API.updateAdminHallwayInfo({
          title: titleVal,
          subtitle: subtitleVal,
          photoUrl: photoUrlVal || null,
          photoAlt: 'Foto ' + titleVal,
          rooms: rooms
        });
        var pending = cmsState.hallwayPendingMediaIds.slice();
        cmsState.hallwayPendingMediaIds = [];
        cleanupMedia(pending, photoUrlVal || null);
        if (cmsState.data && res && res.data) {
          cmsState.data.hallwayInfo = res.data;
        }
        renderHallwaySection();
        toast('Informasi lorong & ruangan kelas berhasil disimpan.', 'success');
      } catch (err) {
        if (err && err.status === 401) return;
        setAlert(hallwayAlert, (err && err.message) || 'Gagal menyimpan info lorong & ruangan.');
      } finally {
        cmsState.isSavingHallway = false;
        if (hallwaySubmitBtn) {
          hallwaySubmitBtn.disabled = false;
          hallwaySubmitBtn.innerHTML = origHtml;
          refreshIcons(hallwaySubmitBtn);
        }
      }
    });
  }

  // =========================================================================
  // REUSABLE CMS MODAL (HERO SLIDE / FACILITY / GALLERY)
  // =========================================================================
  function syncModalPreview(url) {
    var src = previewSrc(url);
    if (modalPreviewWrap && modalPreviewImg) {
      if (src) {
        modalPreviewImg.src = src;
        modalPreviewWrap.hidden = false;
      } else {
        modalPreviewImg.removeAttribute('src');
        modalPreviewWrap.hidden = true;
      }
    }
    if (modalRemovePhotoBtn) {
      var allowRemove = cmsState.modal.mode === 'facility' || cmsState.modal.mode === 'achievement';
      modalRemovePhotoBtn.hidden = !allowRemove || !String(url || '').trim();
    }
  }

  function openCmsModal(mode, item) {
    var bridge = getAdminBridge();
    if (!cmsModal || !bridge) return;

    var isEdit = Boolean(item && item.id);
    cmsState.modal.mode = mode;
    cmsState.modal.editingId = isEdit ? item.id : null;
    cmsState.modal.pendingMediaIds = [];
    setAlert(cmsFormAlert, '');

    if (fieldsHero) fieldsHero.hidden = mode !== 'hero';
    if (fieldsFacility) fieldsFacility.hidden = mode !== 'facility';
    if (fieldsGallery) fieldsGallery.hidden = mode !== 'gallery';
    if (fieldsAchievement) fieldsAchievement.hidden = mode !== 'achievement';
    if (modalPhotoRequired) modalPhotoRequired.hidden = mode === 'facility' || mode === 'achievement';

    if (cmsModalEyebrow) {
      cmsModalEyebrow.textContent =
        mode === 'hero'
          ? 'Banner Utama Beranda'
          : mode === 'facility'
          ? 'Fasilitas Sekolah'
          : mode === 'achievement'
          ? 'Prestasi & Penghargaan Sekolah'
          : 'Galeri & Dokumentasi Kegiatan';
    }

    if (cmsModalTitle) {
      var entityLabel =
        mode === 'hero'
          ? 'Slide Banner'
          : mode === 'facility'
          ? 'Fasilitas Sekolah'
          : mode === 'achievement'
          ? 'Prestasi Sekolah'
          : 'Foto Galeri';
      cmsModalTitle.textContent = (isEdit ? 'Edit ' : 'Tambah ') + entityLabel;
    }

    var imgUrl = isEdit ? item.imageUrl || '' : '';
    if (modalImageUrlInput) modalImageUrlInput.value = imgUrl;
    if (modalFileInput) modalFileInput.value = '';
    if (modalUploadStatus) {
      modalUploadStatus.textContent =
        mode === 'facility' || mode === 'achievement'
          ? 'Opsional. Pilih file JPG, PNG, atau WebP (maks. 2 MB).'
          : 'Wajib. Pilih file JPG, PNG, atau WebP (maks. 2 MB).';
    }

    var nextDefaultOrder = 1;
    if (cmsState.data) {
      var listRef =
        mode === 'hero'
          ? cmsState.data.heroSlides
          : mode === 'facility'
          ? cmsState.data.facilities
          : mode === 'achievement'
          ? cmsState.data.achievements
          : cmsState.data.galleryItems;
      if (Array.isArray(listRef) && listRef.length > 0) {
        nextDefaultOrder = listRef.length + 1;
      }
    }

    if (modalSortOrderInput) {
      modalSortOrderInput.value = String(isEdit ? item.sortOrder : nextDefaultOrder);
    }
    if (modalActiveInput) {
      modalActiveInput.checked = isEdit ? Boolean(item.isActive) : true;
    }

    if (mode === 'hero') {
      if (heroSlideAltInput) heroSlideAltInput.value = isEdit ? item.altText || '' : '';
    } else if (mode === 'facility') {
      if (facilityTitleInput) facilityTitleInput.value = isEdit ? item.title || '' : '';
      if (facilityIconSelect) facilityIconSelect.value = isEdit ? item.placeholderIcon || 'trees' : 'trees';
      if (facilityDescInput) facilityDescInput.value = isEdit ? item.description || '' : '';
      if (facilityAltInput) facilityAltInput.value = isEdit ? item.imageAlt || '' : '';
    } else if (mode === 'achievement') {
      if (achievementTitleInput) achievementTitleInput.value = isEdit ? item.title || '' : '';
      if (achievementYearInput) achievementYearInput.value = isEdit ? item.achievementYear || String(new Date().getFullYear()) : String(new Date().getFullYear());
      if (achievementCategoryInput) achievementCategoryInput.value = isEdit ? item.category || 'Prestasi Sekolah' : 'Prestasi Sekolah';
      if (achievementDescInput) achievementDescInput.value = isEdit ? item.description || '' : '';
      if (achievementAltInput) achievementAltInput.value = isEdit ? item.imageAlt || '' : '';
    } else if (mode === 'gallery') {
      if (galleryTitleInput) galleryTitleInput.value = isEdit ? item.title || '' : '';
      populateGalleryCategorySelect(isEdit ? item.category || 'keagamaan' : 'keagamaan');
      if (galleryShortInput) galleryShortInput.value = isEdit ? item.shortDescription || '' : '';
      if (galleryCaptionInput) galleryCaptionInput.value = isEdit ? item.caption || '' : '';
      if (galleryAltInput) galleryAltInput.value = isEdit ? item.imageAlt || '' : '';
      if (galleryBadgeInput) galleryBadgeInput.value = isEdit ? item.homeBadge || '' : '';
      if (galleryShowHomeInput) galleryShowHomeInput.checked = isEdit ? Boolean(item.showOnHome) : false;
      if (galleryHomeFeaturedInput) {
        galleryHomeFeaturedInput.checked = isEdit ? Boolean(item.isHomeFeatured) : false;
      }
    }

    syncModalPreview(imgUrl);

    var firstFocus =
      mode === 'hero'
        ? modalUploadBtn
        : mode === 'facility'
        ? facilityTitleInput
        : mode === 'achievement'
        ? achievementTitleInput
        : galleryTitleInput;
    bridge.openModal(cmsModal, firstFocus);
    refreshIcons(cmsModal);
  }

  if (galleryCategorySelect && galleryCustomCategoryWrap) {
    galleryCategorySelect.addEventListener('change', function () {
      var isCustom = galleryCategorySelect.value === '__custom__';
      galleryCustomCategoryWrap.hidden = !isCustom;
      if (isCustom && galleryCustomCategoryInput) {
        galleryCustomCategoryInput.focus();
      }
    });
  }

  if (galleryHomeFeaturedInput && galleryShowHomeInput) {
    galleryHomeFeaturedInput.addEventListener('change', function () {
      if (galleryHomeFeaturedInput.checked) {
        galleryShowHomeInput.checked = true;
      }
    });
    galleryShowHomeInput.addEventListener('change', function () {
      if (!galleryShowHomeInput.checked) {
        galleryHomeFeaturedInput.checked = false;
      }
    });
  }

  if (modalImageUrlInput) {
    modalImageUrlInput.addEventListener('input', function () {
      syncModalPreview(modalImageUrlInput.value);
    });
  }

  if (modalUploadBtn && modalFileInput) {
    modalUploadBtn.addEventListener('click', function () {
      if (cmsState.modal.isUploading) return;
      modalFileInput.click();
    });

    modalFileInput.addEventListener('change', async function () {
      var file = modalFileInput.files && modalFileInput.files[0];
      modalFileInput.value = '';
      if (!file || !window.ABA_API) return;

      var errMsg = validateClientImageFile(file);
      if (errMsg) {
        setAlert(cmsFormAlert, errMsg);
        return;
      }

      setAlert(cmsFormAlert, '');
      var origHtml = modalUploadBtn.innerHTML;
      cmsState.modal.isUploading = true;
      modalUploadBtn.disabled = true;
      modalUploadBtn.textContent = 'Mengunggah...';
      if (modalUploadStatus) modalUploadStatus.textContent = 'Mengunggah foto ke database...';

      try {
        var res = await window.ABA_API.uploadAdminMedia(file);
        var media = res && res.data;
        if (!media || !media.url) {
          throw { message: 'Respons unggah foto tidak valid.' };
        }
        if (media.id) {
          cmsState.modal.pendingMediaIds.push(media.id);
        }
        if (modalImageUrlInput) modalImageUrlInput.value = media.url;
        syncModalPreview(media.url);
        if (modalUploadStatus) {
          modalUploadStatus.textContent =
            'Foto terunggah (' + formatBytes(media.sizeBytes) + '). Klik Simpan untuk menerapkan.';
        }
        toast('Foto berhasil diunggah.', 'success');
      } catch (err) {
        if (err && err.status === 401) return;
        var msg = (err && err.message) || 'Gagal mengunggah foto.';
        setAlert(cmsFormAlert, msg);
        if (modalUploadStatus) modalUploadStatus.textContent = msg;
      } finally {
        cmsState.modal.isUploading = false;
        modalUploadBtn.disabled = false;
        modalUploadBtn.innerHTML = origHtml;
        refreshIcons(modalUploadBtn);
      }
    });
  }

  if (modalRemovePhotoBtn) {
    modalRemovePhotoBtn.addEventListener('click', function () {
      if (modalImageUrlInput) modalImageUrlInput.value = '';
      syncModalPreview('');
      if (modalUploadStatus) modalUploadStatus.textContent = 'Foto dihapus (akan menampilkan ikon placeholder).';
    });
  }

  if (cmsForm) {
    cmsForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var bridge = getAdminBridge();
      if (cmsState.modal.isSaving || !window.ABA_API || !bridge) return;
      setAlert(cmsFormAlert, '');

      var mode = cmsState.modal.mode;
      var editingId = cmsState.modal.editingId;
      var imageUrlVal = modalImageUrlInput ? modalImageUrlInput.value.trim() : '';
      var sortOrderVal = modalSortOrderInput ? Number(modalSortOrderInput.value || 0) : 0;
      var isActiveVal = Boolean(modalActiveInput && modalActiveInput.checked);

      if (mode !== 'facility' && mode !== 'achievement' && !imageUrlVal) {
        setAlert(cmsFormAlert, 'Silakan unggah foto terlebih dahulu.');
        return;
      }
      if (imageUrlVal && !bridge.safeImageUrl(imageUrlVal)) {
        setAlert(
          cmsFormAlert,
          'URL foto hanya boleh hasil unggahan (/api/media/...), assets/images/..., atau https://...'
        );
        return;
      }

      var payload;
      if (mode === 'hero') {
        var altVal = heroSlideAltInput ? heroSlideAltInput.value.trim() : '';
        if (altVal.length < 3) {
          setAlert(cmsFormAlert, 'Keterangan foto (alt text) minimal 3 karakter.');
          if (heroSlideAltInput) heroSlideAltInput.focus();
          return;
        }
        payload = {
          imageUrl: imageUrlVal,
          altText: altVal,
          sortOrder: sortOrderVal,
          isActive: isActiveVal
        };
      } else if (mode === 'facility') {
        var fTitle = facilityTitleInput ? facilityTitleInput.value.trim() : '';
        var fDesc = facilityDescInput ? facilityDescInput.value.trim() : '';
        if (fTitle.length < 3 || fDesc.length < 10) {
          setAlert(cmsFormAlert, 'Nama fasilitas minimal 3 karakter dan deskripsi minimal 10 karakter.');
          return;
        }
        payload = {
          title: fTitle,
          description: fDesc,
          imageUrl: imageUrlVal || null,
          imageAlt: (facilityAltInput && facilityAltInput.value.trim()) || fTitle,
          placeholderIcon: facilityIconSelect ? facilityIconSelect.value : 'trees',
          sortOrder: sortOrderVal,
          isActive: isActiveVal
        };
      } else if (mode === 'gallery') {
        var gTitle = galleryTitleInput ? galleryTitleInput.value.trim() : '';
        var gCaption = galleryCaptionInput ? galleryCaptionInput.value.trim() : '';
        var gCatValue = galleryCategorySelect ? galleryCategorySelect.value : 'keagamaan';
        if (gCatValue === '__custom__') {
          var rawCustomCat = galleryCustomCategoryInput ? galleryCustomCategoryInput.value.trim() : '';
          gCatValue = slugifyCategory(rawCustomCat);
          if (gCatValue.length < 2 || gCatValue === 'semua' || gCatValue === 'home') {
            setAlert(cmsFormAlert, 'Masukkan nama kategori baru minimal 2 huruf/angka.');
            if (galleryCustomCategoryInput) galleryCustomCategoryInput.focus();
            return;
          }
        }
        if (gTitle.length < 3 || gCaption.length < 5) {
          setAlert(cmsFormAlert, 'Judul foto minimal 3 karakter dan keterangan minimal 5 karakter.');
          return;
        }
        payload = {
          title: gTitle,
          shortDescription: (galleryShortInput && galleryShortInput.value.trim()) || gCaption.slice(0, 140),
          caption: gCaption,
          category: gCatValue,
          imageUrl: imageUrlVal,
          imageAlt: (galleryAltInput && galleryAltInput.value.trim()) || gTitle,
          showOnHome: Boolean(galleryShowHomeInput && galleryShowHomeInput.checked),
          isHomeFeatured: Boolean(galleryHomeFeaturedInput && galleryHomeFeaturedInput.checked),
          homeBadge: galleryBadgeInput ? galleryBadgeInput.value.trim() : '',
          sortOrder: sortOrderVal,
          isActive: isActiveVal
        };
      } else if (mode === 'achievement') {
        var aTitle = achievementTitleInput ? achievementTitleInput.value.trim() : '';
        var aYear = achievementYearInput ? achievementYearInput.value.trim() : '';
        var aDesc = achievementDescInput ? achievementDescInput.value.trim() : '';
        if (aTitle.length < 3 || !/^\d{4}(?:\/\d{4})?$/.test(aYear) || aDesc.length < 5) {
          setAlert(cmsFormAlert, 'Nama prestasi (min. 3 karakter), tahun 4 digit (contoh: 2026), dan keterangan (min. 5 karakter) wajib diisi.');
          return;
        }
        payload = {
          title: aTitle,
          description: aDesc,
          achievementYear: aYear,
          category: (achievementCategoryInput && achievementCategoryInput.value.trim()) || 'Prestasi Sekolah',
          imageUrl: imageUrlVal || null,
          imageAlt: (achievementAltInput && achievementAltInput.value.trim()) || aTitle,
          sortOrder: sortOrderVal,
          isActive: isActiveVal
        };
      } else {
        return;
      }

      var origHtml = cmsFormSubmit ? cmsFormSubmit.innerHTML : '';
      cmsState.modal.isSaving = true;
      if (cmsFormSubmit) {
        cmsFormSubmit.disabled = true;
        cmsFormSubmit.textContent = 'Menyimpan...';
      }

      try {
        if (mode === 'hero') {
          if (editingId) {
            await window.ABA_API.updateAdminHeroSlide(editingId, payload);
            toast('Slide banner berhasil diperbarui.', 'success');
          } else {
            await window.ABA_API.createAdminHeroSlide(payload);
            toast('Slide banner baru berhasil ditambahkan.', 'success');
          }
        } else if (mode === 'facility') {
          if (editingId) {
            await window.ABA_API.updateAdminFacility(editingId, payload);
            toast('Fasilitas sekolah berhasil diperbarui.', 'success');
          } else {
            await window.ABA_API.createAdminFacility(payload);
            toast('Fasilitas sekolah berhasil ditambahkan.', 'success');
          }
        } else if (mode === 'gallery') {
          if (editingId) {
            await window.ABA_API.updateAdminGalleryItem(editingId, payload);
            toast('Foto galeri berhasil diperbarui.', 'success');
          } else {
            await window.ABA_API.createAdminGalleryItem(payload);
            toast('Foto galeri baru berhasil ditambahkan.', 'success');
          }
        } else if (mode === 'achievement') {
          if (editingId) {
            await window.ABA_API.updateAdminAchievement(editingId, payload);
            toast('Data prestasi sekolah berhasil diperbarui.', 'success');
          } else {
            await window.ABA_API.createAdminAchievement(payload);
            toast('Prestasi sekolah baru berhasil ditambahkan.', 'success');
          }
        }

        var pending = cmsState.modal.pendingMediaIds.slice();
        cmsState.modal.pendingMediaIds = [];
        cleanupMedia(pending, payload.imageUrl || null);

        bridge.closeModal(cmsModal);
        await loadSiteContent();
      } catch (err) {
        if (err && err.status === 401) return;
        setAlert(cmsFormAlert, (err && err.message) || 'Gagal menyimpan perubahan.');
      } finally {
        cmsState.modal.isSaving = false;
        if (cmsFormSubmit) {
          cmsFormSubmit.disabled = false;
          cmsFormSubmit.innerHTML = origHtml;
          refreshIcons(cmsFormSubmit);
        }
      }
    });
  }

  // Modal Close & Toolbar Listeners
  if (cmsModalClose) {
    cmsModalClose.addEventListener('click', function () {
      var bridge = getAdminBridge();
      if (bridge) bridge.closeModal(cmsModal);
    });
  }
  if (cmsModalCancel) {
    cmsModalCancel.addEventListener('click', function () {
      var bridge = getAdminBridge();
      if (bridge) bridge.closeModal(cmsModal);
    });
  }
  if (cmsModal) {
    cmsModal.addEventListener('click', function (e) {
      if (e.target === cmsModal) {
        var bridge = getAdminBridge();
        if (bridge) bridge.closeModal(cmsModal);
      }
    });
  }

  if (refreshBtn) refreshBtn.addEventListener('click', loadSiteContent);
  if (retryBtn) retryBtn.addEventListener('click', loadSiteContent);
  if (addHeroSlideBtn) addHeroSlideBtn.addEventListener('click', function () { openCmsModal('hero', null); });
  if (addFacilityBtn) addFacilityBtn.addEventListener('click', function () { openCmsModal('facility', null); });
  if (addGalleryBtn) addGalleryBtn.addEventListener('click', function () { openCmsModal('gallery', null); });
  if (addAchievementBtn) addAchievementBtn.addEventListener('click', function () { openCmsModal('achievement', null); });

  // Register lifecycle hooks with admin.js
  var bridge = getAdminBridge();
  if (bridge) {
    bridge.registerTabLoader('appearance', loadSiteContent);
    bridge.registerModalCloseHook(function (closedEl) {
      if (closedEl === cmsModal && cmsState.modal.pendingMediaIds.length > 0) {
        cleanupMedia(cmsState.modal.pendingMediaIds, null);
        cmsState.modal.pendingMediaIds = [];
      }
    });
    bridge.registerLogoutCleanup(function () {
      cmsState.requestSeq += 1;
      cmsState.data = null;
      cmsState.principalPendingMediaIds = [];
      cmsState.hallwayPendingMediaIds = [];
      cmsState.modal.pendingMediaIds = [];
      [heroSlidesGrid, facilitiesGrid, galleryGrid, achievementsGrid].forEach(function (el) {
        if (el) el.innerHTML = '';
      });
    });
  }
})();
