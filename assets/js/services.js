Site.serviceTitleById = {};
Site.hiddenServiceTitles = new Set();
Site.loadServicesData = async function() {
  try {
    const services = await Site.getJSON('data/services.json');
    Site.hiddenServiceTitles = new Set(
      services
        .filter(service => Array.isArray(service.hiddenFields) && service.hiddenFields.includes("title"))
        .map(service => service.id)
    );
    Site.serviceTitleById = Object.fromEntries(
      services
        .filter(service => !Site.hiddenServiceTitles.has(service.id))
        .map(service => [service.id, Site.pick(service.title)])
    );
    return services.sort((a,b) => (a.order || 0) - (b.order || 0));
  } catch (error) { console.warn(error); return []; }
};
Site.serviceCard = function(service) {
  const hiddenFields = Array.isArray(service.hiddenFields) ? service.hiddenFields : [];
  const title = hiddenFields.includes("title")
    ? ""
    : `<h3>${Site.escapeHTML(Site.pick(service.title))}</h3>`;
  const description = hiddenFields.includes("description")
    ? ""
    : `<p>${Site.escapeHTML(Site.pick(service.description))}</p>`;
  return title || description ? `<article class="card">${title}${description}</article>` : "";
};
Site.renderServices = async function() {
  const services = await Site.loadServicesData();
  const pageList = document.getElementById('services-list');
  if (pageList) pageList.innerHTML = services.map(Site.serviceCard).join('');
  const homeList = document.getElementById('home-services');
  if (homeList) {
    const selection = Site.siteConfig?.homeServicesSelection === undefined
      ? "featured" : Site.siteConfig.homeServicesSelection;
    const limit = Site.siteConfig?.homeServicesLimit === undefined
      ? 3 : Site.siteConfig.homeServicesLimit;
    if (!["featured", "all"].includes(selection)) {
      console.warn("Invalid homeServicesSelection; using featured services.");
    }
    if (!Number.isInteger(limit) || limit < 0 || limit > 2147483647) {
      console.warn("Invalid homeServicesLimit; using 3 services.");
    }
    const selected = selection === "all" ? services : services.filter(service => service.featured);
    const effectiveLimit = Number.isInteger(limit) && limit >= 0 && limit <= 2147483647 ? limit : 3;
    homeList.innerHTML = (effectiveLimit === 0 ? selected : selected.slice(0, effectiveLimit))
      .map(Site.serviceCard).join('');
  }
};
