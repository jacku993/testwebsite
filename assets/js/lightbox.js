Site.currentGalleries = [];
Site.lightboxState = { galleryIndex: 0, imageIndex: 0 };
Site.lightboxPreviousFocus = null;
Site.lightboxPreviousOverflow = "";

Site.ensureLightbox = function () {
  if (document.querySelector(".lightbox")) return;

  const dialog = document.createElement("div");
  dialog.className = "lightbox";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", Site.t("lightbox.dialogLabel"));
  dialog.setAttribute("aria-hidden", "true");
  dialog.setAttribute("tabindex", "-1");
  dialog.innerHTML = `
    <div class="lightbox-top">
      <button class="lightbox-close" type="button" aria-label="${Site.escapeHTML(Site.t("lightbox.close"))}">&#215;</button>
    </div>
    <div class="lightbox-stage">
      <button class="lightbox-prev lightbox-side-control" type="button" aria-label="${Site.escapeHTML(Site.t("lightbox.previousPhoto"))}">&#8592;</button>
      <div class="lightbox-image-wrap"><img class="lightbox-image" alt=""></div>
      <button class="lightbox-next lightbox-side-control" type="button" aria-label="${Site.escapeHTML(Site.t("lightbox.nextPhoto"))}">&#8594;</button>
    </div>
    <div class="lightbox-mobile-controls">
      <button class="lightbox-prev-mobile" type="button" aria-label="${Site.escapeHTML(Site.t("lightbox.previousPhoto"))}">&#8592;</button>
      <button class="lightbox-next-mobile" type="button" aria-label="${Site.escapeHTML(Site.t("lightbox.nextPhoto"))}">&#8594;</button>
    </div>
    <div class="lightbox-bottom">
      <div class="lightbox-caption" aria-live="polite"></div>
      <div class="lightbox-thumbs"></div>
    </div>
  `;
  document.body.appendChild(dialog);

  dialog.querySelector(".lightbox-close").addEventListener("click", Site.closeLightbox);
  dialog.querySelector(".lightbox-prev").addEventListener("click", () => Site.moveLightbox(-1));
  dialog.querySelector(".lightbox-next").addEventListener("click", () => Site.moveLightbox(1));
  dialog.querySelector(".lightbox-prev-mobile").addEventListener("click", () => Site.moveLightbox(-1));
  dialog.querySelector(".lightbox-next-mobile").addEventListener("click", () => Site.moveLightbox(1));

  dialog.addEventListener("click", event => {
    if (event.target === dialog) Site.closeLightbox();
  });

  let startX = 0;
  dialog.addEventListener("touchstart", event => {
    startX = event.changedTouches[0].clientX;
  }, { passive: true });
  dialog.addEventListener("touchend", event => {
    const delta = event.changedTouches[0].clientX - startX;
    if (Math.abs(delta) > 50) Site.moveLightbox(delta > 0 ? -1 : 1);
  }, { passive: true });
};

Site.openLightbox = function (galleryIndex, imageIndex) {
  Site.ensureLightbox();
  const dialog = document.querySelector(".lightbox");
  Site.lightboxState = { galleryIndex, imageIndex };
  Site.lightboxPreviousFocus = document.activeElement;
  Site.lightboxPreviousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  dialog.setAttribute("aria-hidden", "false");
  dialog.classList.add("open");
  Site.renderLightbox();
  dialog.querySelector(".lightbox-close").focus();
};

Site.closeLightbox = function () {
  const dialog = document.querySelector(".lightbox");
  if (!dialog || !dialog.classList.contains("open")) return;

  dialog.classList.remove("open");
  dialog.setAttribute("aria-hidden", "true");
  document.body.style.overflow = Site.lightboxPreviousOverflow;
  if (Site.lightboxPreviousFocus?.isConnected) Site.lightboxPreviousFocus.focus();
  Site.lightboxPreviousFocus = null;
};

Site.moveLightbox = function (delta) {
  const gallery = Site.currentGalleries[Site.lightboxState.galleryIndex];
  if (!gallery || !gallery.images.length) return;

  const count = gallery.images.length;
  Site.lightboxState.imageIndex = (Site.lightboxState.imageIndex + delta + count) % count;
  Site.renderLightbox();
};

Site.renderLightbox = function () {
  const dialog = document.querySelector(".lightbox");
  const gallery = Site.currentGalleries[Site.lightboxState.galleryIndex];
  if (!dialog || !gallery) return;

  const keepThumbnailFocus = document.activeElement?.matches(".lightbox-thumb");
  const image = gallery.images[Site.lightboxState.imageIndex];
  dialog.querySelector(".lightbox-image").src = image.full;
  dialog.querySelector(".lightbox-image").alt = image.alt || "";

  const position = Site.t("lightbox.imagePosition")
    .replace("{current}", String(Site.lightboxState.imageIndex + 1))
    .replace("{total}", String(gallery.images.length));
  dialog.querySelector(".lightbox-caption").textContent = image.caption
    ? `${image.caption} — ${position}`
    : position;

  const goToPhoto = Site.t("lightbox.goToPhoto");
  dialog.querySelector(".lightbox-thumbs").innerHTML = gallery.images.map((item, index) => {
    const label = goToPhoto.replace("{index}", String(index + 1));
    return `
      <button class="lightbox-thumb ${index === Site.lightboxState.imageIndex ? "active" : ""}"
        type="button" data-index="${index}" aria-label="${Site.escapeHTML(label)}"
        ${index === Site.lightboxState.imageIndex ? 'aria-current="true"' : ""}>
        <img src="${Site.escapeHTML(item.thumb)}" alt="">
      </button>
    `;
  }).join("");

  dialog.querySelectorAll(".lightbox-thumb").forEach(button => {
    button.addEventListener("click", () => {
      Site.lightboxState.imageIndex = Number(button.dataset.index);
      Site.renderLightbox();
    });
  });
  if (keepThumbnailFocus) dialog.querySelector(".lightbox-thumb.active")?.focus();
};

document.addEventListener("keydown", event => {
  const dialog = document.querySelector(".lightbox.open");
  if (!dialog) return;

  if (event.key === "Escape") {
    event.preventDefault();
    Site.closeLightbox();
    return;
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    Site.moveLightbox(-1);
    return;
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    Site.moveLightbox(1);
    return;
  }
  if (event.key !== "Tab") return;

  const focusable = Array.from(dialog.querySelectorAll(
    'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
  )).filter(element => element.getClientRects().length > 0);
  if (!focusable.length) {
    event.preventDefault();
    dialog.focus();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!dialog.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
