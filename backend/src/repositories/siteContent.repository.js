const { query, withTransaction } = require('../config/database');
const AppError = require('../utils/AppError');
const {
  extractMediaIdFromUrl,
  mediaExists,
  deleteMediaIfUnreferenced
} = require('./media.repository');

const MAX_HOME_GALLERY_ITEMS = 5;

function mapHeroSlide(row) {
  return {
    id: Number(row.id),
    imageUrl: row.image_url,
    mediaId: row.media_id || null,
    altText: row.alt_text,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at
  };
}

function mapFacility(row) {
  return {
    id: Number(row.id),
    title: row.title,
    description: row.description,
    imageUrl: row.image_url ?? null,
    mediaId: row.media_id || null,
    imageAlt: row.image_alt ?? '',
    placeholderIcon: row.placeholder_icon || 'trees',
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at
  };
}

function mapGalleryItem(row) {
  return {
    id: Number(row.id),
    title: row.title,
    shortDescription: row.short_description ?? '',
    caption: row.caption,
    category: row.category,
    imageUrl: row.image_url,
    mediaId: row.media_id || null,
    imageAlt: row.image_alt ?? '',
    showOnHome: Boolean(row.show_on_home),
    isHomeFeatured: Boolean(row.is_home_featured),
    homeBadge: row.home_badge ?? '',
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at
  };
}

function mapAchievement(row) {
  return {
    id: Number(row.id),
    title: row.title,
    description: row.description,
    achievementYear: row.achievement_year,
    category: row.category || 'Prestasi Sekolah',
    imageUrl: row.image_url ?? null,
    mediaId: row.media_id || null,
    imageAlt: row.image_alt ?? '',
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at
  };
}

async function resolveVerifiedMediaId(imageUrl, client) {
  const mediaId = extractMediaIdFromUrl(imageUrl);
  if (!mediaId) {
    return null;
  }
  const exists = await mediaExists(mediaId, client);
  if (!exists) {
    throw new AppError(400, 'Foto yang dipilih tidak ditemukan di penyimpanan media.');
  }
  return mediaId;
}

// --- Site Settings ---
async function getSetting(key) {
  const result = await query('SELECT value, updated_at FROM site_settings WHERE key = $1 LIMIT 1', [
    key
  ]);
  if (result.rows.length === 0) {
    return null;
  }
  return result.rows[0].value;
}

