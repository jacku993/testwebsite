const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
function loadScript(context, name) {
  vm.runInContext(fs.readFileSync(path.join(root, "assets", "js", name), "utf8"), context);
}

test("about blocks align independently and default to top left", () => {
  const heading = { style: {} };
  const description = { style: {} };
  const grid = {
    dataset: {},
    querySelector: selector => selector === ".about-heading" ? heading : description
  };
  const warnings = [];
  const context = vm.createContext({
    window: {}, document: { querySelector: () => grid },
    console: { warn: message => warnings.push(message) }
  });
  context.Site = context.window.Site = {};
  loadScript(context, "config-loader.js");
  context.Site.applyAboutAlignment();
  assert.equal(heading.style.textAlign, "left");
  assert.equal(heading.style.alignSelf, "start");
  assert.equal(description.style.alignSelf, "start");
  assert.equal(grid.dataset.verticalAlignment, undefined);
  for (const horizontal of ["left", "center", "right"]) {
    for (const [vertical, expected] of [["top", "start"], ["center", "center"], ["bottom", "end"]]) {
      context.Site.applyAboutAlignment({
        heading: { horizontal, vertical }, description: { horizontal: "right", vertical: "bottom" }
      });
      assert.equal(heading.style.textAlign, horizontal);
      assert.equal(heading.style.alignSelf, expected);
      assert.equal(description.style.textAlign, "right");
      assert.equal(description.style.alignSelf, "end");
      assert.equal(grid.dataset.verticalAlignment, "enabled");
    }
  }
  context.Site.applyAboutAlignment({ heading: { horizontal: null, vertical: "bad" } });
  assert.equal(heading.style.textAlign, "left");
  assert.equal(heading.style.alignSelf, "start");
  assert.equal(grid.dataset.verticalAlignment, undefined);
  assert.equal(warnings.length, 2);
});

test("language availability combines global, page and project selections", async () => {
  const project = { languages: ["pl"] };
  const context = vm.createContext({
    Site: {
      siteConfig: {
        defaultLanguage: "en",
        languages: [{ code: "pl", name: "Polski" }, { code: "en", name: "English" }],
        disabledLanguages: ["en"],
        pageLanguages: { home: ["pl", "en"] }
      },
      getJSON: async () => project
    },
    document: { body: { dataset: { page: "home" } } },
    location: { search: "?id=sample" },
    URLSearchParams
  });
  loadScript(context, "i18n.js");
  assert.deepEqual(Array.from(await context.Site.supportedLanguagesForPage(), item => item.code), ["pl"]);
  assert.equal(context.Site.defaultLang(), "pl");
  context.Site.siteConfig.disabledLanguages = [];
  assert.deepEqual(Array.from(await context.Site.supportedLanguagesForPage(), item => item.code), ["pl", "en"]);
  context.Site.siteConfig.pageLanguages.home = ["pl"];
  assert.deepEqual(Array.from(await context.Site.supportedLanguagesForPage(), item => item.code), ["pl"]);
  context.document.body.dataset.page = "project-detail";
  assert.deepEqual(Array.from(await context.Site.supportedLanguagesForPage(), item => item.code), ["pl"]);
  project.languages.push("en");
  assert.deepEqual(Array.from(await context.Site.supportedLanguagesForPage(), item => item.code), ["pl", "en"]);
});

test("header brand supports text, logo and both, including missing images", () => {
  const image = {
    hidden: true, alt: "", src: "",
    addEventListener: (event, handler) => { image.onError = handler; }
  };
  const text = { hidden: false, textContent: "Firma Budowlana" };
  const brand = {
    hidden: false,
    querySelector: selector => selector === ".brand-logo" ? image : text
  };
  const errors = [];
  const context = vm.createContext({
    window: {}, document: { querySelector: () => brand },
    console: { error: message => errors.push(message) }
  });
  context.Site = context.window.Site = {};
  loadScript(context, "config-loader.js");

  context.Site.applyBrand({});
  assert.equal(image.hidden, true);
  assert.equal(text.hidden, false);

  context.Site.applyBrand({ brandDisplay: "both", brandLogo: "assets/logo.png" });
  assert.equal(image.hidden, false);
  assert.equal(image.src, "assets/logo.png");
  assert.equal(image.alt, "");
  assert.equal(text.hidden, false);

  context.Site.applyBrand({ brandDisplay: "logo", brandLogo: "assets/logo.png" });
  assert.equal(text.hidden, true);
  assert.equal(image.alt, "Firma Budowlana");
  image.onError();
  assert.equal(image.hidden, true);
  assert.equal(text.hidden, false);

  context.Site.applyBrand({ brandDisplay: "logo", brandLogo: "../outside.png" });
  assert.equal(image.hidden, true);
  assert.equal(text.hidden, false);
  assert.equal(errors.length, 2);

  context.Site.siteConfig = { contentVisibility: { hiddenTexts: ["brand.name"] } };
  context.Site.applyBrand({ brandDisplay: "logo", brandLogo: "assets/logo.png" });
  assert.equal(brand.hidden, false);
  assert.equal(image.alt, "Firma Budowlana");
});

