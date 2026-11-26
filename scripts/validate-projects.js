const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const errors = [];

function relativePath(filePath) {
  return path.relative(root, filePath).replace(/\\/g, "/");
}

function report(filePath, message) {
  errors.push(`${relativePath(filePath)}: ${message}`);
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    report(filePath, `cannot read valid JSON (${error.message})`);
    return null;
  }
}

const siteConfig = readJson(path.join(root, "data", "site-config.json")) || {};
const configFile = path.join(root, "data", "site-config.json");
if (siteConfig.homeAboutAlignment !== undefined) {
  if (!isObject(siteConfig.homeAboutAlignment)) {
    report(configFile, '"homeAboutAlignment" must be an object');
  } else {
    for (const block of ["heading", "description"]) {
      const settings = siteConfig.homeAboutAlignment[block];
      if (settings === undefined) continue;
      if (!isObject(settings)) {
        report(configFile, `"homeAboutAlignment.${block}" must be an object`);
        continue;
      }
      for (const [axis, allowed] of [
        ["horizontal", ["left", "center", "right"]],
        ["vertical", ["top", "center", "bottom"]]
      ]) {
        if (settings[axis] !== undefined && !allowed.includes(settings[axis])) {
          report(configFile, `invalid homeAboutAlignment.${block}.${axis}`);
        }
      }
    }
  }
}
const cardFields = ["type", "title", "location", "year", "summary", "role", "scope", "viewProject"];
for (const key of ["globalCardHiddenFields", "globalImageHiddenFields"]) {
  if (siteConfig[key] !== undefined
      && (!Array.isArray(siteConfig[key]) || siteConfig[key].some(field => !cardFields.includes(field)))) {
    report(configFile, `"${key}" must contain valid field names`);
  }
}
if (siteConfig.contentVisibility?.homeHiddenControls !== undefined
    && (!Array.isArray(siteConfig.contentVisibility.homeHiddenControls)
      || siteConfig.contentVisibility.homeHiddenControls.some(value => typeof value !== "string" || !value))) {
  report(configFile, '"contentVisibility.homeHiddenControls" must be an array of non-empty strings');
}
const homeSectionKeys = new Set([
  "home.hero", "home.about", "home.services", "home.featuredProjects", "home.contact"
]);
if (siteConfig.homeSectionBackgrounds !== undefined) {
  if (!isObject(siteConfig.homeSectionBackgrounds)) {
    report(configFile, '"homeSectionBackgrounds" must be an object');
  } else {
    for (const [section, image] of Object.entries(siteConfig.homeSectionBackgrounds)) {
      if (!homeSectionKeys.has(section)) {
        report(configFile, `unknown home section: ${section}`);
      }
      if (image === "") continue;
      if (
        typeof image !== "string" || image !== image.trim()
        || /[\\:?#%"'\x00-\x1f]/.test(image)
        || image.split("/").some(part => !part || part === "." || part === "..")
        || !/\.(jpe?g|png|webp)$/i.test(image)
      ) {
        report(configFile, `invalid image path for ${section}`);
        continue;
      }
      const resolved = resolveInside(root, image, configFile, `homeSectionBackgrounds.${section}`);
      if (resolved && (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile())) {
        report(configFile, `section background file does not exist: ${image}`);
      }
    }
  }
}
if (siteConfig.homeProjectsLayout !== undefined
    && !["carousel", "grid"].includes(siteConfig.homeProjectsLayout)) {
  report(path.join(root, "data", "site-config.json"), '"homeProjectsLayout" must be "carousel" or "grid"');
}
if (siteConfig.homeProjectsLimit !== undefined
    && (!Number.isInteger(siteConfig.homeProjectsLimit)
      || siteConfig.homeProjectsLimit < 0 || siteConfig.homeProjectsLimit > 2147483647)) {
  report(path.join(root, "data", "site-config.json"), '"homeProjectsLimit" must be an integer from 0 to 2147483647');
}
for (const key of ["projectCardStyle", "carouselCardStyle"]) {
  if (siteConfig[key] !== undefined && !["card", "image-overlay"].includes(siteConfig[key])) {
    report(path.join(root, "data", "site-config.json"), `"${key}" must be "card" or "image-overlay"`);
  }
}
if (siteConfig.homeServicesLimit !== undefined
    && (!Number.isInteger(siteConfig.homeServicesLimit)
      || siteConfig.homeServicesLimit < 0 || siteConfig.homeServicesLimit > 2147483647)) {
  report(path.join(root, "data", "site-config.json"), '"homeServicesLimit" must be an integer from 0 to 2147483647');
}
if (siteConfig.homeServicesSelection !== undefined
    && !["featured", "all"].includes(siteConfig.homeServicesSelection)) {
  report(path.join(root, "data", "site-config.json"), '"homeServicesSelection" must be "featured" or "all"');
}
if (
  siteConfig.languages !== undefined
  && (!Array.isArray(siteConfig.languages)
    || siteConfig.languages.some(language =>
      !isObject(language)
      || typeof language.code !== "string"
      || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(language.code)
      || typeof language.name !== "string"
      || !language.name.trim()
    ))
) {
  report(path.join(root, "data", "site-config.json"), '"languages" must contain valid language codes and names');
}
const languages = Array.isArray(siteConfig.languages)
  ? siteConfig.languages.filter(language => typeof language?.code === "string")
  : [{ code: "pl" }, { code: "en" }];
const locales = languages.map(language => language.code);
if (locales.length === 0 || new Set(locales).size !== locales.length) {
  report(path.join(root, "data", "site-config.json"), '"languages" must contain unique language codes');
}
if (!locales.includes("pl")) {
  report(path.join(root, "data", "site-config.json"), '"languages" must include Polish');
}
const disabledLanguages = siteConfig.disabledLanguages ?? [];
if (!Array.isArray(disabledLanguages) || disabledLanguages.some(code => !locales.includes(code) || code === "pl")) {
  report(path.join(root, "data", "site-config.json"), '"disabledLanguages" must contain configured non-Polish language codes');
}
const enabledLocales = locales.filter(locale =>
  !Array.isArray(disabledLanguages) || !disabledLanguages.includes(locale)
);
if (siteConfig.defaultLanguage !== undefined && !locales.includes(siteConfig.defaultLanguage)) {
  report(path.join(root, "data", "site-config.json"), '"defaultLanguage" must name a configured language');
}

function pageLocales(page) {
  const configured = siteConfig.pageLanguages?.[page];
  if (!Array.isArray(configured)) {
    return enabledLocales.filter(locale => locale === "pl" || locale === "en");
  }
  const supported = configured.filter(locale => locales.includes(locale));
  if (supported.length !== configured.length || !supported.includes("pl")) {
    report(path.join(root, "data", "site-config.json"), `pageLanguages.${page} must contain configured language codes`);
  }
  return supported.filter(locale => enabledLocales.includes(locale));
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasLocalizedText(value, supportedLocales = locales) {
  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  return isObject(value) && supportedLocales.every(
    locale => typeof value[locale] === "string" && value[locale].trim().length > 0
  );
}

function validateLocalizedText(value, filePath, fieldName, supportedLocales = locales) {
  if (!hasLocalizedText(value, supportedLocales)) {
    report(filePath, `"${fieldName}" must contain non-empty translations for: ${supportedLocales.join(", ")}`);
  }
}

function resolveInside(basePath, relativeFile, sourceFile, fieldName) {
  if (typeof relativeFile !== "string" || !relativeFile.trim()) {
    report(sourceFile, `"${fieldName}" must be a non-empty relative path`);
    return null;
  }

  const resolvedPath = path.resolve(basePath, relativeFile);
  const relativePathFromBase = path.relative(basePath, resolvedPath);
  if (
    relativePathFromBase === ".." ||
    relativePathFromBase.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePathFromBase)
  ) {
    report(sourceFile, `"${fieldName}" must stay inside its project folder`);
    return null;
  }

  return resolvedPath;
}

function isSafeHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;

  const input = value.trim();
  const normalized = input.startsWith("//")
    ? `https:${input}`
    : /^[a-z][a-z\d+.-]*:/i.test(input)
      ? input
      : `https://${input}`;

  try {
    const url = new URL(normalized);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function validateServices(servicesFile) {
  const services = readJson(servicesFile);
  if (!Array.isArray(services)) {
    report(servicesFile, "expected an array of services");
    return new Map();
  }

  const serviceById = new Map();
  for (const [index, service] of services.entries()) {
    if (!isObject(service) || typeof service.id !== "string" || !service.id.trim()) {
      report(servicesFile, `services[${index}] must have a non-empty id`);
      continue;
    }

    if (serviceById.has(service.id)) {
      report(servicesFile, `duplicate service id "${service.id}"`);
    }
    serviceById.set(service.id, service);
    validateLocalizedText(service.title, servicesFile, `services[${index}].title`, pageLocales("services"));
    validateLocalizedText(service.description, servicesFile, `services[${index}].description`, pageLocales("services"));
  }

  return serviceById;
}

function validateGallery(projectDir, projectFile, galleryRef, galleryIndex, supportedLocales) {
  const galleryPath = resolveInside(
    projectDir,
    galleryRef?.path,
    projectFile,
    `galleries[${galleryIndex}].path`
  );
  if (!galleryPath) return;
  if (!fs.existsSync(galleryPath)) {
    report(projectFile, `gallery file does not exist: ${galleryRef.path}`);
    return;
  }

  const gallery = readJson(galleryPath);
  if (!isObject(gallery)) {
    report(galleryPath, "expected a gallery object");
    return;
  }
  if (galleryRef.id && gallery.id !== galleryRef.id) {
    report(galleryPath, `gallery id "${gallery.id}" does not match project reference "${galleryRef.id}"`);
  }

  validateLocalizedText(gallery.title, galleryPath, "title", supportedLocales);
  validateLocalizedText(gallery.description, galleryPath, "description", supportedLocales);
  if (!Array.isArray(gallery.images)) {
    report(galleryPath, '"images" must be an array');
    return;
  }

  const seenFiles = new Set();
  for (const [imageIndex, image] of gallery.images.entries()) {
    const imageName = image?.file;
    if (typeof imageName !== "string" || !imageName.trim() || path.basename(imageName) !== imageName) {
      report(galleryPath, `images[${imageIndex}].file must be a file name, not a path`);
      continue;
    }

    if (![".jpg", ".jpeg", ".webp"].includes(path.extname(imageName).toLowerCase())) {
      report(galleryPath, `images[${imageIndex}].file must use JPG or WebP`);
    }
    if (seenFiles.has(imageName)) {
      report(galleryPath, `duplicate image file "${imageName}"`);
    }
    seenFiles.add(imageName);

    if (image.caption !== undefined) {
      validateLocalizedText(image.caption, galleryPath, `images[${imageIndex}].caption`, supportedLocales);
    }
    if (image.alt !== undefined) {
      validateLocalizedText(image.alt, galleryPath, `images[${imageIndex}].alt`, supportedLocales);
    }

    for (const size of ["thumbs", "full"]) {
      const imagePath = path.join(path.dirname(galleryPath), size, imageName);
      if (!fs.existsSync(imagePath)) {
        report(galleryPath, `missing ${size} image: ${imageName}`);
      }
    }
  }
}

function validateProject(projectId, entry, serviceById, dictionaries) {
  const projectDir = path.join(root, "projects", projectId);
  const projectFile = path.join(projectDir, "project.json");
  if (!fs.existsSync(projectFile)) {
    report(projectFile, "project listed in projects-index.json has no project.json");
    return;
  }

  const project = readJson(projectFile);
  if (!isObject(project)) {
    report(projectFile, "expected a project object");
    return;
  }
  if (isObject(project.card)) {
    for (const key of ["hiddenFields", "imageHiddenFields"]) {
      const fields = project.card[key];
      if (fields !== undefined && (!Array.isArray(fields) || fields.some(field => !cardFields.includes(field)))) {
        report(projectFile, `"card.${key}" must contain valid field names`);
      }
    }
  }
  if (project.id !== projectId) {
    report(projectFile, `project id "${project.id}" does not match folder/index id "${projectId}"`);
  }

  const configuredProjectLocales = project.languages === undefined
    ? locales.filter(locale => locale === "pl" || locale === "en")
    : Array.isArray(project.languages)
      ? project.languages.filter(locale => locales.includes(locale))
      : [];
  if (
    project.languages !== undefined
    && (!Array.isArray(project.languages)
      || configuredProjectLocales.length !== project.languages.length
      || !configuredProjectLocales.includes("pl"))
  ) {
    report(projectFile, '"languages" must contain configured language codes');
  }
  if (!configuredProjectLocales.includes("pl")) {
    report(projectFile, '"languages" must contain configured language codes');
  }
  const projectLocales = configuredProjectLocales.filter(locale => enabledLocales.includes(locale));
  validateLocalizedText(project.title, projectFile, "title", projectLocales);
  validateLocalizedText(project.summary, projectFile, "summary", projectLocales);

  if (typeof project.type !== "string" || !project.type.trim()) {
    report(projectFile, '"type" must be a non-empty string');
  } else {
    const typeKey = `project.type.${project.type}`;
    for (const locale of projectLocales) {
      if (typeof dictionaries[locale]?.[typeKey] !== "string" || !dictionaries[locale][typeKey].trim()) {
        report(path.join(root, "data", "i18n", `${locale}.json`), `missing translation "${typeKey}"`);
      }
    }
  }

  if (project.role !== undefined) {
    validateLocalizedText(project.role, projectFile, "role", projectLocales);
  }
  if (project.scopeOfWork !== undefined) {
    if (!Array.isArray(project.scopeOfWork)) {
      report(projectFile, '"scopeOfWork" must be an array');
    } else {
      project.scopeOfWork.forEach((item, index) => {
        validateLocalizedText(item, projectFile, `scopeOfWork[${index}]`, projectLocales);
      });
    }
  }

  if (!Array.isArray(project.services)) {
    report(projectFile, '"services" must be an array');
  } else {
    const seenServices = new Set();
    for (const serviceId of project.services) {
      if (typeof serviceId !== "string" || !serviceById.has(serviceId)) {
        report(projectFile, `unknown service id "${serviceId}"`);
      }
      if (seenServices.has(serviceId)) {
        report(projectFile, `duplicate service id "${serviceId}"`);
      }
      seenServices.add(serviceId);
    }
  }

  if (!isObject(project.description)) {
    report(projectFile, '"description" must contain paths for supported project languages');
  } else {
    for (const locale of projectLocales) {
      const descriptionPath = resolveInside(
        projectDir,
        project.description[locale],
        projectFile,
        `description.${locale}`
      );
      if (descriptionPath && !fs.existsSync(descriptionPath)) {
        report(projectFile, `description file does not exist: ${project.description[locale]}`);
      }
    }
  }

  const coverName = project.cover || "cover.webp";
  if (entry.visible !== false) {
    const coverPath = resolveInside(projectDir, coverName, projectFile, "cover");
    if (coverPath && !fs.existsSync(coverPath)) {
      report(projectFile, `cover file does not exist: ${coverName}`);
    }
  }

  const disclosure = project.clientDisclosure;
  if (disclosure !== undefined) {
    if (!isObject(disclosure)) {
      report(projectFile, '"clientDisclosure" must be an object');
    } else {
      if (typeof disclosure.showClientName !== "boolean") {
        report(projectFile, '"clientDisclosure.showClientName" must be a boolean');
      } else if (disclosure.showClientName && !hasLocalizedText(disclosure.clientName, projectLocales)) {
        report(projectFile, '"clientDisclosure.clientName" is required when showClientName is true');
      }
      if (disclosure.clientWebsite && !isSafeHttpUrl(disclosure.clientWebsite)) {
        report(projectFile, '"clientDisclosure.clientWebsite" must be a valid HTTP(S) URL');
      }
    }
  }

  if (project.galleries !== undefined && !Array.isArray(project.galleries)) {
    report(projectFile, '"galleries" must be an array');
  } else {
    (project.galleries || []).forEach((galleryRef, index) => {
      validateGallery(projectDir, projectFile, galleryRef, index, projectLocales);
    });
  }
}

const indexFile = path.join(root, "data", "projects-index.json");
const index = readJson(indexFile);
const servicesFile = path.join(root, "data", "services.json");
const serviceById = validateServices(servicesFile);
const dictionaries = Object.fromEntries(locales.map(locale => [
  locale,
  readJson(path.join(root, "data", "i18n", `${locale}.json`))
]));
const pageTranslationKeys = {
  home: [
    "home.eyebrow",
    "home.title",
    "home.lead",
    "home.heroPlaceholder",
    "home.servicesTitle",
    "home.featuredProjectsTitle",
    "home.featuredProjectsIntro",
    "home.contactTitle"
  ],
  services: ["services.eyebrow", "services.title", "services.lead"],
  contact: [
    "contact.eyebrow",
    "contact.title",
    "contact.address",
    "contact.phone",
    "contact.email",
    "contact.officeHours",
    "contact.mapTitle",
    "contact.mapPlaceholder",
    "button.openMap",
    "button.contactPage"
  ],
  projects: ["projects.eyebrow", "projects.title", "projects.lead"]
};
for (const [page, keys] of Object.entries(pageTranslationKeys)) {
  for (const locale of pageLocales(page)) {
    for (const key of keys) {
      if (typeof dictionaries[locale]?.[key] !== "string" || !dictionaries[locale][key].trim()) {
        report(
          path.join(root, "data", "i18n", `${locale}.json`),
          `missing translation "${key}" required by page "${page}"`
        );
      }
    }
  }
}

if (!Array.isArray(index)) {
  report(indexFile, "expected an array of projects");
} else {
  const seenProjectIds = new Set();
  for (const [entryIndex, entry] of index.entries()) {
    if (!isObject(entry) || typeof entry.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/i.test(entry.id)) {
      report(indexFile, `projects[${entryIndex}].id must be a safe folder name`);
      continue;
    }
    if (seenProjectIds.has(entry.id)) {
      report(indexFile, `duplicate project id "${entry.id}"`);
      continue;
    }
    seenProjectIds.add(entry.id);

    for (const field of ["visible", "featured"]) {
      if (entry[field] !== undefined && typeof entry[field] !== "boolean") {
        report(indexFile, `projects[${entryIndex}].${field} must be a boolean`);
      }
    }
    if (entry.featured === true && entry.visible === false) {
      report(indexFile, `project "${entry.id}" cannot be featured while hidden`);
    }

    validateProject(entry.id, entry, serviceById, dictionaries);
  }
}

if (errors.length) {
  console.error(`Project data validation failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Project data validation passed (${index.length} projects, ${serviceById.size} services).`);
}
