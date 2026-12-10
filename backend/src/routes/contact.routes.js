const express = require('express');
const { publicWriteRateLimiter } = require('../middlewares/rateLimit.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  createContactSchema,
  listContactQuerySchema,
  contactIdParamsSchema,
  updateContactStatusSchema
} = require('../validators/contact.validator');
const contactController = require('../controllers/contact.controller');

const router = express.Router();

router.post(
  '/contacts',
  publicWriteRateLimiter,
  validate({ body: createContactSchema }),
  contactController.createPublicContact
);

router.get(
  '/admin/contacts',
  authenticate,
  authorize('admin'),
  validate({ query: listContactQuerySchema }),
  contactController.listAdminContacts
);

router.patch(
  '/admin/contacts/:id',
  authenticate,
  authorize('admin'),
  validate({ params: contactIdParamsSchema, body: updateContactStatusSchema }),
  contactController.updateContactStatus
);

router.delete(
  '/admin/contacts/:id',
  authenticate,
  authorize('admin'),
  validate({ params: contactIdParamsSchema }),
  contactController.deleteContact
);

module.exports = router;
