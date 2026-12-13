const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const siteContentService = require('../services/siteContent.service');

const getPublicSiteContent = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  const data = await siteContentService.getPublicSiteContent();
  return sendSuccess(res, {
    message: 'Konten tampilan utama berhasil dimuat.',
    data
  });
});

const getPublicGallery = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  const items = await siteContentService.getPublicGallery({
    category: req.query.category
  });
  return sendSuccess(res, {
    message: 'Daftar foto galeri berhasil dimuat.',
    data: items
  });
});

const getPublicAchievements = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  const items = await siteContentService.getPublicAchievements();
  return sendSuccess(res, {
    message: 'Daftar prestasi sekolah berhasil dimuat.',
    data: items
  });
});

const getAdminSiteContent = asyncHandler(async (req, res) => {
  const data = await siteContentService.getAdminSiteContent();
  return sendSuccess(res, {
    message: 'Data pengaturan tampilan berhasil dimuat.',
    data
  });
});

const updateHeroContent = asyncHandler(async (req, res) => {
  const hero = await siteContentService.updateHeroContent(req.body, req.admin);
  return sendSuccess(res, {
    message: 'Teks banner utama berhasil diperbarui.',
    data: hero
  });
});

const createHeroSlide = asyncHandler(async (req, res) => {
  const slide = await siteContentService.createHeroSlide(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Slide banner utama berhasil ditambahkan.',
    data: slide
  });
});

const updateHeroSlide = asyncHandler(async (req, res) => {
  const slide = await siteContentService.updateHeroSlide(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Slide banner utama berhasil diperbarui.',
    data: slide
  });
});

const deleteHeroSlide = asyncHandler(async (req, res) => {
  const deleted = await siteContentService.deleteHeroSlide(req.params.id);
  return sendSuccess(res, {
    message: 'Slide banner utama berhasil dihapus.',
    data: deleted
  });
});

const updatePrincipalGreeting = asyncHandler(async (req, res) => {
  const greeting = await siteContentService.updatePrincipalGreeting(req.body, req.admin);
  return sendSuccess(res, {
    message: 'Sambutan kepala sekolah berhasil diperbarui.',
    data: greeting
  });
});

const updateHallwayInfo = asyncHandler(async (req, res) => {
  const hallway = await siteContentService.updateHallwayInfo(req.body, req.admin);
  return sendSuccess(res, {
    message: 'Informasi lorong dan ruangan kelas berhasil diperbarui.',
    data: hallway
  });
});

const updateAboutSchool = asyncHandler(async (req, res) => {
  const about = await siteContentService.updateAboutSchool(req.body, req.admin);
  return sendSuccess(res, {
    message: 'Bagian Tentang Sekolah berhasil diperbarui.',
    data: about
  });
});

const updateFeaturedPrograms = asyncHandler(async (req, res) => {
  const programs = await siteContentService.updateFeaturedPrograms(req.body, req.admin);
  return sendSuccess(res, {
    message: 'Bagian Program Unggulan berhasil diperbarui.',
    data: programs
  });
});

const updateTeachersTeam = asyncHandler(async (req, res) => {
  const team = await siteContentService.updateTeachersTeam(req.body, req.admin);
  return sendSuccess(res, {
    message: 'Data Tim Tenaga Pendidik berhasil diperbarui.',
    data: team
  });
});

const createFacility = asyncHandler(async (req, res) => {
  const facility = await siteContentService.createFacility(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Fasilitas sekolah berhasil ditambahkan.',
    data: facility
  });
});

const updateFacility = asyncHandler(async (req, res) => {
  const facility = await siteContentService.updateFacility(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Fasilitas sekolah berhasil diperbarui.',
    data: facility
  });
});

const deleteFacility = asyncHandler(async (req, res) => {
  const deleted = await siteContentService.deleteFacility(req.params.id);
  return sendSuccess(res, {
    message: 'Fasilitas sekolah berhasil dihapus.',
    data: deleted
  });
});

const createGalleryItem = asyncHandler(async (req, res) => {
  const item = await siteContentService.createGalleryItem(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Foto galeri berhasil ditambahkan.',
    data: item
  });
});

const updateGalleryItem = asyncHandler(async (req, res) => {
  const item = await siteContentService.updateGalleryItem(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Foto galeri berhasil diperbarui.',
    data: item
  });
});

const deleteGalleryItem = asyncHandler(async (req, res) => {
  const deleted = await siteContentService.deleteGalleryItem(req.params.id);
  return sendSuccess(res, {
    message: 'Foto galeri berhasil dihapus.',
    data: deleted
  });
});

const createAchievement = asyncHandler(async (req, res) => {
  const item = await siteContentService.createAchievement(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Prestasi sekolah berhasil ditambahkan.',
    data: item
  });
});

const updateAchievement = asyncHandler(async (req, res) => {
  const item = await siteContentService.updateAchievement(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Prestasi sekolah berhasil diperbarui.',
    data: item
  });
});

const deleteAchievement = asyncHandler(async (req, res) => {
  const deleted = await siteContentService.deleteAchievement(req.params.id);
  return sendSuccess(res, {
    message: 'Prestasi sekolah berhasil dihapus.',
    data: deleted
  });
});

module.exports = {
  getPublicSiteContent,
  getPublicGallery,
  getPublicAchievements,
  getAdminSiteContent,
  updateHeroContent,
  createHeroSlide,
  updateHeroSlide,
  deleteHeroSlide,
  updatePrincipalGreeting,
  updateHallwayInfo,
  updateAboutSchool,
  updateFeaturedPrograms,
  updateTeachersTeam,
  createFacility,
  updateFacility,
  deleteFacility,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem,
  createAchievement,
  updateAchievement,
  deleteAchievement
};