test("social links preserve old sites and hide empty or unsafe links", () => {
  const links = ["facebook", "linkedin", "instagram"].map(name => ({
    dataset: { social: name }, hidden: false, href: "#"
  }));
  const context = vm.createContext({
    window: {}, URL, console,
    document: { querySelectorAll: () => links }
  });
  context.Site = context.window.Site = {};
  loadScript(context, "config-loader.js");
  context.Site.applySocialLinks(undefined);
  assert.equal(links[0].href, "#");
  assert.equal(links[0].hidden, false);

  context.Site.applySocialLinks({
    facebook: "https://facebook.com/example",
    linkedin: "",
    instagram: "javascript:alert(1)"
  });
  assert.equal(links[0].href, "https://facebook.com/example");
  assert.equal(links[0].hidden, false);
  assert.equal(links[1].hidden, true);
  assert.equal(links[2].hidden, true);
});

test("homepage section backgrounds are independent and reject external paths", () => {
  const sections = ["home.hero", "home.about", "home.services"].map(key => {
    const values = {};
    return {
      dataset: { siteSection: key }, values,
      style: {
        setProperty: (name, value) => { values[name] = value; },
        removeProperty: name => { delete values[name]; }
      }
    };
  });
  const warnings = [];
  const context = vm.createContext({
    Site: {}, URL,
    document: { querySelectorAll: () => sections },
    window: { location: { href: "https://example.com/index.html", origin: "https://example.com" } },
    console: { warn: message => warnings.push(message) }
  });
  loadScript(context, "theme.js");
  context.Site.applyHomeSectionBackgrounds({
    "home.hero": "assets/images/hero.jpg",
    "home.about": "assets/images/about.png",
    "home.services": "https://evil.example/third-party.png"
  });
  assert.match(sections[0].values["--section-background-image"], /hero\.jpg/);
  assert.match(sections[1].values["--section-background-image"], /about\.png/);
  assert.equal(sections[2].values["--section-background-image"], undefined);
  assert.ok(warnings.length);
  context.Site.applyHomeSectionBackgrounds({});
  assert.equal(sections[0].values["--section-background-image"], undefined);
  assert.equal(sections[1].values["--section-background-image"], undefined);
});

test("homepage controls are independently hidden without affecting other pages", () => {
  const controls = [
    { dataset: { homeControl: "hero.portfolio" }, hidden: false },
    { dataset: { homeControl: "carousel.next" }, hidden: false },
    { dataset: { homeControl: "settings.theme.dark" }, hidden: false },
    { dataset: { homeControl: "carousel.indicator carousel.indicator.one" }, hidden: false },
    { dataset: { homeControl: "footer.social.facebook" }, hidden: true }
  ];
  const context = vm.createContext({
    window: {}, document: {
      body: { dataset: { page: "home" } },
      querySelectorAll: () => controls
    }
  });
  context.Site = context.window.Site = {};
  loadScript(context, "config-loader.js");
  context.Site.siteConfig = {
    contentVisibility: { homeHiddenControls: [
      "hero.portfolio", "carousel.next", "carousel.indicator.one"
    ] }
  };
  context.Site.applyHomeControlVisibility();
  assert.deepEqual(controls.map(control => control.hidden), [true, true, false, true, true]);
  controls.forEach(control => { control.hidden = false; });
  context.document.body.dataset.page = "services";
  context.Site.applyHomeControlVisibility();
  assert.ok(controls.every(control => !control.hidden));
});

