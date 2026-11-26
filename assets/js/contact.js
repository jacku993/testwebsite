Site.renderContactField = function(company, field, labelKey, value, content = value) {
  if (!Site.isTextVisible(`company.${field}`)) return "";
  const label = Site.isTextVisible(labelKey)
    ? `<strong>${Site.escapeHTML(Site.t(labelKey))}:</strong><br>`
    : "";
  return `<p>${label}${content}</p>`;
};

Site.renderContactFull = function(company) {
  return `
    <div class="detail-card">
      ${Site.isTextVisible("company.companyName")
        ? `<h2>${Site.escapeHTML(company.companyName || "")}</h2>`
        : ""}
      ${Site.renderContactField(
        company,
        "address",
        "contact.address",
        Site.escapeHTML(company.address || "")
      )}
      ${Site.renderContactField(
        company,
        "phone",
        "contact.phone",
        `<a href="tel:${Site.escapeHTML(company.phone || "")}">${Site.escapeHTML(company.phone || "")}</a>`
      )}
      ${Site.renderContactField(
        company,
        "email",
        "contact.email",
        `<a href="mailto:${Site.escapeHTML(company.email || "")}">${Site.escapeHTML(company.email || "")}</a>`
      )}
      ${Site.renderContactField(
        company,
        "officeHours",
        "contact.officeHours",
        Site.escapeHTML(Site.pick(company.officeHours))
      )}
    </div>`;
};

Site.renderContactSummary = function(company) {
  return `
    <div class="detail-card contact-summary">
      ${Site.renderContactField(
        company,
        "phone",
        "contact.phone",
        `<a href="tel:${Site.escapeHTML(company.phone || "")}">${Site.escapeHTML(company.phone || "")}</a>`
      )}
      ${Site.renderContactField(
        company,
        "email",
        "contact.email",
        `<a href="mailto:${Site.escapeHTML(company.email || "")}">${Site.escapeHTML(company.email || "")}</a>`
      )}
      ${Site.isTextVisible("button.contactPage")
        ? `<div class="contact-summary-actions">
            <a class="button primary" href="kontakt.html" data-home-control="contact.details">${Site.escapeHTML(Site.t("button.contactPage"))}</a>
          </div>`
        : ""}
    </div>`;
};

Site.renderFooterContact = function(company) {
  return `
    ${Site.renderContactField(
      company,
      "phone",
      "contact.phone",
      `<a href="tel:${Site.escapeHTML(company.phone || "")}">${Site.escapeHTML(company.phone || "")}</a>`
    )}
    ${Site.renderContactField(
      company,
      "email",
      "contact.email",
      `<a href="mailto:${Site.escapeHTML(company.email || "")}">${Site.escapeHTML(company.email || "")}</a>`
    )}`;
};

Site.renderFooterHours = function(company) {
  return Site.isTextVisible("company.officeHours")
    ? `<p>${Site.escapeHTML(Site.pick(company.officeHours))}</p>`
    : "";
};

Site.renderMap = function(company) {
  const embedUrl = Site.safeExternalUrl(company.mapEmbedUrl);
  const externalUrl = Site.safeExternalUrl(company.mapExternalUrl);

  if (embedUrl) {
    return `
      <iframe loading="lazy" src="${Site.escapeHTML(embedUrl)}" title="${Site.escapeHTML(Site.t('contact.mapTitle'))}"></iframe>
      ${externalUrl && Site.isTextVisible("button.openMap") ? `<div class="map-actions"><a class="button primary" href="${Site.escapeHTML(externalUrl)}" data-home-control="contact.map" target="_blank" rel="noopener noreferrer">${Site.escapeHTML(Site.t('button.openMap'))}</a></div>` : ''}
    `;
  }

  if (externalUrl && Site.isTextVisible("button.openMap")) {
    return `<div class="gallery-placeholder"><a class="button primary" href="${Site.escapeHTML(externalUrl)}" data-home-control="contact.map" target="_blank" rel="noopener noreferrer">${Site.escapeHTML(Site.t('button.openMap'))}</a></div>`;
  }

  return Site.isTextVisible("contact.mapPlaceholder")
    ? `<div class="gallery-placeholder">${Site.escapeHTML(Site.t('contact.mapPlaceholder'))}</div>`
    : "";
};

Site.loadContact = async function() {
  let company;

  try {
    company = await Site.getJSON('data/company.json');
  } catch(error) {
    console.warn(error);
    return;
  }

  const homeContact = document.getElementById('home-contact');
  if (homeContact) homeContact.innerHTML = Site.renderContactSummary(company);

  const fullContact = document.getElementById('contact-full');
  if (fullContact) fullContact.innerHTML = Site.renderContactFull(company);

  const footerContact = document.getElementById('footer-contact');
  if (footerContact) footerContact.innerHTML = Site.renderFooterContact(company);

  const footerHours = document.getElementById('footer-hours');
  if (footerHours) {
    footerHours.innerHTML = Site.renderFooterHours(company);
    footerHours.hidden = !Site.isTextVisible("company.officeHours")
      || !Site.pick(company.officeHours);
  }

  ['home-map', 'contact-map'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = Site.renderMap(company);
  });
};