async function upsertSetting(key, value, adminId) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT value FROM site_settings WHERE key = $1 FOR UPDATE',
      [key]
    );
    const previousValue = existingRes.rows[0]?.value || null;

    let nextValue = { ...value };
    const collectSettingMediaIds = (settingKey, obj) => {
      if (!obj || typeof obj !== 'object') return [];
      const ids = [];
      if (settingKey === 'principal_greeting' || settingKey === 'hallway_info') {
        const id = obj.photoMediaId || extractMediaIdFromUrl(obj.photoUrl);
        if (id) ids.push(id);
      } else if (settingKey === 'about_school') {
        const id1 = obj.primaryPhotoMediaId || extractMediaIdFromUrl(obj.primaryPhotoUrl);
        const id2 = obj.secondaryPhotoMediaId || extractMediaIdFromUrl(obj.secondaryPhotoUrl);
        if (id1) ids.push(id1);
        if (id2) ids.push(id2);
      } else if (settingKey === 'featured_programs' && Array.isArray(obj.programs)) {
        for (const prog of obj.programs) {
          const id = prog?.imageMediaId || extractMediaIdFromUrl(prog?.imageUrl);
          if (id) ids.push(id);
        }
      } else if (settingKey === 'teachers_team' && Array.isArray(obj.teachers)) {
        for (const t of obj.teachers) {
          const id = t?.photoMediaId || extractMediaIdFromUrl(t?.photoUrl);
          if (id) ids.push(id);
        }
      }
      return Array.from(new Set(ids));
    };

    const tracksPhoto =
      key === 'principal_greeting' ||
      key === 'hallway_info' ||
      key === 'about_school' ||
      key === 'featured_programs' ||
      key === 'teachers_team';

    if (key === 'principal_greeting' || key === 'hallway_info') {
      const nextMediaId = await resolveVerifiedMediaId(nextValue.photoUrl, client);
      nextValue = {
        ...nextValue,
        photoMediaId: nextMediaId
      };
    } else if (key === 'about_school') {
      const primaryPhotoMediaId = await resolveVerifiedMediaId(nextValue.primaryPhotoUrl, client);
      const secondaryPhotoMediaId = await resolveVerifiedMediaId(nextValue.secondaryPhotoUrl, client);
      nextValue = {
        ...nextValue,
        primaryPhotoMediaId,
        secondaryPhotoMediaId
      };
    } else if (key === 'featured_programs' && Array.isArray(nextValue.programs)) {
      const resolvedPrograms = [];
      for (const prog of nextValue.programs) {
        const imageMediaId = await resolveVerifiedMediaId(prog.imageUrl, client);
        resolvedPrograms.push({
          ...prog,
          imageMediaId
        });
      }
      nextValue = {
        ...nextValue,
        programs: resolvedPrograms
      };
    } else if (key === 'teachers_team' && Array.isArray(nextValue.teachers)) {
      const resolvedTeachers = [];
      for (const teacher of nextValue.teachers) {
        const photoMediaId = await resolveVerifiedMediaId(teacher.photoUrl, client);
        resolvedTeachers.push({
          ...teacher,
          photoMediaId
        });
      }
      nextValue = {
        ...nextValue,
        teachers: resolvedTeachers
      };
    }

    const res = await client.query(
      `INSERT INTO site_settings (key, value, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
       RETURNING value`,
      [key, JSON.stringify(nextValue), adminId || null]
    );

    if (tracksPhoto && previousValue) {
      const oldIds = collectSettingMediaIds(key, previousValue);
      const newIds = new Set(collectSettingMediaIds(key, nextValue));
      for (const oldMediaId of oldIds) {
        if (!newIds.has(oldMediaId)) {
          await deleteMediaIfUnreferenced(oldMediaId, client);
        }
      }
    }

    return res.rows[0].value;
  });
}

// --- Hero Slides ---
async function listHeroSlides({ activeOnly = false } = {}) {
  const where = activeOnly ? 'WHERE is_active = true' : '';
  const result = await query(
    `SELECT id, image_url, media_id, alt_text, sort_order, is_active, created_at, updated_at
     FROM hero_slides
     ${where}
     ORDER BY sort_order ASC, id ASC`
  );
  return result.rows.map(mapHeroSlide);
}

async function createHeroSlide({ imageUrl, altText, sortOrder, isActive }) {
  return withTransaction(async (client) => {
    const mediaId = await resolveVerifiedMediaId(imageUrl, client);
    const result = await client.query(
      `INSERT INTO hero_slides (image_url, media_id, alt_text, sort_order, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, image_url, media_id, alt_text, sort_order, is_active, created_at, updated_at`,
      [imageUrl, mediaId, altText, sortOrder, isActive]
    );
    return mapHeroSlide(result.rows[0]);
  });
}