test("carousel uses configured interval, preserves default and manual pause", () => {
  for (const [value, expected] of [[undefined, 5000], [8, 8000], [0, 5000]]) {
    const handlers = {};
    const previous = { addEventListener: (event, fn) => { handlers.previous = fn; } };
    const next = { addEventListener: (event, fn) => { handlers.next = fn; } };
    const indicators = [0, 1].map(() => ({
      addEventListener() {},
      setAttribute() {}
    }));
    const slides = [0, 1].map(() => ({
      classList: { toggle() {} },
      setAttribute() {},
      inert: false
    }));
    const controls = {
      querySelector: selector => selector === "[data-carousel-prev]" ? previous : next,
      querySelectorAll: () => indicators
    };
    const container = {
      querySelectorAll: () => slides,
      querySelector: () => controls,
      addEventListener() {},
      contains: () => false
    };
    let timer;
    let interval;
    const context = vm.createContext({
      Site: { siteConfig: { carouselIntervalSeconds: value } },
      window: {
        matchMedia: () => ({ matches: false }),
        setInterval: (fn, ms) => { timer = fn; interval = ms; }
      },
      document: { hidden: false },
      console
    });
    loadScript(context, "projects.js");
    context.Site.attachProjectCarousel(container);
    assert.equal(interval, expected);
    assert.equal(slides[0].inert, false);
    timer();
    assert.equal(slides[1].inert, false);
    handlers.previous();
    timer();
    assert.equal(slides[0].inert, false);
  }
});

test("project cards use the configured display style with a safe default", () => {
  const context = vm.createContext({
    Site: {
      siteConfig: {},
      escapeHTML: value => String(value),
      pick: value => value,
      t: key => key,
      isTextVisible: () => true
    },
    console
  });
  loadScript(context, "projects.js");

  const project = {
    id: "sample",
    title: "Sample",
    card: { title: "Sample card" }
  };
  assert.match(context.Site.projectCard(project), /class="project-card"/);
  assert.doesNotMatch(context.Site.projectCard(project), /project-card--image-overlay/);

  context.Site.siteConfig.projectCardStyle = "image-overlay";
  const imageCard = context.Site.projectCard(project);
  assert.match(imageCard, /project-card--image-overlay/);
  assert.match(imageCard, /tabindex="0" role="group"/);

  context.Site.siteConfig.projectCardStyle = "unknown";
  assert.equal(context.Site.getProjectCardStyle(), "card");
});

test("carousel and project list independently select their display styles", async () => {
  const list = { innerHTML: "", classList: { add() {}, remove() {} } };
  const featured = {
    innerHTML: "", closest: () => null, setAttribute() {}, removeAttribute() {}
  };
  const context = vm.createContext({
    Site: {
      siteConfig: {},
      escapeHTML: String,
      pick: value => value,
      t: key => key,
      isTextVisible: () => true
    },
    document: {
      getElementById: id => id === "projects-list" ? list : id === "featured-projects" ? featured : null
    },
    console
  });
  loadScript(context, "projects.js");
  context.Site.loadProjectsIndex = async () => [{ id: "one", featured: true }];
  context.Site.loadProject = async id => ({ id, title: id });
  context.Site.attachProjectCoverFallbacks = () => {};
  const isImage = html => html.includes("project-card--image-overlay");

  for (const [projectStyle, carouselStyle] of [
    ["card", "image-overlay"], ["image-overlay", "card"],
    ["card", "card"], ["image-overlay", "image-overlay"]
  ]) {
    context.Site.siteConfig = { projectCardStyle: projectStyle, carouselCardStyle: carouselStyle };
    await context.Site.renderProjectsLists();
    assert.equal(isImage(list.innerHTML), projectStyle === "image-overlay");
    assert.equal(isImage(featured.innerHTML), carouselStyle === "image-overlay");
  }
  context.Site.siteConfig = { projectCardStyle: "image-overlay" };
  await context.Site.renderProjectsLists();
  assert.equal(isImage(list.innerHTML), true);
  assert.equal(isImage(featured.innerHTML), true);
});

