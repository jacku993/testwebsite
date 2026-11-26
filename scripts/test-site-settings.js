const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
function loadScript(context, name) {
  vm.runInContext(fs.readFileSync(path.join(root, "assets", "js", name), "utf8"), context);
}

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
      loadProject: async item => ({ id: item.id, title: item.id, card: {} }),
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
  context.Site.loadProject = async item => ({ id: item.id, title: item.id, card: {} });
  context.Site.applyProjectGridMode = () => {};
  context.Site.attachProjectCarousel = () => {};
  context.Site.attachProjectCoverFallbacks = () => {};

  await context.Site.renderProjectsLists();

  assert.match(featured.innerHTML, /class="project-carousel-stage"/);
  assert.match(featured.innerHTML, /data-carousel-prev/);
  assert.match(featured.innerHTML, /data-carousel-next/);
  assert.match(featured.innerHTML, /project-card--image-overlay/);
  assert.match(featured.innerHTML, /class="button primary project-carousel-all-link" href="realizacje\.html"/);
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
