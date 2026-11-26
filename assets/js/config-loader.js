window.Site = window.Site || {};

Site.getJSON = async function (path) {
  const response = await fetch(path, { cache: "no-cache" });

  if (!response.ok) {
    throw new Error(`Cannot load ${path}: ${response.status}`);
  }

  return response.json();
};

Site.getText = async function (path) {
  const response = await fetch(path, { cache: "no-cache" });

  if (!response.ok) {
    throw new Error(`Cannot load ${path}: ${response.status}`);
  }

  return response.text();
};

Site.currentLang = function () {
  return Site.activeLang || localStorage.getItem("site.lang") || "pl";
};

Site.pick = function (value, lang = Site.currentLang()) {
  if (value == null) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  return value[lang] || value[Site.defaultLang?.()] || value.pl || value.en || "";
};

Site.defaultTranslations = {
  "brand.name": "Firma Budowlana",
  "footer.note": "Portfolio wybranych projektów i zakresu prac.",
  "footer.navigation": "Nawigacja",
  "footer.contact": "Kontakt",
  "footer.hours": "Godziny pracy",
  "nav.home": "Strona główna",
  "nav.projects": "Portfolio",
  "nav.services": "Usługi",
  "nav.contact": "Kontakt",
  "home.eyebrow": "Budownictwo mieszkaniowe",
  "home.title": "Wybrane projekty i zakres prac wykonanych przez nasz zespół",
  "home.lead": "Prezentujemy portfolio projektów budowlanych w neutralny sposób, z jasno opisanym zakresem prac.",
  "home.heroPlaceholder": "Miejsce na zdjęcie główne",
  "home.aboutTitle": "O nas",
  "home.aboutSummary": "Poznaj naszą firmę.",
  "home.aboutDescription": "Tutaj możesz opisać swoją firmę.",
  "home.servicesTitle": "Usługi",
  "home.featuredProjectsTitle": "Wybrane projekty",
  "home.featuredProjectsIntro": "Każdy projekt pokazuje zakres prac wykonanych przez naszą firmę, bez przypisywania sobie pełnej realizacji inwestycji.",
  "home.allProjectsTitle": "Nasze realizacje",
  "home.contactTitle": "Kontakt",
  "button.viewProjects": "Zobacz portfolio",
  "button.allServices": "Wszystkie usługi",
  "button.contact": "Kontakt",
  "button.viewProject": "Zobacz projekt",
  "button.contactPage": "Pełne dane kontaktowe",
  "button.openMap": "Otwórz mapę",
  "projects.eyebrow": "Portfolio",
  "projects.title": "Wybrane projekty",
  "projects.lead": "Lista projektów z opisem roli oraz zakresu prac wykonanych przez naszą firmę.",
  "services.eyebrow": "Zakres działalności",
  "services.title": "Usługi",
  "services.lead": "Zakres usług można edytować w pliku data/services.json.",
  "contact.eyebrow": "Kontakt",
  "contact.title": "Skontaktuj się z nami",
  "contact.address": "Adres",
  "contact.phone": "Telefon",
  "contact.email": "E-mail",
  "contact.officeHours": "Godziny pracy",
  "contact.mapTitle": "Mapa dojazdu",
  "contact.mapPlaceholder": "Miejsce na mapę",
  "project.role": "Rola naszej firmy",
  "project.scope": "Zakres prac wykonanych przez naszą firmę",
  "project.services": "Powiązane usługi",
  "project.clientAttribution": "Prace w ramach tej realizacji wykonaliśmy dla klienta {client}.",
  "project.type.multi-family-building": "Budynek wielorodzinny",
  "project.coverAlt": "Okładka projektu",
  "project.coverPlaceholder": "Miejsce na zdjęcie okładkowe",
  "project.missingId": "Nie podano identyfikatora projektu.",
  "project.notFound": "Nie znaleziono projektu.",
  "project.backToPortfolio": "Wróć do portfolio",
  "project.navigation": "Nawigacja po realizacjach",
  "project.previous": "Poprzednia realizacja",
  "project.next": "Następna realizacja",
  "project.allProjects": "Wszystkie realizacje",
  "project.galleryEmpty": "Brak galerii dla tej realizacji.",
  "projects.emptyTitle": "Realizacje są w przygotowaniu",
  "projects.emptyBody": "Wkrótce pojawią się tutaj wybrane projekty wraz z zakresem prac.",
  "projects.featuredEmptyTitle": "Brak wyróżnionych realizacji",
  "projects.featuredEmptyBody": "Zobacz wszystkie realizacje w naszym portfolio.",
  "carousel.label": "Karuzela realizacji",
  "carousel.role": "karuzela",
  "carousel.slideRole": "slajd",
  "carousel.slideLabel": "Realizacja {index} z {total}",
  "carousel.indicators": "Wybór realizacji",
  "carousel.previous": "Poprzednia realizacja",
  "carousel.next": "Następna realizacja",
  "carousel.showSlide": "Pokaż realizację {index} z {total}",
  "gallery.openPhoto": "Otwórz zdjęcie {index}",
  "gallery.thumbnailPlaceholder": "Miniatura niedostępna",
  "lightbox.dialogLabel": "Podgląd zdjęcia",
  "lightbox.close": "Zamknij podgląd zdjęcia",
  "lightbox.previousPhoto": "Poprzednie zdjęcie",
  "lightbox.nextPhoto": "Następne zdjęcie",
  "lightbox.goToPhoto": "Przejdź do zdjęcia {index}",
  "lightbox.imagePosition": "Zdjęcie {current} z {total}",
  "settings.title": "Ustawienia",
  "settings.language": "Język",
  "settings.theme": "Motyw",
  "settings.themeLight": "Jasny",
  "settings.themeDark": "Ciemny",
  "settings.themeAuto": "Auto",
  "settings.fontSize": "Rozmiar tekstu",
  "settings.mobileHint": "Ustawienia dostępne są pod ikoną koła zębatego."
};

