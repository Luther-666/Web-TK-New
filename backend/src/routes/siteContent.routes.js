const express = require('express');
const { validate } = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { adminCmsRateLimiter } = require('../middlewares/rateLimit.middleware');
const {
  numericIdParamsSchema,
  publicGalleryQuerySchema,
  updateHeroContentSchema,
  createHeroSlideSchema,
  updateHeroSlideSchema,
  updatePrincipalGreetingSchema,
  updateHallwayInfoSchema,
  updateAboutSchoolSchema,
  updateFeaturedProgramsSchema,
  updateTeachersTeamSchema,
  createFacilitySchema,
  updateFacilitySchema,
  createGalleryItemSchema,
  updateGalleryItemSchema,
  createAchievementSchema,
  updateAchievementSchema
} = require('../validators/siteContent.validator');
const siteContentController = require('../controllers/siteContent.controller');

const router = express.Router();

// Public content endpoints
router.get('/site-content', siteContentController.getPublicSiteContent);
router.get(
  '/gallery',
  validate({ query: publicGalleryQuerySchema }),
  siteContentController.getPublicGallery
);
router.get('/achievements', siteContentController.getPublicAchievements);

// Admin CMS endpoints
router.get(
  '/admin/site-content',
  authenticate,
  authorize('admin'),
  siteContentController.getAdminSiteContent
);

router.put(
  '/admin/site-content/hero',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: updateHeroContentSchema }),
  siteContentController.updateHeroContent
);

router.post(
  '/admin/site-content/hero-slides',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: createHeroSlideSchema }),
  siteContentController.createHeroSlide
);

router.put(
  '/admin/site-content/hero-slides/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema, body: updateHeroSlideSchema }),
  siteContentController.updateHeroSlide
);

router.delete(
  '/admin/site-content/hero-slides/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema }),
  siteContentController.deleteHeroSlide
);

router.put(
  '/admin/site-content/principal',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: updatePrincipalGreetingSchema }),
  siteContentController.updatePrincipalGreeting
);

router.put(
  '/admin/site-content/hallway',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: updateHallwayInfoSchema }),
  siteContentController.updateHallwayInfo
);

router.put(
  '/admin/site-content/about',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: updateAboutSchoolSchema }),
  siteContentController.updateAboutSchool
);

router.put(
  '/admin/site-content/featured-programs',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: updateFeaturedProgramsSchema }),
  siteContentController.updateFeaturedPrograms
);

router.put(
  '/admin/site-content/teachers',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: updateTeachersTeamSchema }),
  siteContentController.updateTeachersTeam
);

router.post(
  '/admin/site-content/facilities',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: createFacilitySchema }),
  siteContentController.createFacility
);

router.put(
  '/admin/site-content/facilities/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema, body: updateFacilitySchema }),
  siteContentController.updateFacility
);

router.delete(
  '/admin/site-content/facilities/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema }),
  siteContentController.deleteFacility
);

router.post(
  '/admin/site-content/gallery',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: createGalleryItemSchema }),
  siteContentController.createGalleryItem
);

router.put(
  '/admin/site-content/gallery/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema, body: updateGalleryItemSchema }),
  siteContentController.updateGalleryItem
);

router.delete(
  '/admin/site-content/gallery/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema }),
  siteContentController.deleteGalleryItem
);

router.post(
  '/admin/site-content/achievements',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ body: createAchievementSchema }),
  siteContentController.createAchievement
);

router.put(
  '/admin/site-content/achievements/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema, body: updateAchievementSchema }),
  siteContentController.updateAchievement
);

router.delete(
  '/admin/site-content/achievements/:id',
  authenticate,
  authorize('admin'),
  adminCmsRateLimiter,
  validate({ params: numericIdParamsSchema }),
  siteContentController.deleteAchievement
);

module.exports = router;
