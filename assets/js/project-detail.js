Site.renderProjectDetail = async function () {
  const root = document.getElementById("project-detail");
  if (!root) return;

  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  if (!id) {
    root.innerHTML = `
      <div class="empty-state">
        <h2>${Site.escapeHTML(Site.t("project.missingId"))}</h2>
        <a class="button primary" href="realizacje.html">${Site.escapeHTML(Site.t("project.backToPortfolio"))}</a>
      </div>
    `;
    return;
  }

  let project;
  try {
    project = await Site.loadProject(id);
  } catch (error) {
    console.warn(error);
    root.innerHTML = `
      <div class="empty-state">
        <h2>${Site.escapeHTML(Site.t("project.notFound"))}</h2>
        <a class="button primary" href="realizacje.html">${Site.escapeHTML(Site.t("project.backToPortfolio"))}</a>
      </div>
    `;
    return;
  }

  const hiddenFields = new Set(
    Array.isArray(project.detailHiddenFields) ? project.detailHiddenFields : []
  );
  const isFieldVisible = field => !hiddenFields.has(field);

  let description = "";
  const descriptionFile = Site.pick(project.description);
  if (isFieldVisible("description") && descriptionFile) {
    try {
      description = Site.mdToHTML(await Site.getText(`projects/${id}/${descriptionFile}`));
    } catch (error) {
      console.warn(error);
    }
  }

  const scope = (isFieldVisible("scope") ? project.scopeOfWork || [] : [])
    .map(item => `<li>${Site.escapeHTML(Site.pick(item))}</li>`)
    .join("");
  const services = (isFieldVisible("services") ? project.services || [] : [])
    .filter(service => !Site.hiddenServiceTitles?.has(service))
    .map(service => `<li>${Site.escapeHTML(Site.serviceTitleById[service] || service)}</li>`)
    .join("");
  const type = isFieldVisible("type")
    ? `<p class="eyebrow">${Site.escapeHTML(Site.t(`project.type.${project.type}`))}</p>`
    : "";
  const title = isFieldVisible("title")
    ? `<h1>${Site.escapeHTML(Site.pick(project.title))}</h1>`
    : "";
  const summary = isFieldVisible("summary")
    ? `<p class="lead">${Site.escapeHTML(Site.pick(project.summary))}</p>`
    : "";
  const meta = [
    isFieldVisible("location") ? project.location : "",
    isFieldVisible("year") ? project.year : ""
  ].filter(Boolean).map(Site.escapeHTML).join(" | ");
  const roleText = isFieldVisible("role") ? Site.pick(project.role) : "";
  const role = roleText
    ? `<h2>${Site.escapeHTML(Site.t("project.role"))}</h2><p>${Site.escapeHTML(roleText)}</p>`
    : "";
  const disclosure = project.clientDisclosure || {};
  const clientName = disclosure.showClientName ? Site.pick(disclosure.clientName) : "";
  const clientWebsite = disclosure.showClientName
    ? Site.safeExternalUrl(disclosure.clientWebsite)
    : "";
  let clientAttribution = "";
  if (clientName) {
    const attribution = Site.t("project.clientAttribution");
    const [beforeClient, afterClient = ""] = attribution.split("{client}");
    const clientReference = clientWebsite
      ? `<a href="${Site.escapeHTML(clientWebsite)}" target="_blank" rel="noopener noreferrer">${Site.escapeHTML(clientName)}</a>`
      : Site.escapeHTML(clientName);
    clientAttribution = `<p class="project-client-attribution">${Site.escapeHTML(beforeClient)}${clientReference}${Site.escapeHTML(afterClient)}</p>`;
  }

  root.innerHTML = `
    <article class="detail-card">
      ${type}
      ${title}
      ${summary}
      ${meta ? `<p class="meta">${meta}</p>` : ""}
      ${role}
      ${scope ? `<h2>${Site.escapeHTML(Site.t("project.scope"))}</h2><ul class="scope-list">${scope}</ul>` : ""}
      ${services ? `<h2>${Site.escapeHTML(Site.t("project.services"))}</h2><ul>${services}</ul>` : ""}
      ${description ? `<div class="markdown-content">${description}</div>` : ""}
      ${clientAttribution}
    </article>
    <div id="project-galleries"></div>
    <nav id="project-nav" class="project-nav" aria-label="${Site.escapeHTML(Site.t("project.navigation"))}"></nav>
  `;

  if (isFieldVisible("galleries")) {
    await Site.renderGalleries(project);
  }
  await Site.renderProjectNav(id);
};

Site.renderProjectNav = async function (currentId) {
  const nav = document.getElementById("project-nav");
  if (!nav) return;

  const index = await Site.loadProjectsIndex();
  const position = index.findIndex(project => project.id === currentId);
  const allProjects = Site.isTextVisible("project.allProjects")
    ? `<a class="button primary" href="realizacje.html">${Site.escapeHTML(Site.t("project.allProjects"))}</a>`
    : "";
  if (position === -1) {
    nav.innerHTML = allProjects;
    return;
  }

  const previous = index[position - 1];
  const next = index[position + 1];
  nav.innerHTML = `
    ${previous ? `<a class="button secondary" href="realizacja.html?id=${encodeURIComponent(previous.id)}">${Site.escapeHTML(Site.t("project.previous"))}</a>` : '<span aria-hidden="true"></span>'}
    ${allProjects}
    ${next ? `<a class="button secondary" href="realizacja.html?id=${encodeURIComponent(next.id)}">${Site.escapeHTML(Site.t("project.next"))}</a>` : '<span aria-hidden="true"></span>'}
  `;
};
