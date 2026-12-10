const express = require('express');
const { validate } = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  publicListNewsQuerySchema,
  newsSlugParamsSchema,
  adminListNewsQuerySchema,
  newsIdParamsSchema,
  createNewsSchema,
  updateNewsSchema
} = require('../validators/news.validator');
const newsController = require('../controllers/news.controller');

const router = express.Router();

router.get('/news', validate({ query: publicListNewsQuerySchema }), newsController.listPublicNews);
router.get(
  '/news/:slug',
  validate({ params: newsSlugParamsSchema }),
  newsController.getPublicNewsBySlug
);

router.get(
  '/admin/news',
  authenticate,
  authorize('admin'),
  validate({ query: adminListNewsQuerySchema }),
  newsController.listAdminNews
);

router.post(
  '/admin/news',
  authenticate,
  authorize('admin'),
  validate({ body: createNewsSchema }),
  newsController.createArticle
);

router.put(
  '/admin/news/:id',
  authenticate,
  authorize('admin'),
  validate({ params: newsIdParamsSchema, body: updateNewsSchema }),
  newsController.updateArticle
);

router.delete(
  '/admin/news/:id',
  authenticate,
  authorize('admin'),
  validate({ params: newsIdParamsSchema }),
  newsController.deleteArticle
);

module.exports = router;