Site.t = function (key) {
  const translation = Site.i18n?.dict?.[key] || Site.i18n?.fallback?.[key]
    || Site.defaultTranslations[key];
  if (translation) return translation;
  console.warn(`Brak tłumaczenia: ${key}`);
  return key.startsWith("project.type.") ? "Realizacja" : "Brak tłumaczenia";
};

Site.isTextVisible = function (key) {
  const hiddenTexts = Site.siteConfig?.contentVisibility?.hiddenTexts;
  return !Array.isArray(hiddenTexts) || !hiddenTexts.includes(key);
};

Site.applyAboutAlignment = function (settings) {
  const grid = document.querySelector(".about-grid");
  if (!grid) return;
  const config = settings && typeof settings === "object" && !Array.isArray(settings) ? settings : {};
  if (settings !== undefined && config !== settings) {
    console.warn("Invalid homeAboutAlignment; using default alignment.");
  }
  let verticalEnabled = false;
  for (const [key, selector] of [["heading", ".about-heading"], ["description", ".about-description"]]) {
    const element = grid.querySelector(selector);
    if (!element) continue;
    const item = config[key] && typeof config[key] === "object" && !Array.isArray(config[key])
      ? config[key] : {};
    if (config[key] !== undefined && item !== config[key]) {
      console.warn(`Invalid homeAboutAlignment.${key}; using default alignment.`);
    }
    let horizontal = item.horizontal === undefined ? "left" : item.horizontal;
    let vertical = item.vertical === undefined ? "top" : item.vertical;
    if (!["left", "center", "right"].includes(horizontal)) {
      console.warn(`Invalid homeAboutAlignment.${key}.horizontal; using left.`);
      horizontal = "left";
    }
    if (!["top", "center", "bottom"].includes(vertical)) {
      console.warn(`Invalid homeAboutAlignment.${key}.vertical; using top.`);
      vertical = "top";
    }
    element.style.textAlign = horizontal;
    element.style.alignSelf = { top: "start", center: "center", bottom: "end" }[vertical];
    verticalEnabled ||= vertical !== "top";
  }
  if (verticalEnabled) grid.dataset.verticalAlignment = "enabled";
  else delete grid.dataset.verticalAlignment;
};

Site.applyContentVisibility = function (root = document) {
  const hiddenSections = Site.siteConfig?.contentVisibility?.hiddenSections;
  const hidden = new Set(Array.isArray(hiddenSections) ? hiddenSections : []);
  root.querySelectorAll("[data-site-section]").forEach(section => {
    section.hidden = hidden.has(section.dataset.siteSection);
  });
};