test("project cards omit each field disabled for that project", () => {
  const context = vm.createContext({
    Site: {
      siteConfig: {},
      escapeHTML: value => String(value),
      pick: value => value,
      t: key => key,
      isTextVisible: () => true
    },
    console
  });
  loadScript(context, "projects.js");

  const html = context.Site.projectCard({
    id: "sample",
    title: "Project title",
    summary: "Project summary",
    location: "Bialystok",
    year: "2025",
    type: "building",
    role: "Builder",
    scopeOfWork: ["Masonry"],
    card: {
      hiddenFields: [
        "type", "title", "location", "year", "summary", "role", "scope", "viewProject"
      ]
    }
  });

  assert.doesNotMatch(html, /project-badge|<h3>|class="meta"|project-role|project-scope|project-card-actions/);
});

test("card and image overlay have independent per-project field visibility", () => {
  const context = vm.createContext({
    Site: {
      siteConfig: {}, escapeHTML: String, pick: value => value,
      t: key => key, isTextVisible: () => true
    },
    console
  });
  loadScript(context, "projects.js");
  const project = {
    id: "sample", type: "building", title: "Title", summary: "Description",
    location: "Town", year: "2026", role: "Builder", scopeOfWork: ["Walls"],
    card: { hiddenFields: ["summary", "viewProject"], imageHiddenFields: ["title", "role"] }
  };
  const card = context.Site.projectCard(project, {}, "card");
  const image = context.Site.projectCard(project, {}, "image-overlay");
  assert.match(card, /<h3>Title<\/h3>/);
  assert.match(card, /Builder/);
  assert.doesNotMatch(card, /<p>Description<\/p>|project-card-actions/);
  assert.doesNotMatch(image, /<h3>|project-role/);
  assert.match(image, /<p>Description<\/p>|project-card-actions/);
  assert.match(image, /class="project-card-content" tabindex="0"/);

  delete project.card.imageHiddenFields;
  const legacyImage = context.Site.projectCard(project, {}, "image-overlay");
  assert.match(legacyImage, /<h3>Title<\/h3>/);
  assert.doesNotMatch(legacyImage, /<p>Description<\/p>|project-card-actions/);
  project.card.imageHiddenFields = [];
  assert.match(context.Site.projectCard(project, {}, "image-overlay"), /<p>Description<\/p>/);
  project.card.imageHiddenFields = ["type", "title", "location", "year", "summary", "role", "scope", "viewProject"];
  const hidden = context.Site.projectCard(project, {}, "image-overlay");
  assert.doesNotMatch(hidden, /project-badge|<h3>|class="meta"|project-role|project-scope|project-card-actions|project-card-content/);
});

test("global card fields use the union of legacy settings and override individual projects", async () => {
  const list = { innerHTML: "", classList: { add() {}, remove() {} } };
  const featured = { innerHTML: "", closest: () => null, setAttribute() {}, removeAttribute() {} };
  const context = vm.createContext({
    Site: {
      siteConfig: { homeProjectsLayout: "grid" }, escapeHTML: String, pick: value => value,
      t: key => key, isTextVisible: () => true
    },
    document: { getElementById: id => id === "projects-list" ? list : id === "featured-projects" ? featured : null },
    console
  });
  loadScript(context, "projects.js");
  context.Site.loadProjectsIndex = async includeHidden => {
    assert.equal(includeHidden, !Array.isArray(context.Site.siteConfig.globalCardHiddenFields)
      || !Array.isArray(context.Site.siteConfig.globalImageHiddenFields));
    return [
    { id: "one", featured: true }, { id: "two", featured: true }, { id: "hidden", visible: false }
    ];
  };
  context.Site.loadProject = async id => ({
    id, title: `Title ${id}`, summary: `Description ${id}`, role: `Role ${id}`,
    card: id === "one" ? { hiddenFields: ["summary"], imageHiddenFields: ["role"] }
      : id === "hidden" ? { hiddenFields: ["title"] } : {}
  });
  context.Site.attachProjectCoverFallbacks = () => {};
  await context.Site.renderProjectsLists();
  assert.doesNotMatch(list.innerHTML, /<h3>Title|<p>Description/);
  assert.doesNotMatch(featured.innerHTML, /<h3>Title|<p>Description/);
  context.Site.siteConfig = {
    homeProjectsLayout: "grid", globalCardHiddenFields: [],
    contentVisibility: { homeHiddenControls: ["projects.card.hidden"] }
  };
  await context.Site.renderProjectsLists();
  assert.match(list.innerHTML, /<h3>Title one<\/h3>/);
  assert.match(list.innerHTML, /project-card-actions/);
  context.Site.siteConfig.carouselCardStyle = "image-overlay";
  await context.Site.renderProjectsLists();
  assert.doesNotMatch(featured.innerHTML, /project-card-actions/);
  context.Site.siteConfig = {
    homeProjectsLayout: "grid", projectCardStyle: "card", carouselCardStyle: "image-overlay",
    globalCardHiddenFields: [], globalImageHiddenFields: ["role"]
  };
  await context.Site.renderProjectsLists();
  assert.match(list.innerHTML, /Title one/);
  assert.match(list.innerHTML, /Description one/);
  assert.match(featured.innerHTML, /Title one/);
  assert.doesNotMatch(featured.innerHTML, /Role one|Role two/);
  assert.doesNotMatch(list.innerHTML, /projects\.card\.one/);
  assert.doesNotMatch(featured.innerHTML, /projects\.card\.one/);
});

