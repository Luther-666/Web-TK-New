const express = require('express');
const { loginRateLimiter } = require('../middlewares/rateLimit.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { loginSchema } = require('../validators/auth.validator');
const authController = require('../controllers/auth.controller');

const router = express.Router();

router.post(
  '/login',
  loginRateLimiter,
  validate({ body: loginSchema }),
  authController.login
);

router.get(
  '/me',
  authenticate,
  authorize('admin'),
  authController.getMe
);

module.exports = router;
