Site.loadProjectsIndex = async function (includeHidden = false) {
  try {
    const index = await Site.getJSON("data/projects-index.json");

    return index
      .filter(project => includeHidden || project.visible !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  } catch (error) {
    console.warn(error);
    return [];
  }
};

Site.loadProject = async function (id) {
  return Site.getJSON(`projects/${id}/project.json`);
};

Site.applyProjectGridMode = function (container, count) {
  if (!container) return;

  container.classList.remove(
    "project-grid--single",
    "project-grid--double",
    "project-grid--many"
  );

  if (count === 1) {
    container.classList.add("project-grid--single");
    return;
  }

  if (count === 2) {
    container.classList.add("project-grid--double");
    return;
  }

  if (count >= 3) {
    container.classList.add("project-grid--many");
  }
};

Site.getProjectCardStyle = function (key = "projectCardStyle") {
  const resolvedKey = key === "carouselCardStyle" && Site.siteConfig?.carouselCardStyle === undefined
    ? "projectCardStyle" : key;
  const configuredStyle = Site.siteConfig?.[resolvedKey];

  if (configuredStyle === undefined || configuredStyle === "card") {
    return "card";
  }

  if (configuredStyle === "image-overlay") {
    return "image-overlay";
  }

  console.warn(`Invalid ${resolvedKey}; using card.`);
  return "card";
};

Site.projectCard = function (project, meta = {}, displayMode = Site.getProjectCardStyle(), globalFields) {
  const card = project.card || {};
  const imageOnly = displayMode === "image-overlay";
  const cardHiddenFields = Array.isArray(card.hiddenFields) ? card.hiddenFields : [];
  if (imageOnly && card.imageHiddenFields !== undefined && !Array.isArray(card.imageHiddenFields)) {
    console.warn("Invalid imageHiddenFields; using card visibility.");
  }
  const projectHiddenFields = imageOnly && Array.isArray(card.imageHiddenFields)
    ? card.imageHiddenFields : cardHiddenFields;
  const configuredFields = Site.siteConfig?.[imageOnly ? "globalImageHiddenFields" : "globalCardHiddenFields"];
  const hiddenFields = globalFields ?? (Array.isArray(configuredFields) ? configuredFields : projectHiddenFields);
  const isCardFieldVisible = field => !hiddenFields.includes(field);
  const coverPath = `projects/${project.id}/${project.cover || "cover.webp"}`;
  const projectUrl = `realizacja.html?id=${encodeURIComponent(project.id)}`;
  const title = isCardFieldVisible("title")
    ? Site.pick(card.title) || Site.pick(project.title)
    : "";
  const summary = isCardFieldVisible("summary")
    ? Site.pick(card.summary) || Site.pick(project.summary)
    : "";
  const roleValue = card.role ?? project.role;
  const scopeValue = Array.isArray(card.scopeOfWork)
    ? card.scopeOfWork
    : project.scopeOfWork || [];

  const scope = isCardFieldVisible("scope") ? scopeValue
    .slice(0, 4)
    .map(function (item) {
      return `<li>${Site.escapeHTML(Site.pick(item))}</li>`;
    })
    .join("") : "";

  const typeLabel = isCardFieldVisible("type") && project.type
    ? `<span class="project-badge">${Site.escapeHTML(Site.t(`project.type.${project.type}`))}</span>`
    : "";
  const cardClass = imageOnly
    ? "project-card project-card--image-overlay"
    : "project-card";

  const role = isCardFieldVisible("role") && roleValue
    ? `
      <div class="project-role">
        ${Site.isTextVisible("project.role")
          ? `<span class="project-role-label">${Site.escapeHTML(Site.t("project.role"))}</span>`
          : ""}
        <span>${Site.escapeHTML(Site.pick(roleValue))}</span>
      </div>
    `
    : "";

  const scopeBlock = scope
    ? `
      <div class="project-scope">
        ${Site.isTextVisible("project.scope")
          ? `<span class="project-scope-label">${Site.escapeHTML(Site.t("project.scope"))}</span>`
          : ""}
        <ul class="scope-list">${scope}</ul>
      </div>
    `
    : "";
  const location = isCardFieldVisible("location") ? project.location : "";
  const year = isCardFieldVisible("year") ? project.year : "";
  const metaText = [location, year].filter(Boolean).map(Site.escapeHTML).join(" | ");
  const projectMeta = metaText ? `<div class="meta">${metaText}</div>` : "";
  const cardTopContent = [
    typeLabel,
    title ? `<h3>${Site.escapeHTML(title)}</h3>` : "",
    projectMeta
  ].join("");
  const cardTop = cardTopContent ? `<div class="project-card-top">${cardTopContent}</div>` : "";
  const summaryBlock = summary ? `<p>${Site.escapeHTML(summary)}</p>` : "";
  const projectAction = isCardFieldVisible("viewProject") && Site.isTextVisible("button.viewProject")
    ? `
      <div class="project-card-actions">
        <a class="button primary" href="${Site.escapeHTML(projectUrl)}">
          ${Site.escapeHTML(Site.t("button.viewProject"))}
        </a>
      </div>
    `
    : "";
  const cardContent = [cardTop, summaryBlock, role, scopeBlock, projectAction].join("");

  return `
    <article class="${cardClass}">
      <div class="project-cover"${imageOnly
        ? ` tabindex="0" role="group" aria-label="${Site.escapeHTML(title || Site.pick(project.title))}"`
        : ""}>
        <img
          src="${Site.escapeHTML(coverPath)}"
          alt="${Site.escapeHTML(Site.t("project.coverAlt"))}: ${Site.escapeHTML(Site.pick(project.title))}"
          loading="lazy"
        >
      </div>

      ${cardContent ? `<div class="project-card-content"${imageOnly ? ' tabindex="0"' : ""}>${cardContent}</div>` : ""}
    </article>
  `;
};

Site.attachProjectCoverFallbacks = function (container) {
  container.querySelectorAll(".project-cover img").forEach(image => {
    image.addEventListener("error", function () {
      const cover = image.parentElement;
      image.remove();
      cover.textContent = Site.t("project.coverPlaceholder");
    }, { once: true });
  });
};

Site.attachProjectCarousel = function (container) {
  const slides = Array.from(container.querySelectorAll(".project-carousel-slide"));
  const controls = container.querySelector(".project-carousel-controls");

  if (slides.length < 2 || !controls) {
    return;
  }

  const previous = controls.querySelector("[data-carousel-prev]");
  const next = controls.querySelector("[data-carousel-next]");
  const indicators = Array.from(controls.querySelectorAll("[data-carousel-slide]"));
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const configuredInterval = Site.siteConfig?.carouselIntervalSeconds;
  const validInterval = Number.isInteger(configuredInterval)
    && configuredInterval >= 1 && configuredInterval <= 3600;
  if (configuredInterval !== undefined && !validInterval) {
    console.warn("Invalid carouselIntervalSeconds; using 5 seconds.");
  }
  const intervalMs = (validInterval ? configuredInterval : 5) * 1000;
  let activeIndex = 0;
  let manuallyPaused = false;
  let pointerPaused = false;
  let focusPaused = false;

  function showSlide(index) {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === activeIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
      slide.inert = !active;
    });
    indicators.forEach((indicator, slideIndex) => {
      indicator.setAttribute("aria-current", String(slideIndex === activeIndex));
    });
  }

  previous.addEventListener("click", () => {
    manuallyPaused = true;
    showSlide(activeIndex - 1);
  });
  next.addEventListener("click", () => {
    manuallyPaused = true;
    showSlide(activeIndex + 1);
  });
  indicators.forEach((indicator, index) => {
    indicator.addEventListener("click", () => {
      manuallyPaused = true;
      showSlide(index);
    });
  });
  container.addEventListener("mouseenter", () => {
    pointerPaused = true;
  });
  container.addEventListener("mouseleave", () => {
    pointerPaused = false;
  });
  container.addEventListener("focusin", () => {
    focusPaused = true;
  });
  container.addEventListener("focusout", event => {
    if (!container.contains(event.relatedTarget)) {
      focusPaused = false;
    }
  });

  showSlide(0);
  window.setInterval(() => {
    if (!reduceMotion && !manuallyPaused && !pointerPaused && !focusPaused && !document.hidden) {
      showSlide(activeIndex + 1);
    }
  }, intervalMs);
};