test("project index includes hidden entries only when requested", async () => {
  const context = vm.createContext({ Site: {}, console });
  loadScript(context, "projects.js");
  context.Site.getJSON = async () => [
    { id: "visible", order: 2 }, { id: "hidden", visible: false, order: 1 }
  ];
  assert.deepEqual(Array.from(await context.Site.loadProjectsIndex(), item => item.id), ["visible"]);
  assert.deepEqual(Array.from(await context.Site.loadProjectsIndex(true), item => item.id), ["hidden", "visible"]);
});

test("content visibility hides selected page sections and texts", () => {
  const sections = [
    { dataset: { siteSection: "home.hero" }, hidden: false },
    { dataset: { siteSection: "home.services" }, hidden: false }
  ];
  const window = {};
  const document = { querySelectorAll: () => sections };
  const context = vm.createContext({ window, document });
  context.Site = context.window.Site = {};
  loadScript(context, "config-loader.js");
  context.Site.siteConfig = {
    contentVisibility: {
      hiddenSections: ["home.hero"],
      hiddenTexts: ["home.title"]
    }
  };

  context.Site.applyContentVisibility(document);
  assert.equal(sections[0].hidden, true);
  assert.equal(sections[1].hidden, false);
  assert.equal(context.Site.isTextVisible("home.title"), false);
  assert.equal(context.Site.isTextVisible("home.lead"), true);
});

test("translated page text follows content visibility settings", async () => {
  const hiddenTexts = new Set(["home.title"]);
  const textElements = [
    { getAttribute: () => "home.title", hidden: false, textContent: "Old title" },
    { getAttribute: () => "home.lead", hidden: true, textContent: "Old lead" }
  ];
  const context = vm.createContext({
    Site: {
      siteConfig: {},
      supportedLanguagesForPage: async () => [{ code: "pl", name: "Polski" }],
      defaultLang: () => "pl",
      isTextVisible: key => !hiddenTexts.has(key),
      getJSON: async () => ({
        "home.title": "Tytuł",
        "home.lead": "Opis"
      })
    },
    document: {
      body: { dataset: { page: "home" } },
      documentElement: {},
      querySelectorAll: selector => selector === "[data-i18n]" ? textElements : []
    },
    localStorage: {
      getItem: () => null,
      setItem() {}
    }
  });
  loadScript(context, "i18n.js");

  await context.Site.loadI18n();

  assert.equal(textElements[0].hidden, true);
  assert.equal(textElements[0].textContent, "Tytuł");
  assert.equal(textElements[1].hidden, false);
  assert.equal(textElements[1].textContent, "Opis");
});

test("service card title and description visibility are independent", () => {
  const context = vm.createContext({
    Site: {
      escapeHTML: value => String(value),
      pick: value => value
    }
  });
  loadScript(context, "services.js");

  const card = context.Site.serviceCard({
    title: "Masonry",
    description: "Wall construction",
    hiddenFields: ["title"]
  });
  assert.doesNotMatch(card, /<h3>/);
  assert.match(card, /Wall construction/);
  assert.equal(context.Site.serviceCard({ hiddenFields: ["title", "description"] }), "");
});

