const AppError = require('../utils/AppError');
const siteContentRepository = require('../repositories/siteContent.repository');
const {
  INITIAL_HERO_CONTENT,
  INITIAL_PRINCIPAL_GREETING,
  INITIAL_HALLWAY_INFO,
  INITIAL_ABOUT_SCHOOL,
  INITIAL_FEATURED_PROGRAMS,
  INITIAL_TEACHERS_TEAM
} = require('../../seeds/run-seed');

async function getPublicSiteContent() {
  const [
    heroSetting,
    principalSetting,
    hallwaySetting,
    aboutSetting,
    featuredProgramsSetting,
    teachersTeamSetting,
    heroSlides,
    facilities,
    homeActivities,
    achievements
  ] = await Promise.all([
    siteContentRepository.getSetting('hero_content'),
    siteContentRepository.getSetting('principal_greeting'),
    siteContentRepository.getSetting('hallway_info'),
    siteContentRepository.getSetting('about_school'),
    siteContentRepository.getSetting('featured_programs'),
    siteContentRepository.getSetting('teachers_team'),
    siteContentRepository.listHeroSlides({ activeOnly: true }),
    siteContentRepository.listFacilities({ activeOnly: true }),
    siteContentRepository.listGalleryItems({ activeOnly: true, homeOnly: true }),
    siteContentRepository.listAchievements({ activeOnly: true })
  ]);

  return {
    hero: heroSetting ? { ...INITIAL_HERO_CONTENT, ...heroSetting } : { ...INITIAL_HERO_CONTENT },
    heroSlides,
    principalGreeting: principalSetting
      ? { ...INITIAL_PRINCIPAL_GREETING, ...principalSetting }
      : { ...INITIAL_PRINCIPAL_GREETING },
    hallwayInfo: hallwaySetting
      ? { ...INITIAL_HALLWAY_INFO, ...hallwaySetting }
      : { ...INITIAL_HALLWAY_INFO },
    aboutSchool: aboutSetting
      ? { ...INITIAL_ABOUT_SCHOOL, ...aboutSetting }
      : { ...INITIAL_ABOUT_SCHOOL },
    featuredPrograms: featuredProgramsSetting
      ? { ...INITIAL_FEATURED_PROGRAMS, ...featuredProgramsSetting }
      : { ...INITIAL_FEATURED_PROGRAMS },
    teachersTeam: teachersTeamSetting
      ? { ...INITIAL_TEACHERS_TEAM, ...teachersTeamSetting }
      : { ...INITIAL_TEACHERS_TEAM },
    facilities,
    homeActivities,
    achievements
  };
}

async function getPublicGallery({ category } = {}) {
  return siteContentRepository.listGalleryItems({
    activeOnly: true,
    category: category || 'semua'
  });
}

async function getPublicAchievements() {
  return siteContentRepository.listAchievements({ activeOnly: true });
}

async function getAdminSiteContent() {
  const [
    heroSetting,
    principalSetting,
    hallwaySetting,
    aboutSetting,
    featuredProgramsSetting,
    teachersTeamSetting,
    heroSlides,
    facilities,
    galleryItems,
    achievements
  ] = await Promise.all([
    siteContentRepository.getSetting('hero_content'),
    siteContentRepository.getSetting('principal_greeting'),
    siteContentRepository.getSetting('hallway_info'),
    siteContentRepository.getSetting('about_school'),
    siteContentRepository.getSetting('featured_programs'),
    siteContentRepository.getSetting('teachers_team'),
    siteContentRepository.listHeroSlides({ activeOnly: false }),
    siteContentRepository.listFacilities({ activeOnly: false }),
    siteContentRepository.listGalleryItems({ activeOnly: false }),
    siteContentRepository.listAchievements({ activeOnly: false })
  ]);

  const homeActivitiesCount = galleryItems.filter(
    (item) => item.isActive && item.showOnHome
  ).length;

  return {
    hero: heroSetting ? { ...INITIAL_HERO_CONTENT, ...heroSetting } : { ...INITIAL_HERO_CONTENT },
    heroSlides,
    principalGreeting: principalSetting
      ? { ...INITIAL_PRINCIPAL_GREETING, ...principalSetting }
      : { ...INITIAL_PRINCIPAL_GREETING },
    hallwayInfo: hallwaySetting
      ? { ...INITIAL_HALLWAY_INFO, ...hallwaySetting }
      : { ...INITIAL_HALLWAY_INFO },
    aboutSchool: aboutSetting
      ? { ...INITIAL_ABOUT_SCHOOL, ...aboutSetting }
      : { ...INITIAL_ABOUT_SCHOOL },
    featuredPrograms: featuredProgramsSetting
      ? { ...INITIAL_FEATURED_PROGRAMS, ...featuredProgramsSetting }
      : { ...INITIAL_FEATURED_PROGRAMS },
    teachersTeam: teachersTeamSetting
      ? { ...INITIAL_TEACHERS_TEAM, ...teachersTeamSetting }
      : { ...INITIAL_TEACHERS_TEAM },
    facilities,
    galleryItems,
    achievements,
    meta: {
      homeActivitiesCount,
      maxHomeActivities: siteContentRepository.MAX_HOME_GALLERY_ITEMS
    }
  };
}

