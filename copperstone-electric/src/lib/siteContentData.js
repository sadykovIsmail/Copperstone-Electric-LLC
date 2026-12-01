import {
  ABOUT_CONTENT,
  BENEFITS,
  BUSINESS_INFO,
  CONTENT_VERSION,
  CONTACT_CONTENT,
  CONTACT_METHODS,
  HERO_CONTENT,
  NAV_LINKS,
  PROJECTS_HEADER,
  PROJECTS_NOTE,
  SERVICE_OPTIONS,
  SERVICES,
  SERVICES_HEADER,
  SOCIAL_LINKS,
  TESTIMONIALS,
  TESTIMONIALS_HEADER,
} from "../content/siteContent";

export const SITE_CONTENT_PAGE_ID = "homepage";

export function createDefaultSiteContent() {
  return {
    contentVersion: CONTENT_VERSION,
    navLinks: [...NAV_LINKS],
    socialLinks: { ...SOCIAL_LINKS },
    businessInfo: { ...BUSINESS_INFO },
    hero: { ...HERO_CONTENT },
    benefits: [...BENEFITS],
    services: [...SERVICES],
    servicesHeader: { ...SERVICES_HEADER },
    projectsNote: PROJECTS_NOTE,
    projectsHeader: { ...PROJECTS_HEADER },
    about: { ...ABOUT_CONTENT, bullets: [...ABOUT_CONTENT.bullets] },
    testimonials: [...TESTIMONIALS],
    testimonialsHeader: { ...TESTIMONIALS_HEADER },
    contactMethods: [...CONTACT_METHODS],
    contact: { ...CONTACT_CONTENT },
    serviceOptions: [...SERVICE_OPTIONS],
  };
}

export function normalizeSiteContent(defaultContent, storedContent) {
  if (!storedContent || typeof storedContent !== "object") return defaultContent;
  // Copy published before the redesign carries unverified claims; start from the new defaults.
  if (storedContent.contentVersion !== defaultContent.contentVersion) return defaultContent;

  const normalizeIconList = (defaultList, storedList) => {
    if (!Array.isArray(storedList)) return defaultList;

    return storedList.map((item, index) => ({
      ...defaultList[index],
      ...item,
      icon: defaultList[index]?.icon,
    }));
  };

  return {
    ...defaultContent,
    ...storedContent,
    socialLinks: {
      ...defaultContent.socialLinks,
      ...(storedContent.socialLinks ?? {}),
    },
    businessInfo: {
      ...defaultContent.businessInfo,
      ...(storedContent.businessInfo ?? {}),
    },
    hero: {
      ...defaultContent.hero,
      ...(storedContent.hero ?? {}),
    },
    benefits: Array.isArray(storedContent.benefits) ? storedContent.benefits : defaultContent.benefits,
    services: normalizeIconList(defaultContent.services, storedContent.services),
    servicesHeader: {
      ...defaultContent.servicesHeader,
      ...(storedContent.servicesHeader ?? {}),
    },
    projectsHeader: {
      ...defaultContent.projectsHeader,
      ...(storedContent.projectsHeader ?? {}),
    },
    about: {
      ...defaultContent.about,
      ...(storedContent.about ?? {}),
      bullets: Array.isArray(storedContent.about?.bullets) ? storedContent.about.bullets : defaultContent.about.bullets,
    },
    testimonials: Array.isArray(storedContent.testimonials) ? storedContent.testimonials : defaultContent.testimonials,
    testimonialsHeader: {
      ...defaultContent.testimonialsHeader,
      ...(storedContent.testimonialsHeader ?? {}),
    },
    contactMethods: normalizeIconList(defaultContent.contactMethods, storedContent.contactMethods),
    contact: {
      ...defaultContent.contact,
      ...(storedContent.contact ?? {}),
    },
    navLinks: Array.isArray(storedContent.navLinks) ? storedContent.navLinks : defaultContent.navLinks,
    serviceOptions: Array.isArray(storedContent.serviceOptions) ? storedContent.serviceOptions : defaultContent.serviceOptions,
    projectsNote: storedContent.projectsNote ?? defaultContent.projectsNote,
  };
}