test("homepage services support all services, optional limits and the legacy default", async () => {
  const home = { innerHTML: "" };
  const list = { innerHTML: "" };
  const services = Array.from({ length: 25 }, (_, index) => ({
    id: String(index), title: `Service ${index}`, description: "", featured: index < 5
  }));
  const context = vm.createContext({
    Site: {
      siteConfig: {},
      getJSON: async () => services,
      escapeHTML: String,
      pick: value => value
    },
    document: { getElementById: id => id === "home-services" ? home : list },
    console
  });
  loadScript(context, "services.js");
  const count = html => (html.match(/<article /g) || []).length;

  await context.Site.renderServices();
  assert.equal(count(home.innerHTML), 3);
  assert.equal(count(list.innerHTML), 25);
  context.Site.siteConfig = { homeServicesSelection: "all", homeServicesLimit: 0 };
  await context.Site.renderServices();
  assert.equal(count(home.innerHTML), 25);
  context.Site.siteConfig.homeServicesLimit = 12;
  await context.Site.renderServices();
  assert.equal(count(home.innerHTML), 12);
  context.Site.siteConfig = { homeServicesSelection: "featured", homeServicesLimit: 0 };
  await context.Site.renderServices();
  assert.equal(count(home.innerHTML), 5);
  assert.equal(count(list.innerHTML), 25);
});

test("Polish built-in translations work when both dictionaries fail and preserve overrides", async () => {
  const warnings = [];
  const elements = [
    { getAttribute: () => "home.aboutTitle", textContent: "old" },
    { getAttribute: () => "unknown.static", textContent: "Existing HTML" }
  ];
  const context = vm.createContext({
    window: {},
    console: { warn: message => warnings.push(message) },
    document: {
      body: { dataset: { page: "home" } }, documentElement: {},
      querySelectorAll: selector => selector === "[data-i18n]" ? elements : []
    },
    localStorage: { getItem: () => "en", setItem() {} }
  });
  context.Site = context.window.Site = {};
  loadScript(context, "config-loader.js");
  loadScript(context, "i18n.js");
  context.Site.siteConfig = { defaultLanguage: "en" };
  context.Site.getJSON = async () => { throw new Error("unavailable"); };
  await context.Site.loadI18n();
  assert.equal(elements[0].textContent, "O nas");
  assert.equal(elements[1].textContent, "Existing HTML");
  assert.equal(context.Site.t("carousel.slideLabel").replace("{index}", "2").replace("{total}", "25"), "Realizacja 2 z 25");
  assert.equal(context.Site.t("project.clientAttribution").replace("{client}", "ABC"), "Prace w ramach tej realizacji wykonaliśmy dla klienta ABC.");
  assert.equal(context.Site.t("project.type.custom"), "Realizacja");
  assert.ok(warnings.length >= 3);

  context.Site.getJSON = async path => path.includes("en.json")
    ? { "home.aboutTitle": "Custom English" }
    : { "home.aboutTitle": "Własny polski", "carousel.label": "Własna karuzela" };
  await context.Site.loadI18n();
  assert.equal(elements[0].textContent, "Custom English");
  assert.equal(context.Site.t("carousel.label"), "Własna karuzela");
  assert.equal(context.Site.t("carousel.next"), "Następna realizacja");

  const polish = JSON.parse(fs.readFileSync(path.join(root, "data", "i18n", "pl.json"), "utf8"));
  for (const key of Object.keys(polish)) {
    assert.ok(context.Site.defaultTranslations[key], `Missing built-in fallback: ${key}`);
  }
  const sources = [
    ...fs.readdirSync(root).filter(name => name.endsWith(".html")).map(name => path.join(root, name)),
    ...fs.readdirSync(path.join(root, "assets", "js"))
      .filter(name => name.endsWith(".js")).map(name => path.join(root, "assets", "js", name))
  ];
  for (const source of sources) {
    const content = fs.readFileSync(source, "utf8");
    for (const match of content.matchAll(/(?:data-i18n=["']|Site\.t\(["'])([^"']+)/g)) {
      assert.ok(context.Site.defaultTranslations[match[1]], `Missing fallback for ${match[1]} in ${source}`);
    }
  }
});

