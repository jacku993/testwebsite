Site.applyTheme = function() {
  const selected = localStorage.getItem('site.theme') || 'auto';
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effective = selected === 'auto' ? (prefersDark ? 'dark' : 'light') : selected;
  document.documentElement.setAttribute('data-theme', effective);

  const palette = Site.sitePalette?.[effective] || {};
  const colorNames = {
    bg: '--color-bg',
    text: '--color-text',
    muted: '--color-muted',
    card: '--color-card',
    'card-strong': '--color-card-strong',
    'section-alt': '--color-section-alt',
    border: '--color-border',
    chip: '--color-chip',
    accent: '--color-accent'
  };
  Object.entries(colorNames).forEach(([key, property]) => {
    const color = palette[key];
    if (typeof color === 'string' && /^#[\da-f]{6}$/i.test(color)) {
      document.documentElement.style.setProperty(property, color);
    } else {
      document.documentElement.style.removeProperty(property);
    }
  });
};

Site.applyFavicon = function(path) {
  if (typeof path !== 'string' || !path.trim() || path.startsWith('/') || path.includes('..')) {
    return;
  }
  let link = document.querySelector('link[rel~="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = path;
};

Site.resolveBackgroundImage = function(path) {
  if (typeof path !== 'string' || !path.trim()) {
    return;
  }

  const imagePath = path.trim();
  if (imagePath.startsWith('/') || imagePath.includes('\\') || imagePath.split('/').includes('..')) {
    console.warn('Invalid site background image path');
    return;
  }

  let imageUrl;
  try {
    imageUrl = new URL(imagePath, window.location.href);
  } catch (error) {
    console.warn('Invalid site background image path', error);
    return;
  }

  if (
    !['http:', 'https:'].includes(imageUrl.protocol)
    || imageUrl.origin !== window.location.origin
  ) {
    console.warn('Site background image must be a local website file');
    return;
  }

  return `url("${imageUrl.href}")`;
};

Site.applyBackgroundImage = function(path) {
  const property = '--site-background-image';
  document.documentElement.style.removeProperty(property);
  const image = Site.resolveBackgroundImage(path);
  if (image) document.documentElement.style.setProperty(property, image);
};

Site.applyHomeSectionBackgrounds = function(backgrounds) {
  const config = backgrounds && typeof backgrounds === 'object' && !Array.isArray(backgrounds)
    ? backgrounds : {};
  document.querySelectorAll('body[data-page="home"] main > section[data-site-section^="home."]')
    .forEach(section => {
      const property = '--section-background-image';
      section.style.removeProperty(property);
      const path = config[section.dataset.siteSection];
      if (path === undefined || path === '') return;
      if (
        typeof path !== 'string' || path !== path.trim()
        || /[\\:?#%"'\x00-\x1f]/.test(path)
        || path.split('/').some(part => !part || part === '.' || part === '..')
        || !/\.(jpe?g|png|webp)$/i.test(path)
      ) {
        console.warn('Invalid home section background image path');
        return;
      }
      const image = Site.resolveBackgroundImage(path);
      if (image) section.style.setProperty(property, image);
    });
};

Site.cycleTheme = function() {
  const order = ['auto', 'light', 'dark'];
  const current = localStorage.getItem('site.theme') || 'auto';
  const next = order[(order.indexOf(current) + 1) % order.length];
  localStorage.setItem('site.theme', next);
  Site.applyTheme();
};
