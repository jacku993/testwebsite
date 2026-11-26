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

Site.t = function (key) {
  return Site.i18n?.dict?.[key] || Site.i18n?.fallback?.[key] || key;
};

Site.isTextVisible = function (key) {
  const hiddenTexts = Site.siteConfig?.contentVisibility?.hiddenTexts;
  return !Array.isArray(hiddenTexts) || !hiddenTexts.includes(key);
};

Site.applyContentVisibility = function (root = document) {
  const hiddenSections = Site.siteConfig?.contentVisibility?.hiddenSections;
  const hidden = new Set(Array.isArray(hiddenSections) ? hiddenSections : []);
  root.querySelectorAll("[data-site-section]").forEach(section => {
    section.hidden = hidden.has(section.dataset.siteSection);
  });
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