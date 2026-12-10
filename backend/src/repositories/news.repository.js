const { query, withTransaction } = require('../config/database');
const AppError = require('../utils/AppError');
const { extractMediaIdFromUrl, deleteMediaIfUnreferenced } = require('./media.repository');

const NEWS_PUBLIC_SELECT_COLUMNS = `
  id,
  slug,
  title,
  category,
  chip_class,
  excerpt,
  paragraphs,
  image_url,
  image_alt,
  placeholder_label,
  is_featured,
  is_published,
  TO_CHAR(published_date, 'YYYY-MM-DD') AS published_date,
  author_name,
  created_at,
  updated_at
`;

const NEWS_ADMIN_SELECT_COLUMNS = `
  ${NEWS_PUBLIC_SELECT_COLUMNS},
  author_id
`;

const UPDATABLE_COLUMN_MAP = [
  { key: 'slug', column: 'slug' },
  { key: 'title', column: 'title' },
  { key: 'category', column: 'category' },
  { key: 'chipClass', column: 'chip_class' },
  { key: 'excerpt', column: 'excerpt' },
  { key: 'paragraphs', column: 'paragraphs', cast: '::text[]' },
  { key: 'imageUrl', column: 'image_url' },
  { key: 'imageAlt', column: 'image_alt' },
  { key: 'placeholderLabel', column: 'placeholder_label' },
  { key: 'isFeatured', column: 'is_featured' },
  { key: 'isPublished', column: 'is_published' },
  { key: 'publishedDate', column: 'published_date', cast: '::date' },
  { key: 'authorName', column: 'author_name' }
];

function mapPublicNewsArticle(row) {
  return {
    id: Number(row.id),
    slug: row.slug,
    title: row.title,
    category: row.category,
    chipClass: row.chip_class,
    excerpt: row.excerpt,
    paragraphs: Array.isArray(row.paragraphs) ? row.paragraphs : [],
    imageUrl: row.image_url ?? null,
    imageAlt: row.image_alt ?? '',
    placeholderLabel: row.placeholder_label ?? null,
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    publishedDate: row.published_date,
    authorName: row.author_name,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at
  };
}

function mapAdminNewsArticle(row) {
  return {
    ...mapPublicNewsArticle(row),
    authorId: row.author_id ?? null
  };
}

function escapeLikePattern(value) {
  return value.replace(/[!%_]/g, '!$&');
}

function slugifyTitle(title) {
  const normalized = String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  const truncated = normalized.slice(0, 165).replace(/-+$/g, '');
  return truncated || 'artikel';
}

async function executePaginatedNewsQuery({ whereClauses, params, page, limit, isAdmin = false }) {
  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const rowParams = [...params, limit, offset];
  const selectColumns = isAdmin ? NEWS_ADMIN_SELECT_COLUMNS : NEWS_PUBLIC_SELECT_COLUMNS;
  const mapper = isAdmin ? mapAdminNewsArticle : mapPublicNewsArticle;

  const [countRes, rowsRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM news_articles ${whereSql}`, params),
    query(
      `SELECT ${selectColumns}
       FROM news_articles
       ${whereSql}
       ORDER BY published_date DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      rowParams
    )
  ]);

  return {
    items: rowsRes.rows.map(mapper),
    total: Number(countRes.rows[0].total)
  };
}

async function findPublicArticles({ category, search, page, limit }) {
  const whereClauses = ['is_published = true'];
  const params = [];

  if (category && category !== 'Semua') {
    params.push(category);
    whereClauses.push(`category = $${params.length}`);
  }

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    const placeholder = `$${params.length}`;
    whereClauses.push(
      `(title ILIKE ${placeholder} ESCAPE '!' OR excerpt ILIKE ${placeholder} ESCAPE '!' OR category ILIKE ${placeholder} ESCAPE '!')`
    );
  }

  return executePaginatedNewsQuery({ whereClauses, params, page, limit, isAdmin: false });
}

