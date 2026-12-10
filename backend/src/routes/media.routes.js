const express = require('express');
const { z } = require('zod');
const { validate } = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { adminCmsRateLimiter } = require('../middlewares/rateLimit.middleware');
const {
  uploadSingleImageFile,
  verifyImageFileBuffer
} = require('../middlewares/mediaUpload.middleware');
const mediaController = require('../controllers/media.controller');

const mediaIdParamsSchema = z.object({
  id: z
    .string({
      required_error: 'ID media wajib diisi.',
      invalid_type_error: 'ID media tidak valid.'
    })
    .trim()
    .uuid('Format ID media tidak valid.')
});

const router = express.Router();

router.get(
  '/media/:id',
  validate({ params: mediaIdParamsSchema }),
  mediaController.servePublicMedia
);

router.post(
  '/admin/media',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  uploadSingleImageFile,
  verifyImageFileBuffer,
  mediaController.uploadAdminMedia
);

router.delete(
  '/admin/media/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: mediaIdParamsSchema }),
  mediaController.deleteAdminMedia
);

module.exports = router;
