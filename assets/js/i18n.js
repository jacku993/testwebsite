Site.i18n = { dict: {} };
Site.supportedLanguages = [];
Site.enabledLanguages = function() {
  const languages = Site.siteConfig?.languages || [
    { code: "pl", name: "Polski" },
    { code: "en", name: "English" }
  ];
  const disabled = Site.siteConfig?.disabledLanguages;
  return languages.filter(language =>
    language.code === "pl" || !Array.isArray(disabled) || !disabled.includes(language.code)
  );
};
Site.defaultLang = function() {
  const enabled = Site.enabledLanguages();
  return enabled.find(item => item.code === Site.siteConfig?.defaultLanguage)?.code
    || enabled.find(item => item.code === "pl")?.code
    || enabled[0]?.code
    || "pl";
};
Site.supportedLanguagesForPage = async function() {
  const languages = Site.enabledLanguages();
  const codes = languages.map(language => language.code);
  const page = document.body.dataset.page || "home";
  let supported = Site.siteConfig?.pageLanguages?.[page];

  if (page === "project-detail") {
    const id = new URLSearchParams(location.search).get("id");
    if (id) {
      try {
        const project = await Site.getJSON(`projects/${encodeURIComponent(id)}/project.json`);
        supported = Array.isArray(project.languages)
          ? project.languages
          : codes.filter(code =>
              project.title?.[code]
              && project.summary?.[code]
              && project.description?.[code]
            );
      } catch (error) {
        console.warn("Could not determine translated languages for this project", error);
      }
    }
  }

  if (!Array.isArray(supported) || supported.length === 0) {
    supported = codes.filter(code => code === "pl" || code === "en");
  }
  const allowed = new Set(codes);
  return languages.filter(language => supported.includes(language.code) && allowed.has(language.code));
};
Site.loadI18n = async function() {
  Site.supportedLanguages = await Site.supportedLanguagesForPage();
  const supportedCodes = Site.supportedLanguages.map(language => language.code);
  const storedLanguage = localStorage.getItem("site.lang");
  const defaultLanguage = Site.defaultLang();
  const lang = supportedCodes.includes(storedLanguage)
    ? storedLanguage
    : supportedCodes.includes(defaultLanguage)
      ? defaultLanguage
      : supportedCodes[0] || defaultLanguage;
  Site.activeLang = lang;
  if (!storedLanguage) localStorage.setItem("site.lang", lang);

  try { Site.i18n.dict = await Site.getJSON(`data/i18n/${lang}.json`); }
  catch (error) { console.warn(error); Site.i18n.dict = {}; }
  const fallbackLanguage = "pl";
  try {
    Site.i18n.fallback = fallbackLanguage === lang
      ? Site.i18n.dict
      : await Site.getJSON(`data/i18n/${fallbackLanguage}.json`);
  } catch (error) {
    console.warn(error);
    Site.i18n.fallback = {};
  }
  document.querySelectorAll("[data-language-switcher]").forEach(switcher => {
    switcher.replaceChildren(...Site.supportedLanguages.map(language => {
      const button = document.createElement("button");
      button.className = "tool-button";
      button.type = "button";
      button.dataset.lang = language.code;
      button.dataset.homeControl = `settings.language.${language.code}`;
      button.textContent = language.code.toUpperCase();
      button.setAttribute("aria-label", language.name);
      button.title = language.name;
      return button;
    }));
  });
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.hidden = !Site.isTextVisible(key);
    const translation = Site.i18n.dict?.[key] || Site.i18n.fallback?.[key]
      || Site.defaultTranslations?.[key];
    if (translation) el.textContent = translation;
  });
};
Site.setLang = function(lang) {
  if (!Site.supportedLanguages.some(language => language.code === lang)) return;
  localStorage.setItem('site.lang', lang);
  Site.activeLang = lang;
  location.reload();
};