async function updateHeroContent(payload, admin) {
  return siteContentRepository.upsertSetting('hero_content', payload, admin ? admin.id : null);
}

async function createHeroSlide(payload) {
  return siteContentRepository.createHeroSlide(payload);
}

async function updateHeroSlide(id, payload) {
  const updated = await siteContentRepository.updateHeroSlide(id, payload);
  if (!updated) {
    throw new AppError(404, 'Slide banner tidak ditemukan.');
  }
  return updated;
}

async function deleteHeroSlide(id) {
  const deleted = await siteContentRepository.deleteHeroSlide(id);
  if (!deleted) {
    throw new AppError(404, 'Slide banner tidak ditemukan.');
  }
  return deleted;
}

async function updatePrincipalGreeting(payload, admin) {
  return siteContentRepository.upsertSetting(
    'principal_greeting',
    payload,
    admin ? admin.id : null
  );
}

async function updateHallwayInfo(payload, admin) {
  return siteContentRepository.upsertSetting(
    'hallway_info',
    payload,
    admin ? admin.id : null
  );
}

async function updateAboutSchool(payload, admin) {
  return siteContentRepository.upsertSetting(
    'about_school',
    payload,
    admin ? admin.id : null
  );
}

async function updateFeaturedPrograms(payload, admin) {
  return siteContentRepository.upsertSetting(
    'featured_programs',
    payload,
    admin ? admin.id : null
  );
}

async function updateTeachersTeam(payload, admin) {
  return siteContentRepository.upsertSetting(
    'teachers_team',
    payload,
    admin ? admin.id : null
  );
}

async function createFacility(payload) {
  return siteContentRepository.createFacility(payload);
}

async function updateFacility(id, payload) {
  const updated = await siteContentRepository.updateFacility(id, payload);
  if (!updated) {
    throw new AppError(404, 'Data fasilitas sekolah tidak ditemukan.');
  }
  return updated;
}

async function deleteFacility(id) {
  const deleted = await siteContentRepository.deleteFacility(id);
  if (!deleted) {
    throw new AppError(404, 'Data fasilitas sekolah tidak ditemukan.');
  }
  return deleted;
}

async function createGalleryItem(payload) {
  return siteContentRepository.createGalleryItem(payload);
}

async function updateGalleryItem(id, payload) {
  const updated = await siteContentRepository.updateGalleryItem(id, payload);
  if (!updated) {
    throw new AppError(404, 'Foto galeri tidak ditemukan.');
  }
  return updated;
}

async function deleteGalleryItem(id) {
  const deleted = await siteContentRepository.deleteGalleryItem(id);
  if (!deleted) {
    throw new AppError(404, 'Foto galeri tidak ditemukan.');
  }
  return deleted;
}

async function createAchievement(payload) {
  return siteContentRepository.createAchievement(payload);
}

async function updateAchievement(id, payload) {
  const updated = await siteContentRepository.updateAchievement(id, payload);
  if (!updated) {
    throw new AppError(404, 'Data prestasi sekolah tidak ditemukan.');
  }
  return updated;
}

async function deleteAchievement(id) {
  const deleted = await siteContentRepository.deleteAchievement(id);
  if (!deleted) {
    throw new AppError(404, 'Data prestasi sekolah tidak ditemukan.');
  }
  return deleted;
}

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