async function updateHeroSlide(id, updates) {
  return withTransaction(async (client) => {
    const allRes = await client.query(
      'SELECT id, image_url, media_id, is_active FROM hero_slides FOR UPDATE'
    );
    const target = allRes.rows.find((row) => Number(row.id) === Number(id));
    if (!target) {
      return null;
    }

    if (target.is_active && updates.isActive === false) {
      const activeCount = allRes.rows.filter((row) => row.is_active).length;
      if (activeCount <= 1) {
        throw new AppError(400, 'Minimal harus ada 1 slide banner utama yang aktif.');
      }
    }

    const setClauses = [];
    const params = [id];
    let nextMediaId = target.media_id || extractMediaIdFromUrl(target.image_url);

    if (updates.imageUrl !== undefined) {
      nextMediaId = await resolveVerifiedMediaId(updates.imageUrl, client);
      params.push(updates.imageUrl);
      setClauses.push(`image_url = $${params.length}`);
      params.push(nextMediaId);
      setClauses.push(`media_id = $${params.length}`);
    }
    if (updates.altText !== undefined) {
      params.push(updates.altText);
      setClauses.push(`alt_text = $${params.length}`);
    }
    if (updates.sortOrder !== undefined) {
      params.push(updates.sortOrder);
      setClauses.push(`sort_order = $${params.length}`);
    }
    if (updates.isActive !== undefined) {
      params.push(updates.isActive);
      setClauses.push(`is_active = $${params.length}`);
    }

    setClauses.push('updated_at = NOW()');

    const result = await client.query(
      `UPDATE hero_slides
       SET ${setClauses.join(', ')}
       WHERE id = $1
       RETURNING id, image_url, media_id, alt_text, sort_order, is_active, created_at, updated_at`,
      params
    );

    const oldMediaId = target.media_id || extractMediaIdFromUrl(target.image_url);
    if (oldMediaId && oldMediaId !== nextMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return mapHeroSlide(result.rows[0]);
  });
}

async function deleteHeroSlide(id) {
  return withTransaction(async (client) => {
    const allRes = await client.query(
      'SELECT id, image_url, media_id, is_active FROM hero_slides FOR UPDATE'
    );
    const target = allRes.rows.find((row) => Number(row.id) === Number(id));
    if (!target) {
      return null;
    }

    if (target.is_active) {
      const activeCount = allRes.rows.filter((row) => row.is_active).length;
      if (activeCount <= 1) {
        throw new AppError(
          400,
          'Slide banner aktif terakhir tidak dapat dihapus agar tampilan utama tidak kosong.'
        );
      }
    }

    await client.query('DELETE FROM hero_slides WHERE id = $1', [id]);

    const oldMediaId = target.media_id || extractMediaIdFromUrl(target.image_url);
    if (oldMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return { id: Number(id) };
  });
}

// --- School Facilities ---
async function listFacilities({ activeOnly = false } = {}) {
  const where = activeOnly ? 'WHERE is_active = true' : '';
  const result = await query(
    `SELECT id, title, description, image_url, media_id, image_alt, placeholder_icon, sort_order, is_active, created_at, updated_at
     FROM school_facilities
     ${where}
     ORDER BY sort_order ASC, id ASC`
  );
  return result.rows.map(mapFacility);
}

async function createFacility({
  title,
  description,
  imageUrl,
  imageAlt,
  placeholderIcon,
  sortOrder,
  isActive
}) {
  return withTransaction(async (client) => {
    const mediaId = await resolveVerifiedMediaId(imageUrl, client);
    const result = await client.query(
      `INSERT INTO school_facilities (
        title, description, image_url, media_id, image_alt, placeholder_icon, sort_order, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, title, description, image_url, media_id, image_alt, placeholder_icon, sort_order, is_active, created_at, updated_at`,
      [title, description, imageUrl || null, mediaId, imageAlt || title, placeholderIcon, sortOrder, isActive]
    );
    return mapFacility(result.rows[0]);
  });
}

async function updateFacility(id, updates) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT id, image_url, media_id FROM school_facilities WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (existingRes.rows.length === 0) {
      return null;
    }

    const target = existingRes.rows[0];
    const setClauses = [];
    const params = [id];
    let nextMediaId = target.media_id || extractMediaIdFromUrl(target.image_url);

    if (updates.title !== undefined) {
      params.push(updates.title);
      setClauses.push(`title = $${params.length}`);
    }
    if (updates.description !== undefined) {
      params.push(updates.description);
      setClauses.push(`description = $${params.length}`);
    }
    if (updates.imageUrl !== undefined) {
      nextMediaId = await resolveVerifiedMediaId(updates.imageUrl, client);
      params.push(updates.imageUrl);
      setClauses.push(`image_url = $${params.length}`);
      params.push(nextMediaId);
      setClauses.push(`media_id = $${params.length}`);
    }
    if (updates.imageAlt !== undefined) {
      params.push(updates.imageAlt);
      setClauses.push(`image_alt = $${params.length}`);
    }
    if (updates.placeholderIcon !== undefined) {
      params.push(updates.placeholderIcon);
      setClauses.push(`placeholder_icon = $${params.length}`);
    }
    if (updates.sortOrder !== undefined) {
      params.push(updates.sortOrder);
      setClauses.push(`sort_order = $${params.length}`);
    }
    if (updates.isActive !== undefined) {
      params.push(updates.isActive);
      setClauses.push(`is_active = $${params.length}`);
    }

    setClauses.push('updated_at = NOW()');

    const result = await client.query(
      `UPDATE school_facilities
       SET ${setClauses.join(', ')}
       WHERE id = $1
       RETURNING id, title, description, image_url, media_id, image_alt, placeholder_icon, sort_order, is_active, created_at, updated_at`,
      params
    );

    const oldMediaId = target.media_id || extractMediaIdFromUrl(target.image_url);
    if (oldMediaId && oldMediaId !== nextMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return mapFacility(result.rows[0]);
  });
}

