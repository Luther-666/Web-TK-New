const AppError = require('../utils/AppError');
const newsRepository = require('../repositories/news.repository');

const CATEGORY_CHIP_MAP = {
  Kegiatan: 'chip-sage',
  Pengumuman: 'chip-sun',
  Parenting: 'chip-peach',
  Prestasi: 'chip-sun'
};

async function listPublicNews({ category, search, page, limit, includeFeatured }) {
  const [listResult, featured] = await Promise.all([
    newsRepository.findPublicArticles({ category, search, page, limit }),
    includeFeatured ? newsRepository.findFeaturedPublicArticle() : Promise.resolve(undefined)
  ]);

  const totalPages = listResult.total === 0 ? 0 : Math.ceil(listResult.total / limit);
  const meta = {
    page,
    limit,
    total: listResult.total,
    totalPages,
    ...(includeFeatured ? { featured } : {})
  };

  return {
    items: listResult.items,
    meta
  };
}

async function getPublicNewsBySlug(slug) {
  const article = await newsRepository.findPublicArticleBySlug(slug);
  if (!article) {
    throw new AppError(404, 'Artikel berita tidak ditemukan.');
  }

  const related = await newsRepository.findRelatedPublicArticles(article.id, 3);
  return {
    article,
    related
  };
}

async function listAdminNews({ category, status, search, page, limit }) {
  const { items, total } = await newsRepository.findAdminArticles({
    category,
    status,
    search,
    page,
    limit
  });

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages
    }
  };
}

async function createArticle(payload, admin) {
  const chipClass = payload.chipClass || CATEGORY_CHIP_MAP[payload.category] || 'chip-sage';
  const authorName = payload.authorName || (admin && admin.fullName) || 'Admin Sekolah';
  const authorId = admin ? admin.id : null;

  return newsRepository.createArticle({
    ...payload,
    chipClass,
    authorName,
    authorId
  });
}

async function updateArticle(id, payload) {
  const updated = await newsRepository.updateArticle(id, payload);
  if (!updated) {
    throw new AppError(404, 'Artikel berita tidak ditemukan.');
  }
  return updated;
}

async function deleteArticle(id) {
  const deleted = await newsRepository.deleteArticleById(id);
  if (!deleted) {
    throw new AppError(404, 'Artikel berita tidak ditemukan.');
  }
  return deleted;
}

module.exports = {
  CATEGORY_CHIP_MAP,
  listPublicNews,
  getPublicNewsBySlug,
  listAdminNews,
  createArticle,
  updateArticle,
  deleteArticle
};
