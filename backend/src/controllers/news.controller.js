const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const newsService = require('../services/news.service');

const listPublicNews = asyncHandler(async (req, res) => {
  const result = await newsService.listPublicNews(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar artikel berita berhasil dimuat.',
    data: result.items,
    meta: result.meta
  });
});

const getPublicNewsBySlug = asyncHandler(async (req, res) => {
  const result = await newsService.getPublicNewsBySlug(req.params.slug);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail artikel berita berhasil dimuat.',
    data: result
  });
});

const listAdminNews = asyncHandler(async (req, res) => {
  const result = await newsService.listAdminNews(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar artikel berita admin berhasil dimuat.',
    data: result.items,
    meta: result.meta
  });
});

const createArticle = asyncHandler(async (req, res) => {
  const created = await newsService.createArticle(req.body, req.admin);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Artikel berita berhasil ditambahkan.',
    data: created
  });
});

const updateArticle = asyncHandler(async (req, res) => {
  const updated = await newsService.updateArticle(req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Artikel berita berhasil diperbarui.',
    data: updated
  });
});

const deleteArticle = asyncHandler(async (req, res) => {
  const deleted = await newsService.deleteArticle(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Artikel berita berhasil dihapus.',
    data: deleted
  });
});

module.exports = {
  listPublicNews,
  getPublicNewsBySlug,
  listAdminNews,
  createArticle,
  updateArticle,
  deleteArticle
};
