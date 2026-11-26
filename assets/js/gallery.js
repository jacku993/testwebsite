Site.renderGalleries = async function(project) {
  const root = document.getElementById('project-galleries');
  if (!root) return;
  const blocks = [];
  for (const galleryRef of project.galleries || []) {
    try {
      const base = `projects/${project.id}/${galleryRef.path.replace('/gallery.json','')}`;
      const gallery = await Site.getJSON(`projects/${project.id}/${galleryRef.path}`);
      const images = (gallery.images || []).map(img => ({
        thumb: `${base}/thumbs/${img.file}`,
        full: `${base}/full/${img.file}`,
        caption: Site.pick(img.caption),
        alt: Site.pick(img.alt) || Site.pick(img.caption) || Site.pick(gallery.title)
      }));
      const thumbs = images.map((img, index) => {
        const label = Site.t("gallery.openPhoto").replace("{index}", String(index + 1));
        return `
          <figure class="gallery-item">
            <button class="gallery-thumb" type="button" data-gallery-index="${blocks.length}" data-image-index="${index}" aria-label="${Site.escapeHTML(label)}">
              <img src="${Site.escapeHTML(img.thumb)}" alt="${Site.escapeHTML(img.alt)}" loading="lazy">
            </button>
            ${img.caption ? `<figcaption class="gallery-caption">${Site.escapeHTML(img.caption)}</figcaption>` : ""}
          </figure>
        `;
      }).join("");
      blocks.push({ title: Site.pick(gallery.title), description: Site.pick(gallery.description), images, html: `<section class="section gallery-section"><h2>${Site.escapeHTML(Site.pick(gallery.title))}</h2><p>${Site.escapeHTML(Site.pick(gallery.description))}</p><div class="gallery-grid">${thumbs}</div></section>` });
    } catch (error) { console.warn(error); }
  }
  Site.currentGalleries = blocks;
  root.innerHTML = blocks.map(b => b.html).join('') || `<p>${Site.escapeHTML(Site.t("project.galleryEmpty"))}</p>`;
  root.querySelectorAll(".gallery-thumb img").forEach(image => {
    image.addEventListener("error", function () {
      const button = image.parentElement;
      image.remove();
      const placeholder = document.createElement("span");
      placeholder.className = "gallery-placeholder";
      placeholder.textContent = Site.t("gallery.thumbnailPlaceholder");
      button.appendChild(placeholder);
    }, { once: true });
  });
  root.querySelectorAll('.gallery-thumb').forEach(btn => btn.addEventListener('click', () => {
    Site.openLightbox(Number(btn.dataset.galleryIndex), Number(btn.dataset.imageIndex));
  }));
};