async function findFeaturedPublicArticle() {
  const result = await query(
    `SELECT ${NEWS_PUBLIC_SELECT_COLUMNS}
     FROM news_articles
     WHERE is_published = true
     ORDER BY is_featured DESC, published_date DESC, id DESC
     LIMIT 1`
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapPublicNewsArticle(result.rows[0]);
}

async function findPublicArticleBySlug(slug) {
  const result = await query(
    `SELECT ${NEWS_PUBLIC_SELECT_COLUMNS}
     FROM news_articles
     WHERE slug = $1 AND is_published = true
     LIMIT 1`,
    [slug]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapPublicNewsArticle(result.rows[0]);
}

async function findRelatedPublicArticles(excludeId, limit = 3) {
  const result = await query(
    `SELECT ${NEWS_PUBLIC_SELECT_COLUMNS}
     FROM news_articles
     WHERE is_published = true AND id <> $1
     ORDER BY published_date DESC, id DESC
     LIMIT $2`,
    [excludeId, limit]
  );

  return result.rows.map(mapPublicNewsArticle);
}

async function findAdminArticles({ category, status, search, page, limit }) {
  const whereClauses = [];
  const params = [];

  if (category && category !== 'Semua') {
    params.push(category);
    whereClauses.push(`category = $${params.length}`);
  }

  if (status === 'published') {
    whereClauses.push('is_published = true');
  } else if (status === 'draft') {
    whereClauses.push('is_published = false');
  }

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    const placeholder = `$${params.length}`;
    whereClauses.push(
      `(title ILIKE ${placeholder} ESCAPE '!' OR excerpt ILIKE ${placeholder} ESCAPE '!' OR category ILIKE ${placeholder} ESCAPE '!' OR author_name ILIKE ${placeholder} ESCAPE '!' OR slug ILIKE ${placeholder} ESCAPE '!')`
    );
  }

  return executePaginatedNewsQuery({ whereClauses, params, page, limit, isAdmin: true });
}

async function resolveSlugForCreate(client, { requestedSlug, title }) {
  if (requestedSlug) {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('news_slug:' || $1))", [
      requestedSlug
    ]);
    const existing = await client.query(
      'SELECT id FROM news_articles WHERE slug = $1 LIMIT 1',
      [requestedSlug]
    );
    if (existing.rows.length > 0) {
      throw new AppError(409, 'Slug artikel sudah digunakan. Silakan gunakan slug lain.');
    }
    return requestedSlug;
  }

  const baseSlug = slugifyTitle(title);
  await client.query("SELECT pg_advisory_xact_lock(hashtext('news_slug:' || $1))", [baseSlug]);

  const existingRes = await client.query(
    "SELECT slug FROM news_articles WHERE slug = $1 OR slug LIKE $2 ESCAPE '!'",
    [baseSlug, `${escapeLikePattern(baseSlug)}-%`]
  );
  const existingSlugs = new Set(existingRes.rows.map((row) => row.slug));

  if (!existingSlugs.has(baseSlug)) {
    return baseSlug;
  }

  let suffix = 2;
  while (existingSlugs.has(`${baseSlug}-${suffix}`)) {
    suffix += 1;
  }

  return `${baseSlug}-${suffix}`;
}

async function createArticle(article) {
  return withTransaction(async (client) => {
    const resolvedSlug = await resolveSlugForCreate(client, {
      requestedSlug: article.slug,
      title: article.title
    });

    if (article.isFeatured === true) {
      await client.query(
        'UPDATE news_articles SET is_featured = false, updated_at = NOW() WHERE is_featured = true'
      );
    }

    const result = await client.query(
      `INSERT INTO news_articles (
        slug,
        title,
        category,
        chip_class,
        excerpt,
        paragraphs,
        image_url,
        image_alt,
        placeholder_label,
        is_featured,
        is_published,
        published_date,
        author_name,
        author_id
      )
      VALUES ($1, $2, $3, $4, $5, $6::text[], $7, $8, $9, $10, $11, $12::date, $13, $14)
      RETURNING ${NEWS_ADMIN_SELECT_COLUMNS}`,
      [
        resolvedSlug,
        article.title,
        article.category,
        article.chipClass,
        article.excerpt,
        article.paragraphs,
        article.imageUrl,
        article.imageAlt,
        article.placeholderLabel,
        article.isFeatured,
        article.isPublished,
        article.publishedDate,
        article.authorName,
        article.authorId
      ]
    );

    return mapAdminNewsArticle(result.rows[0]);
  });
}

async function updateArticle(id, updates) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT id, slug, image_url FROM news_articles WHERE id = $1 FOR UPDATE',
      [id]
    );

    if (existingRes.rows.length === 0) {
      return null;
    }

    const currentSlug = existingRes.rows[0].slug;
    const previousImageUrl = existingRes.rows[0].image_url;
    if (updates.slug !== undefined && updates.slug !== currentSlug) {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('news_slug:' || $1))", [
        updates.slug
      ]);
      const duplicateRes = await client.query(
        'SELECT id FROM news_articles WHERE slug = $1 AND id <> $2 LIMIT 1',
        [updates.slug, id]
      );
      if (duplicateRes.rows.length > 0) {
        throw new AppError(409, 'Slug artikel sudah digunakan oleh artikel lain.');
      }
    }

    if (updates.isFeatured === true) {
      await client.query(
        'UPDATE news_articles SET is_featured = false, updated_at = NOW() WHERE is_featured = true AND id <> $1',
        [id]
      );
    }

    const setClauses = [];
    const params = [id];

    for (const { key, column, cast = '' } of UPDATABLE_COLUMN_MAP) {
      if (updates[key] !== undefined) {
        params.push(updates[key]);
        setClauses.push(`${column} = $${params.length}${cast}`);
      }
    }

    setClauses.push('updated_at = NOW()');

    const result = await client.query(
      `UPDATE news_articles
       SET ${setClauses.join(', ')}
       WHERE id = $1
       RETURNING ${NEWS_ADMIN_SELECT_COLUMNS}`,
      params
    );

    const updated = mapAdminNewsArticle(result.rows[0]);
    const oldMediaId = extractMediaIdFromUrl(previousImageUrl);
    const newMediaId = extractMediaIdFromUrl(updated.imageUrl);
    if (oldMediaId && oldMediaId !== newMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return updated;
  });
}

async function deleteArticleById(id) {
  return withTransaction(async (client) => {
    const result = await client.query(
      `DELETE FROM news_articles
       WHERE id = $1
       RETURNING id, image_url`,
      [id]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const oldMediaId = extractMediaIdFromUrl(result.rows[0].image_url);
    if (oldMediaId) {
      await deleteMediaIfUnreferenced(oldMediaId, client);
    }

    return { id: Number(result.rows[0].id) };
  });
}

module.exports = {
  findPublicArticles,
  findFeaturedPublicArticle,
  findPublicArticleBySlug,
  findRelatedPublicArticles,
  findAdminArticles,
  createArticle,
  updateArticle,
  deleteArticleById
};
