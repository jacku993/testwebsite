# testwebsite
This project / repo is set for live review of the website for clients

## Project data validation

Before publishing project data, run:

```sh
node scripts/validate-projects.js
```

The validator checks project IDs and required localized content, service and project-type references, client website URLs, and the existence of description, cover, gallery, thumbnail, and full-size image files. It exits with a non-zero status and reports the affected file when it finds invalid data.

## Offline CMS

The PySide6 application can validate the website and convert referenced JPG/JPEG photos (gallery images, project covers, and the home hero) to WebP. Validation problems are listed with their file location and suggested corrections; when a problem maps to an editable project or page section, the report can open that editor directly. It provides a project list with direct visibility and featured toggles, separate card/project forms with live previews, an ordered multi-gallery editor with per-image ordering and captions, and separate editors for page content and appearance. Languages are registered globally in the CMS; each page and project then enables translations independently. Globally disabled languages remain editable wherever selected but are excluded from the public language switcher. A new locale starts with a copy of the default language's interface dictionary; page and project content must be translated separately. The local preview serves the selected source site over localhost. The selected source website is updated by project-management actions; deployment builds are created in the configured output folder as part of a remote deployment.

The CMS appearance editor can disable a registered language globally using `disabledLanguages` in `data/site-config.json`; page and project language selections are retained independently. Disabled languages and their saved content are not deleted. Polish must remain enabled for the site, each page and each project; new projects initially require Polish only. If only one language is available for the current page or project, its language switcher is hidden. Re-enabling a language requires completing its active page and project translations before deployment.

The main window lets you select the source, backup, and exact build-output folders. Before saving project or page changes, changing project visibility/featured state, or deleting a project, the CMS automatically snapshots the previous website state in the backup folder. The project list has most of the workspace, and its progress/error log can be hidden. FTP/SFTP checkout backs up the source before updating website files, while deployment first downloads the current remote site to a local backup. Remote-only files are not deleted by deployment. Passwords are held only in memory for the active CMS session; SFTP requires a trusted key in the system `known_hosts`. FTP is unencrypted and should only be used on a trusted network; recursive FTP transfers also require server-side MLSD support.

The optional `backgroundImage` value in `data/site-config.json` sets a relative path to the general site background. Homepage sections instead use `homeSectionBackgrounds`, mapping `home.hero`, `home.about`, `home.services`, `home.featuredProjects`, and `home.contact` to separate relative JPG, PNG, or WebP paths. A section without an image uses the current theme's background color, even when a general background is set; if the image fails to load, the color remains visible. The CMS home tab selects or clears these images, while the appearance tab controls the general background and theme colors.

The homepage editor groups settings by section and can hide individual homepage controls using `contentVisibility.homeHiddenControls`. These settings do not hide controls on other pages; shared feature and text-visibility settings still apply independently.

The header brand is configured in the CMS appearance editor using `brandDisplay`: `text` (default), `logo`, or `both`. `brandLogo` is the relative path of the selected PNG, WebP, or JPG, copied into the site's assets. Brand text is translated using `brand.name`; the footer is unchanged. If a logo cannot be loaded, the header falls back to the visible brand text and reports the error in the browser console.

The homepage project section can show a carousel (`homeProjectsLayout: "carousel"`, the default) or a grid (`"grid"`). Both use visible featured projects when any are selected, otherwise all visible projects. The grid displays at most three tiles per row, fewer on smaller screens; `homeProjectsLimit` limits the total number, with `0` (the default) meaning unlimited. The CMS home editor controls the layout and limit. For the carousel it also sets the interval from 1 to 3600 seconds (five seconds by default). Hovering or keyboard focus temporarily pauses it; using a previous/next arrow or slide indicator stops automatic rotation until the page is reloaded. Automatic rotation is disabled when reduced motion is enabled.

The homepage has an editable and hideable About section and a link to all services. `homeServicesSelection` selects `featured` services (the legacy default) or `all`; `homeServicesLimit` sets the maximum count, with `0` meaning unlimited and an absent value preserving the previous limit of three. These settings do not affect the full services page. The CMS controls both settings and can hide the all-projects button on the homepage and project-detail navigation.

The CMS home editor independently aligns the About heading/summary and description through `homeAboutAlignment.heading` and `homeAboutAlignment.description`. Each accepts `horizontal` (`left`, `center`, `right`) and `vertical` (`top`, `center`, `bottom`), defaulting to left/top. A non-top vertical setting gives the grid a 24em minimum height; alignment uses the space available and may not move text that fills its cell. Line breaks in the description and summary are preserved.

The interface has built-in Polish fallback text if translations cannot be loaded or a known key is missing. Loaded translations take precedence; a missing custom project type is labeled generically and logged to the browser console.

Set `projectCardStyle` and `carouselCardStyle` in `data/site-config.json` independently to `card` or `image-overlay` for the project list and homepage (carousel or grid). The `image-overlay` style shows each project cover as an image and reveals its card details on hover or keyboard focus. If `carouselCardStyle` is absent, the homepage inherits `projectCardStyle` for compatibility; the default is `card`. Both settings are available in the CMS appearance editor.

The CMS appearance editor controls the settings menu and its language, theme, and font-size switches, plus Facebook, LinkedIn, and Instagram links. Use full HTTP(S) URLs; an empty field hides that link. Older sites without a `socialLinks` configuration retain their existing footer links until these settings are saved.

The CMS can hide whole page sections and individual editable text fields without deleting their content. Project-card fields are shared globally; project details and service titles and descriptions can still be hidden individually. Visibility settings are stored in `data/site-config.json`, each `project.json`, and `data/services.json`.

The appearance editor sets `globalCardHiddenFields` and `globalImageHiddenFields` independently for the card and image-overlay styles across the homepage and project list. When either list is absent, its initial value is the union of the corresponding legacy project settings across all indexed projects, including hidden ones. Missing legacy `card.imageHiddenFields` inherits `card.hiddenFields`; previously hidden homepage card buttons also migrate to `viewProject` in both styles. Explicit empty lists show all fields. Saving the CMS settings persists the global choices without modifying the old project settings.

Hide removes a project from public listings. Delete removes it from the site index and moves its project files into a recoverable `.<SITE_ROOT_NAME>-offline-cms-trash` folder beside the selected site root.

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python -m pip install -r offline_cms\requirements.txt
.\.venv\Scripts\python offline_cms\main.py
```

Choose the website root as the source and a parent folder for the generated deployment version. The “Deployment na backend” action validates and builds the site in that folder before uploading it.