test("contact fields and labels can be hidden without deleting their values", () => {
  const hidden = new Set(["company.phone", "contact.email", "button.contactPage"]);
  const context = vm.createContext({
    Site: {
      escapeHTML: value => String(value),
      pick: value => value,
      t: key => key,
      isTextVisible: key => !hidden.has(key)
    }
  });
  loadScript(context, "contact.js");

  const html = context.Site.renderContactSummary({
    phone: "555-0100",
    email: "hello@example.com"
  });

  assert.doesNotMatch(html, /555-0100|contactPage/);
  assert.match(html, /hello@example\.com/);
  assert.doesNotMatch(html, /contact\.email/);
});

test("featured carousel places arrows over the stage and links to all projects", async () => {
  const featured = {
    innerHTML: "",
    closest: () => ({ querySelector: () => null }),
    setAttribute() {},
    removeAttribute() {}
  };
  const context = vm.createContext({
    Site: {
      siteConfig: { projectCardStyle: "image-overlay" },
      escapeHTML: value => String(value),
      pick: value => value,
      t: key => key,
      isTextVisible: () => true,
      loadProjectsIndex: async () => [
        { id: "one", visible: true, featured: true },
        { id: "two", visible: true, featured: true }
      ],
      loadProject: async id => ({ id, title: id, card: {} }),
      applyProjectGridMode() {},
      attachProjectCarousel() {},
      attachProjectCoverFallbacks() {}
    },
    document: {
      getElementById: id => id === "featured-projects" ? featured : null
    },
    console
  });
  loadScript(context, "projects.js");
  context.Site.loadProjectsIndex = async () => [
    { id: "one", visible: true, featured: true },
    { id: "two", visible: true, featured: true }
  ];
  context.Site.loadProject = async id => ({ id, title: id, card: {} });
  context.Site.applyProjectGridMode = () => {};
  context.Site.attachProjectCarousel = () => {};
  context.Site.attachProjectCoverFallbacks = () => {};

  await context.Site.renderProjectsLists();

  assert.match(featured.innerHTML, /class="project-carousel-stage"/);
  assert.match(featured.innerHTML, /data-carousel-prev/);
  assert.match(featured.innerHTML, /data-carousel-next/);
  assert.match(featured.innerHTML, /data-home-control="carousel\.indicator carousel\.indicator\.one"/);
  assert.match(featured.innerHTML, /href="realizacja\.html\?id=one"/);
  assert.match(featured.innerHTML, /project-card--image-overlay/);
  assert.match(featured.innerHTML, /class="button primary project-carousel-all-link" href="realizacje\.html"/);
});

test("homepage grid limits featured projects without affecting carousel or project list", async () => {
  const attributes = {};
  const featured = {
    innerHTML: "", closest: () => null,
    setAttribute: (name, value) => { attributes[name] = value; },
    removeAttribute: name => { delete attributes[name]; }
  };
  const list = { innerHTML: "", classList: { add() {}, remove() {} } };
  let items = Array.from({ length: 7 }, (_, index) => ({
    id: `project-${index}`, featured: index < 5, featuredOrder: 5 - index
  }));
  let showLink = true;
  const context = vm.createContext({
    Site: {
      siteConfig: {},
      escapeHTML: String, pick: value => value, t: key => key,
      isTextVisible: () => showLink
    },
    document: {
      getElementById: id => id === "featured-projects" ? featured : id === "projects-list" ? list : null
    },
    console
  });
  loadScript(context, "projects.js");
  context.Site.loadProjectsIndex = async () => items;
  context.Site.loadProject = async id => ({ id, title: id });
  context.Site.attachProjectCoverFallbacks = () => {};
  context.Site.attachProjectCarousel = () => {};
  const count = html => (html.match(/<article /g) || []).length;

  context.Site.siteConfig = { homeProjectsLayout: "grid", homeProjectsLimit: 2, carouselCardStyle: "image-overlay" };
  await context.Site.renderProjectsLists();
  assert.equal(count(featured.innerHTML), 2);
  assert.equal(count(list.innerHTML), 7);
  assert.match(featured.innerHTML, /project-4/);
  assert.match(featured.innerHTML, /project-3/);
  assert.match(featured.innerHTML, /href="realizacja\.html\?id=project-4"/);
  assert.doesNotMatch(list.innerHTML, /data-home-control=/);
  assert.doesNotMatch(featured.innerHTML, /project-0|data-carousel-prev/);
  assert.match(featured.innerHTML, /project-card--image-overlay/);
  assert.match(featured.innerHTML, /href="realizacje\.html"/);
  assert.equal(attributes["aria-roledescription"], undefined);

  context.Site.siteConfig.homeProjectsLimit = 0;
  showLink = false;
  await context.Site.renderProjectsLists();
  assert.equal(count(featured.innerHTML), 5);
  assert.doesNotMatch(featured.innerHTML, /href="realizacje\.html"/);
  items = items.map(item => ({ ...item, featured: false }));
  await context.Site.renderProjectsLists();
  assert.equal(count(featured.innerHTML), 7);

  context.Site.siteConfig = { homeProjectsLayout: "carousel", homeProjectsLimit: 2 };
  await context.Site.renderProjectsLists();
  assert.equal(count(featured.innerHTML), 7);
  assert.equal(attributes["aria-roledescription"], "carousel.role");
  assert.match(featured.innerHTML, /data-carousel-prev/);

  items = [];
  context.Site.siteConfig.homeProjectsLayout = "grid";
  await context.Site.renderProjectsLists();
  assert.match(featured.innerHTML, /projects.featuredEmptyTitle/);
  assert.equal(attributes["aria-roledescription"], undefined);
});

