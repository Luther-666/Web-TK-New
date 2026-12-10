const express = require('express');
const healthController = require('../controllers/health.controller');
const authRoutes = require('./auth.routes');
const contactRoutes = require('./contact.routes');
const newsRoutes = require('./news.routes');
const ppdbRoutes = require('./ppdb.routes');
const mediaRoutes = require('./media.routes');
const siteContentRoutes = require('./siteContent.routes');

const router = express.Router();

router.get('/health', healthController.getHealth);
router.use('/auth', authRoutes);
router.use('/', contactRoutes);
router.use('/', newsRoutes);
router.use('/', ppdbRoutes);
router.use('/', mediaRoutes);
router.use('/', siteContentRoutes);

module.exports = router;