Site.renderProjectsLists = async function () {
  const config = Site.siteConfig || {};
  for (const key of ["globalCardHiddenFields", "globalImageHiddenFields"]) {
    if (config[key] !== undefined && !Array.isArray(config[key])) {
      console.warn(`Invalid ${key}; using legacy project visibility.`);
    }
  }
  const needsLegacy = !Array.isArray(config.globalCardHiddenFields)
    || !Array.isArray(config.globalImageHiddenFields);
  const index = await Site.loadProjectsIndex(needsLegacy);
  const allProjects = [];

  for (const item of index) {
    try {
      allProjects.push({
        meta: item,
        data: await Site.loadProject(item.id)
      });
    } catch (error) {
      console.warn(error);
    }
  }
  const legacyCard = new Set();
  const legacyImage = new Set();
  const hiddenControls = config.contentVisibility?.homeHiddenControls;
  const oldControls = new Set(Array.isArray(hiddenControls) ? hiddenControls : []);
  if (needsLegacy) {
    for (const project of allProjects) {
      const card = project.data.card || {};
      const cardFields = Array.isArray(card.hiddenFields) ? card.hiddenFields : [];
      const imageFields = Array.isArray(card.imageHiddenFields) ? card.imageHiddenFields : cardFields;
      cardFields.forEach(field => legacyCard.add(field));
      imageFields.forEach(field => legacyImage.add(field));
      if (oldControls.has(`projects.card.${project.meta.id}`)) {
        legacyCard.add("viewProject");
        legacyImage.add("viewProject");
      }
    }
    if (oldControls.has("projects.card")) {
      legacyCard.add("viewProject");
      legacyImage.add("viewProject");
    }
  }
  const cardFields = Array.isArray(config.globalCardHiddenFields)
    ? config.globalCardHiddenFields : [...legacyCard];
  const imageFields = Array.isArray(config.globalImageHiddenFields)
    ? config.globalImageHiddenFields : [...legacyImage];
  const projects = allProjects.filter(project => project.meta.visible !== false);

  const list = document.getElementById("projects-list");

  if (list) {
    const displayMode = Site.getProjectCardStyle();
    Site.applyProjectGridMode(list, projects.length);

    list.innerHTML = projects.length
      ? projects.map(project => Site.projectCard(project.data, project.meta, displayMode,
        displayMode === "image-overlay" ? imageFields : cardFields)).join("")
      : `
        <div class="empty-state">
          <h2>${Site.escapeHTML(Site.t("projects.emptyTitle"))}</h2>
          <p>${Site.escapeHTML(Site.t("projects.emptyBody"))}</p>
          <a class="button primary" href="kontakt.html">${Site.escapeHTML(Site.t("button.contact"))}</a>
        </div>
      `;
    Site.attachProjectCoverFallbacks(list);
  }

  const featured = document.getElementById("featured-projects");

  if (featured) {
    const displayMode = Site.getProjectCardStyle("carouselCardStyle");
    const allProjectsLink = Site.isTextVisible("project.allProjects")
      ? `<a class="button primary project-carousel-all-link" href="realizacje.html" data-home-control="projects.all">
          ${Site.escapeHTML(Site.t("project.allProjects"))}
        </a>`
      : "";
    const highlighted = projects
      .filter(project => project.meta.featured)
      .sort((a, b) => (a.meta.featuredOrder || 0) - (b.meta.featuredOrder || 0));
    const items = highlighted.length ? highlighted : projects;

    const sectionTitle = featured.closest(".section")?.querySelector("h2");
    if (sectionTitle && projects.length && !highlighted.length) {
      sectionTitle.textContent = Site.t("home.allProjectsTitle");
    }

    const layout = Site.siteConfig?.homeProjectsLayout === undefined
      ? "carousel" : Site.siteConfig.homeProjectsLayout;
    if (!["carousel", "grid"].includes(layout)) {
      console.warn("Invalid homeProjectsLayout; using carousel.");
    }
    if (layout === "grid" && items.length) {
      const limit = Site.siteConfig?.homeProjectsLimit === undefined
        ? 0 : Site.siteConfig.homeProjectsLimit;
      const validLimit = Number.isInteger(limit) && limit >= 0 && limit <= 2147483647;
      if (!validLimit) {
        console.warn("Invalid homeProjectsLimit; showing all projects.");
      }
      const visibleItems = validLimit && limit > 0 ? items.slice(0, limit) : items;
      featured.className = "home-project-tiles";
      featured.innerHTML = `
        <div class="project-grid home-project-grid">
          ${visibleItems.map(project => Site.projectCard(project.data, project.meta, displayMode,
            displayMode === "image-overlay" ? imageFields : cardFields)).join("")}
        </div>
        ${allProjectsLink}
      `;
      featured.removeAttribute("role");
      featured.removeAttribute("aria-label");
      featured.removeAttribute("aria-roledescription");
      Site.attachProjectCoverFallbacks(featured);
      return;
    }

    featured.innerHTML = items.length
      ? `
        <div class="project-carousel-stage">
          <div class="project-carousel-track">
            ${items.map((project, index) => `
              <div class="project-carousel-slide${index === 0 ? " is-active" : ""}" role="group"
                aria-roledescription="${Site.escapeHTML(Site.t("carousel.slideRole"))}"
                aria-label="${Site.escapeHTML(Site.t("carousel.slideLabel")
                  .replace("{index}", String(index + 1))
                  .replace("{total}", String(items.length)))}"
                aria-hidden="${index !== 0}" ${index ? "inert" : ""}>
                ${Site.projectCard(project.data, project.meta, displayMode,
                  displayMode === "image-overlay" ? imageFields : cardFields)}
              </div>
            `).join("")}
          </div>
          ${
            items.length > 1
              ? `
                <div class="project-carousel-controls">
                  <button class="button secondary project-carousel-arrow" type="button" data-carousel-prev data-home-control="carousel.previous"
                    aria-label="${Site.escapeHTML(Site.t("carousel.previous"))}">&larr;</button>
                  <div class="project-carousel-indicators" role="group"
                    aria-label="${Site.escapeHTML(Site.t("carousel.indicators"))}">
                    ${items.map((project, index) => `
                      <button class="project-carousel-indicator" type="button"
                        data-carousel-slide data-home-control="carousel.indicator carousel.indicator.${Site.escapeHTML(project.meta.id)}" aria-current="${index === 0}"
                        aria-label="${Site.escapeHTML(Site.t("carousel.showSlide")
                          .replace("{index}", String(index + 1))
                          .replace("{total}", String(items.length)))}"></button>
                    `).join("")}
                  </div>
                  <button class="button secondary project-carousel-arrow" type="button" data-carousel-next data-home-control="carousel.next"
                    aria-label="${Site.escapeHTML(Site.t("carousel.next"))}">&rarr;</button>
                </div>
              </div>
              `
              : ""
          }
        </div>
        ${allProjectsLink}
      `
      : `
        <div class="empty-state">
          <h2>${Site.escapeHTML(Site.t("projects.featuredEmptyTitle"))}</h2>
          <p>${Site.escapeHTML(Site.t("projects.featuredEmptyBody"))}</p>
          ${allProjectsLink}
        </div>
      `;
    featured.className = items.length
      ? "project-grid project-grid--single project-carousel"
      : "project-grid";
    if (items.length) {
      featured.setAttribute("role", "region");
      featured.setAttribute("aria-label", Site.t("carousel.label"));
      featured.setAttribute("aria-roledescription", Site.t("carousel.role"));
    } else {
      featured.removeAttribute("role");
      featured.removeAttribute("aria-label");
      featured.removeAttribute("aria-roledescription");
    }
    if (items.length > 1) {
      Site.attachProjectCarousel(featured);
    }
    Site.attachProjectCoverFallbacks(featured);
  }
};