test("all-projects button can be hidden in carousel, empty state and project navigation", async () => {
  const featured = {
    innerHTML: "", closest: () => null, setAttribute() {}, removeAttribute() {}
  };
  const nav = { innerHTML: "" };
  let visible = true;
  const context = vm.createContext({
    Site: {
      siteConfig: {},
      escapeHTML: String,
      pick: value => value,
      t: key => key,
      isTextVisible: key => key !== "project.allProjects" || visible
    },
    document: {
      getElementById: id => id === "featured-projects" ? featured : id === "project-nav" ? nav : null
    },
    console
  });
  loadScript(context, "projects.js");
  loadScript(context, "project-detail.js");
  context.Site.attachProjectCoverFallbacks = () => {};
  context.Site.loadProject = async id => ({ id, title: id });
  for (const items of [[], [{ id: "one", featured: true }]]) {
    context.Site.loadProjectsIndex = async () => items;
    for (visible of [true, false]) {
      await context.Site.renderProjectsLists();
      assert.equal(featured.innerHTML.includes('href="realizacje.html"'), visible);
      await context.Site.renderProjectNav("one");
      assert.equal(nav.innerHTML.includes('href="realizacje.html"'), visible);
    }
  }
});

test("project detail respects its independent hidden fields", async () => {
  const detail = { innerHTML: "" };
  let descriptionRequests = 0;
  let galleryRequests = 0;
  const project = {
    id: "sample",
    type: "building",
    title: "Hidden title",
    summary: "Visible summary",
    location: "Hidden location",
    year: "2025",
    role: "Visible role",
    scopeOfWork: ["Hidden scope"],
    services: ["hidden-service"],
    description: "description.md",
    detailHiddenFields: [
      "title",
      "location",
      "scope",
      "services",
      "description",
      "galleries"
    ],
    clientDisclosure: {
      showClientName: true,
      clientName: "Visible client",
      clientWebsite: ""
    }
  };
  const context = vm.createContext({
    URLSearchParams,
    location: { search: "?id=sample" },
    document: {
      getElementById: id => id === "project-detail" ? detail : null
    },
    Site: {
      loadProject: async () => project,
      escapeHTML: value => String(value),
      pick: value => value,
      t: key => key,
      safeExternalUrl: () => "",
      getText: async () => {
        descriptionRequests += 1;
        return "Hidden description";
      },
      mdToHTML: value => value,
      hiddenServiceTitles: new Set(),
      serviceTitleById: {},
      renderGalleries: async () => {
        galleryRequests += 1;
      },
      renderProjectNav: async () => {}
    },
    console
  });
  loadScript(context, "project-detail.js");

  await context.Site.renderProjectDetail();

  assert.doesNotMatch(detail.innerHTML, /Hidden title|Hidden location|Hidden scope|hidden-service/);
  assert.doesNotMatch(detail.innerHTML, /Hidden description/);
  assert.match(detail.innerHTML, /Visible summary|Visible role|Visible client|2025/);
  assert.equal(descriptionRequests, 0);
  assert.equal(galleryRequests, 0);
});