async function deleteFacility(id) {
  return withTransaction(async (client) => {
    const result = await client.query(
      'DELETE FROM school_facilities WHERE id = $1 RETURNING id, image_url, media_id',
      [id]
    );
    if (result.rows.length === 0) {
      return null;
    }

    const oldMediaId =
      result.rows[0].media_id || extractMediaIdFromUrl(result.rows[0].image_url);
    if (oldMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return { id: Number(result.rows[0].id) };
  });
}

// --- Gallery Items ---
async function listGalleryItems({ activeOnly = false, category = null, homeOnly = false } = {}) {
  const whereClauses = [];
  const params = [];

  if (activeOnly) {
    whereClauses.push('is_active = true');
  }
  if (homeOnly) {
    whereClauses.push('show_on_home = true');
  }
  if (category && category !== 'semua') {
    params.push(category);
    whereClauses.push(`category = $${params.length}`);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const orderSql = homeOnly
    ? 'ORDER BY is_home_featured DESC, sort_order ASC, id ASC LIMIT 5'
    : 'ORDER BY sort_order ASC, id ASC';

  const result = await query(
    `SELECT id, title, short_description, caption, category, image_url, media_id, image_alt,
            show_on_home, is_home_featured, home_badge, sort_order, is_active, created_at, updated_at
     FROM gallery_items
     ${whereSql}
     ${orderSql}`,
    params
  );

  return result.rows.map(mapGalleryItem);
}

async function enforceHomeGalleryInvariants(client, { excludeId, isActive, showOnHome, isHomeFeatured }) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('cms_gallery_home'))");

  let nextShowOnHome = Boolean(showOnHome);
  let nextIsHomeFeatured = Boolean(isHomeFeatured);

  if (!isActive) {
    nextShowOnHome = false;
    nextIsHomeFeatured = false;
  } else if (nextIsHomeFeatured) {
    nextShowOnHome = true;
  }

  if (nextShowOnHome) {
    const countParams = [];
    let excludeClause = '';
    if (excludeId !== null && excludeId !== undefined) {
      countParams.push(excludeId);
      excludeClause = 'AND id <> $1';
    }
    const countRes = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM gallery_items
       WHERE is_active = true AND show_on_home = true ${excludeClause}`,
      countParams
    );
    if (Number(countRes.rows[0].total) >= MAX_HOME_GALLERY_ITEMS) {
      throw new AppError(
        400,
        'Maksimal 5 foto galeri yang dapat ditampilkan di Beranda. Nonaktifkan opsi Tampil di Beranda pada salah satu foto lain terlebih dahulu.'
      );
    }
  }

  if (nextIsHomeFeatured) {
    if (excludeId !== null && excludeId !== undefined) {
      await client.query(
        'UPDATE gallery_items SET is_home_featured = false, updated_at = NOW() WHERE is_home_featured = true AND id <> $1',
        [excludeId]
      );
    } else {
      await client.query(
        'UPDATE gallery_items SET is_home_featured = false, updated_at = NOW() WHERE is_home_featured = true'
      );
    }
  }

  return {
    showOnHome: nextShowOnHome,
    isHomeFeatured: nextIsHomeFeatured
  };
}

async function createGalleryItem(payload) {
  return withTransaction(async (client) => {
    const mediaId = await resolveVerifiedMediaId(payload.imageUrl, client);
    const homeFlags = await enforceHomeGalleryInvariants(client, {
      excludeId: null,
      isActive: payload.isActive,
      showOnHome: payload.showOnHome,
      isHomeFeatured: payload.isHomeFeatured
    });

    const result = await client.query(
      `INSERT INTO gallery_items (
        title, short_description, caption, category, image_url, media_id, image_alt,
        show_on_home, is_home_featured, home_badge, sort_order, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING id, title, short_description, caption, category, image_url, media_id, image_alt,
                show_on_home, is_home_featured, home_badge, sort_order, is_active, created_at, updated_at`,
      [
        payload.title,
        payload.shortDescription || payload.caption.slice(0, 140),
        payload.caption,
        payload.category,
        payload.imageUrl,
        mediaId,
        payload.imageAlt || payload.title,
        homeFlags.showOnHome,
        homeFlags.isHomeFeatured,
        payload.homeBadge || '',
        payload.sortOrder,
        payload.isActive
      ]
    );

    return mapGalleryItem(result.rows[0]);
  });
}

async function updateGalleryItem(id, updates) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT id, image_url, media_id, is_active, show_on_home, is_home_featured
       FROM gallery_items
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );
    if (existingRes.rows.length === 0) {
      return null;
    }

    const current = existingRes.rows[0];
    const nextIsActive = updates.isActive !== undefined ? updates.isActive : Boolean(current.is_active);
    const requestedShowOnHome =
      updates.showOnHome !== undefined ? updates.showOnHome : Boolean(current.show_on_home);
    const requestedIsHomeFeatured =
      updates.isHomeFeatured !== undefined
        ? updates.isHomeFeatured
        : Boolean(current.is_home_featured);

    const homeFlags = await enforceHomeGalleryInvariants(client, {
      excludeId: id,
      isActive: nextIsActive,
      showOnHome: requestedShowOnHome,
      isHomeFeatured: requestedIsHomeFeatured
    });

    const setClauses = [];
    const params = [id];
    let nextMediaId = current.media_id || extractMediaIdFromUrl(current.image_url);

    if (updates.title !== undefined) {
      params.push(updates.title);
      setClauses.push(`title = $${params.length}`);
    }
    if (updates.shortDescription !== undefined) {
      params.push(updates.shortDescription);
      setClauses.push(`short_description = $${params.length}`);
    }
    if (updates.caption !== undefined) {
      params.push(updates.caption);
      setClauses.push(`caption = $${params.length}`);
    }
    if (updates.category !== undefined) {
      params.push(updates.category);
      setClauses.push(`category = $${params.length}`);
    }
    if (updates.imageUrl !== undefined) {
      nextMediaId = await resolveVerifiedMediaId(updates.imageUrl, client);
      params.push(updates.imageUrl);
      setClauses.push(`image_url = $${params.length}`);
      params.push(nextMediaId);
      setClauses.push(`media_id = $${params.length}`);
    }
    if (updates.imageAlt !== undefined) {
      params.push(updates.imageAlt);
      setClauses.push(`image_alt = $${params.length}`);
    }
    if (updates.homeBadge !== undefined) {
      params.push(updates.homeBadge);
      setClauses.push(`home_badge = $${params.length}`);
    }
    if (updates.sortOrder !== undefined) {
      params.push(updates.sortOrder);
      setClauses.push(`sort_order = $${params.length}`);
    }

    params.push(nextIsActive);
    setClauses.push(`is_active = $${params.length}`);
    params.push(homeFlags.showOnHome);
    setClauses.push(`show_on_home = $${params.length}`);
    params.push(homeFlags.isHomeFeatured);
    setClauses.push(`is_home_featured = $${params.length}`);
    setClauses.push('updated_at = NOW()');

    const result = await client.query(
      `UPDATE gallery_items
       SET ${setClauses.join(', ')}
       WHERE id = $1
       RETURNING id, title, short_description, caption, category, image_url, media_id, image_alt,
                 show_on_home, is_home_featured, home_badge, sort_order, is_active, created_at, updated_at`,
      params
    );

    const oldMediaId = current.media_id || extractMediaIdFromUrl(current.image_url);
    if (oldMediaId && oldMediaId !== nextMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return mapGalleryItem(result.rows[0]);
  });
}

async function deleteGalleryItem(id) {
  return withTransaction(async (client) => {
    const result = await client.query(
      'DELETE FROM gallery_items WHERE id = $1 RETURNING id, image_url, media_id',
      [id]
    );
    if (result.rows.length === 0) {
      return null;
    }

    const oldMediaId =
      result.rows[0].media_id || extractMediaIdFromUrl(result.rows[0].image_url);
    if (oldMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return { id: Number(result.rows[0].id) };
  });
}

// --- School Achievements ---
async function listAchievements({ activeOnly = false } = {}) {
  const where = activeOnly ? 'WHERE is_active = true' : '';
  const result = await query(
    `SELECT id, title, description, achievement_year, category, image_url, media_id, image_alt,
            sort_order, is_active, created_at, updated_at
     FROM school_achievements
     ${where}
     ORDER BY achievement_year DESC, sort_order ASC, id DESC`
  );
  return result.rows.map(mapAchievement);
}

async function createAchievement({
  title,
  description,
  achievementYear,
  category,
  imageUrl,
  imageAlt,
  sortOrder,
  isActive
}) {
  return withTransaction(async (client) => {
    const mediaId = await resolveVerifiedMediaId(imageUrl, client);
    const result = await client.query(
      `INSERT INTO school_achievements (
        title, description, achievement_year, category, image_url, media_id, image_alt, sort_order, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, title, description, achievement_year, category, image_url, media_id, image_alt,
                sort_order, is_active, created_at, updated_at`,
      [
        title,
        description,
        achievementYear,
        category || 'Prestasi Sekolah',
        imageUrl || null,
        mediaId,
        imageAlt || title,
        sortOrder,
        isActive
      ]
    );
    return mapAchievement(result.rows[0]);
  });
}

async function updateAchievement(id, updates) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT id, image_url, media_id FROM school_achievements WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (existingRes.rows.length === 0) {
      return null;
    }

    const target = existingRes.rows[0];
    const setClauses = [];
    const params = [id];
    let nextMediaId = target.media_id || extractMediaIdFromUrl(target.image_url);

    if (updates.title !== undefined) {
      params.push(updates.title);
      setClauses.push(`title = $${params.length}`);
    }
    if (updates.description !== undefined) {
      params.push(updates.description);
      setClauses.push(`description = $${params.length}`);
    }
    if (updates.achievementYear !== undefined) {
      params.push(updates.achievementYear);
      setClauses.push(`achievement_year = $${params.length}`);
    }
    if (updates.category !== undefined) {
      params.push(updates.category);
      setClauses.push(`category = $${params.length}`);
    }
    if (updates.imageUrl !== undefined) {
      nextMediaId = await resolveVerifiedMediaId(updates.imageUrl, client);
      params.push(updates.imageUrl);
      setClauses.push(`image_url = $${params.length}`);
      params.push(nextMediaId);
      setClauses.push(`media_id = $${params.length}`);
    }
    if (updates.imageAlt !== undefined) {
      params.push(updates.imageAlt);
      setClauses.push(`image_alt = $${params.length}`);
    }
    if (updates.sortOrder !== undefined) {
      params.push(updates.sortOrder);
      setClauses.push(`sort_order = $${params.length}`);
    }
    if (updates.isActive !== undefined) {
      params.push(updates.isActive);
      setClauses.push(`is_active = $${params.length}`);
    }

    setClauses.push('updated_at = NOW()');

    const result = await client.query(
      `UPDATE school_achievements
       SET ${setClauses.join(', ')}
       WHERE id = $1
       RETURNING id, title, description, achievement_year, category, image_url, media_id, image_alt,
                 sort_order, is_active, created_at, updated_at`,
      params
    );

    const oldMediaId = target.media_id || extractMediaIdFromUrl(target.image_url);
    if (oldMediaId && oldMediaId !== nextMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return mapAchievement(result.rows[0]);
  });
}

async function deleteAchievement(id) {
  return withTransaction(async (client) => {
    const result = await client.query(
      'DELETE FROM school_achievements WHERE id = $1 RETURNING id, image_url, media_id',
      [id]
    );
    if (result.rows.length === 0) {
      return null;
    }

    const oldMediaId =
      result.rows[0].media_id || extractMediaIdFromUrl(result.rows[0].image_url);
    if (oldMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return { id: Number(result.rows[0].id) };
  });
}

module.exports = {
  MAX_HOME_GALLERY_ITEMS,
  getSetting,
  upsertSetting,
  listHeroSlides,
  createHeroSlide,
  updateHeroSlide,
  deleteHeroSlide,
  listFacilities,
  createFacility,
  updateFacility,
  deleteFacility,
  listGalleryItems,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem,
  listAchievements,
  createAchievement,
  updateAchievement,
  deleteAchievement
};
