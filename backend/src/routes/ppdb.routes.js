const express = require('express');
const {
  uploadRateLimiter,
  publicWriteRateLimiter,
  paymentStatusRateLimiter
} = require('../middlewares/rateLimit.middleware');
const { uploadSinglePpdbFile, verifyPpdbFileBuffer } = require('../middlewares/upload.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  uploadPpdbBodySchema,
  createPpdbSchema,
  attachPaymentProofSchema,
  createPaymentSubmissionSchema,
  checkPaymentSubmissionStatusSchema,
  listAdminPaymentSubmissionsQuerySchema,
  paymentSubmissionIdParamsSchema,
  reviewPaymentSubmissionSchema,
  listPpdbQuerySchema,
  exportPpdbQuerySchema,
  ppdbIdParamsSchema,
  docIdParamsSchema,
  updatePpdbStatusSchema
} = require('../validators/ppdb.validator');
const ppdbController = require('../controllers/ppdb.controller');

const router = express.Router();

router.post(
  '/ppdb/uploads',
  uploadRateLimiter,
  uploadSinglePpdbFile,
  validate({ body: uploadPpdbBodySchema }),
  verifyPpdbFileBuffer,
  ppdbController.uploadDocument
);

router.post(
  '/ppdb/registrations',
  publicWriteRateLimiter,
  validate({ body: createPpdbSchema }),
  ppdbController.createRegistration
);

router.post(
  '/ppdb/payment-proof',
  publicWriteRateLimiter,
  validate({ body: attachPaymentProofSchema }),
  ppdbController.attachPaymentProof
);

router.post(
  '/ppdb/payment-submissions',
  publicWriteRateLimiter,
  validate({ body: createPaymentSubmissionSchema }),
  ppdbController.createPaymentSubmission
);

router.post(
  '/ppdb/payment-submissions/status',
  paymentStatusRateLimiter,
  validate({ body: checkPaymentSubmissionStatusSchema }),
  ppdbController.checkPaymentSubmissionStatus
);

router.get(
  '/admin/ppdb',
  authenticate,
  authorize('admin'),
  validate({ query: listPpdbQuerySchema }),
  ppdbController.listAdminRegistrations
);

router.get(
  '/admin/ppdb/payments',
  authenticate,
  authorize('admin'),
  validate({ query: listAdminPaymentSubmissionsQuerySchema }),
  ppdbController.listAdminPaymentSubmissions
);

router.patch(
  '/admin/ppdb/payments/:id',
  authenticate,
  authorize('admin'),
  validate({ params: paymentSubmissionIdParamsSchema, body: reviewPaymentSubmissionSchema }),
  ppdbController.reviewAdminPaymentSubmission
);

router.delete(
  '/admin/ppdb/payments/:id',
  authenticate,
  authorize('admin'),
  validate({ params: paymentSubmissionIdParamsSchema }),
  ppdbController.deleteAdminPaymentSubmission
);

router.get(
  '/admin/ppdb/export',
  authenticate,
  authorize('admin'),
  validate({ query: exportPpdbQuerySchema }),
  ppdbController.exportAdminRegistrationsCsv
);

router.get(
  '/admin/ppdb/documents/:docId',
  authenticate,
  authorize('admin'),
  validate({ params: docIdParamsSchema }),
  ppdbController.getAdminDocumentBinary
);

router.get(
  '/admin/ppdb/:id',
  authenticate,
  authorize('admin'),
  validate({ params: ppdbIdParamsSchema }),
  ppdbController.getAdminRegistrationDetail
);

router.patch(
  '/admin/ppdb/:id',
  authenticate,
  authorize('admin'),
  validate({ params: ppdbIdParamsSchema, body: updatePpdbStatusSchema }),
  ppdbController.updateAdminRegistrationStatus
);

router.delete(
  '/admin/ppdb/:id',
  authenticate,
  authorize('admin'),
  validate({ params: ppdbIdParamsSchema }),
  ppdbController.deleteAdminRegistration
);

module.exports = router;