Site.applyHomeControlVisibility = function (root = document) {
  if (document.body.dataset.page !== "home") return;
  const configured = Site.siteConfig?.contentVisibility?.homeHiddenControls;
  const hidden = new Set(Array.isArray(configured) ? configured : []);
  root.querySelectorAll("[data-home-control]").forEach(control => {
    if (control.dataset.homeControl.split(/\s+/).some(key => hidden.has(key))) {
      control.hidden = true;
    }
  });
};

Site.applyBrand = function (config) {
  const brand = document.querySelector(".brand");
  const image = brand?.querySelector(".brand-logo");
  const text = brand?.querySelector('[data-i18n="brand.name"]');
  if (!brand || !image || !text) return;

  const mode = ["text", "logo", "both"].includes(config.brandDisplay)
    ? config.brandDisplay : "text";
  const path = config.brandLogo;
  const safePath = typeof path === "string" && path
    && path === path.trim() && !path.startsWith("/")
    && !/[\\:?#%\x00-\x1f]/.test(path)
    && path.split("/").every(part => part && part !== "." && part !== "..");
  const showLogo = mode !== "text" && safePath;
  const textAllowed = Site.isTextVisible("brand.name");
  text.hidden = !textAllowed || mode === "logo";
  image.hidden = !showLogo;
  image.alt = text.hidden ? text.textContent : "";
  brand.hidden = image.hidden && text.hidden;

  if (mode !== "text" && !safePath) {
    console.error("Logo w nagłówku wymaga poprawnej ścieżki do pliku.");
    text.hidden = !textAllowed;
    brand.hidden = text.hidden;
  } else if (showLogo) {
    image.addEventListener("error", () => {
      console.error(`Nie można wczytać logo: ${path}`);
      image.hidden = true;
      text.hidden = !textAllowed;
      brand.hidden = text.hidden;
    }, { once: true });
    image.src = path;
  }
};

Site.safeExternalUrl = function (value) {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  try {
    const input = value.trim();
    const normalized = input.startsWith("//")
      ? `https:${input}`
      : /^[a-z][a-z\d+.-]*:/i.test(input)
        ? input
        : `https://${input}`;
    const url = new URL(normalized);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.href;
    }
    throw new Error("Only HTTP and HTTPS URLs are allowed");
  } catch (error) {
    console.warn(`Invalid external URL: ${value}`, error);
    return "";
  }
};

Site.applySocialLinks = function (links) {
  if (links === undefined) return;
  if (!links || typeof links !== "object" || Array.isArray(links)) {
    console.warn("Invalid socialLinks configuration.");
    return;
  }
  document.querySelectorAll("[data-social]").forEach(link => {
    const value = links[link.dataset.social];
    if (value !== undefined && typeof value !== "string") {
      console.warn(`Invalid social link: ${link.dataset.social}`);
    }
    const url = Site.safeExternalUrl(value);
    link.hidden = !url;
    if (url) link.href = url;
  });
};

Site.escapeHTML = function (value) {
  return String(value ?? "").replace(/[&<>'"]/g, function (char) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      "\"": "&quot;"
    }[char];
  });
};

Site.mdToHTML = function (markdown) {
  if (!markdown) {
    return "";
  }

  const lines = markdown.split(/\r?\n/);
  const html = [];
  let listOpen = false;

  function closeListIfNeeded() {
    if (listOpen) {
      html.push("</ul>");
      listOpen = false;
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      closeListIfNeeded();
      continue;
    }

    if (line.startsWith("### ")) {
      closeListIfNeeded();
      html.push(`<h3>${Site.escapeHTML(line.slice(4))}</h3>`);
      continue;
    }

    if (line.startsWith("## ")) {
      closeListIfNeeded();
      html.push(`<h2>${Site.escapeHTML(line.slice(3))}</h2>`);
      continue;
    }

    if (line.startsWith("# ")) {
      closeListIfNeeded();
      html.push(`<h1>${Site.escapeHTML(line.slice(2))}</h1>`);
      continue;
    }

    if (line.startsWith("- ")) {
      if (!listOpen) {
        html.push("<ul>");
        listOpen = true;
      }

      html.push(`<li>${Site.escapeHTML(line.slice(2))}</li>`);
      continue;
    }

    closeListIfNeeded();
    html.push(`<p>${Site.escapeHTML(line)}</p>`);
  }

  closeListIfNeeded();

  return html.join("\n");
};