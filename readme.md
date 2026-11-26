# testwebsite
This project / repo is set for live review of the website for clients

## Project data validation

Before publishing project data, run:

```sh
node scripts/validate-projects.js
```

The validator checks project IDs and required localized content, service and project-type references, client website URLs, and the existence of description, cover, gallery, thumbnail, and full-size image files. It exits with a non-zero status and reports the affected file when it finds invalid data.

## Offline CMS

The PySide6 application can validate the website and convert referenced JPG/JPEG photos (gallery images, project covers, and the home hero) to WebP. Validation problems are listed with their file location and suggested corrections; when a problem maps to an editable project or page section, the report can open that editor directly. It provides a project list with direct visibility and featured toggles, separate card/project forms with live previews, an ordered multi-gallery editor with per-image ordering and captions, and separate editors for page content and appearance. Languages are registered globally in the CMS; each page and project then enables translations independently. Only enabled languages appear in that page's editor and public language switcher. A new locale starts with a copy of the default language's interface dictionary; page and project content must be translated separately. The local preview serves the selected source site over localhost. The selected source website is updated by project-management actions; deployment builds are created in the configured output folder as part of a remote deployment.

The main window lets you select the source, backup, and exact build-output folders. Before saving project or page changes, changing project visibility/featured state, or deleting a project, the CMS automatically snapshots the previous website state in the backup folder. The project list has most of the workspace, and its progress/error log can be hidden. FTP/SFTP checkout backs up the source before updating website files, while deployment first downloads the current remote site to a local backup. Remote-only files are not deleted by deployment. Passwords are held only in memory for the active CMS session; SFTP requires a trusted key in the system `known_hosts`. FTP is unencrypted and should only be used on a trusted network; recursive FTP transfers also require server-side MLSD support.

The optional `backgroundImage` value in `data/site-config.json` sets a relative path to a site-wide background image (for example, `assets/images/background.jpg`). Leave it empty to use the current light/dark theme background color. The CMS appearance editor can select or clear the background image and edit both fallback colors in the palette.

The homepage project carousel shows featured, visible projects when any are selected; otherwise it rotates through all visible projects. The CMS home editor sets the interval from 1 to 3600 seconds (five seconds by default). Hovering or keyboard focus temporarily pauses it; using a previous/next arrow or slide indicator stops automatic rotation until the page is reloaded. Automatic rotation is disabled when reduced motion is enabled.

Set `projectCardStyle` in `data/site-config.json` to `card` (the default) or `image-overlay`. The `image-overlay` style shows each project cover as an image and reveals its card details on hover or keyboard focus. This setting applies to both the homepage carousel and the full project list; the CMS appearance editor can expose it as a future selector.

The CMS appearance editor controls the settings menu and its language, theme, and font-size switches, plus Facebook, LinkedIn, and Instagram links. Use full HTTP(S) URLs; an empty field hides that link. Older sites without a `socialLinks` configuration retain their existing footer links until these settings are saved.

The CMS can hide whole page sections and individual editable text fields without deleting their content. Project-card fields are controlled separately for each project; service titles and descriptions can also be hidden per service. Visibility settings are stored in `data/site-config.json`, each `project.json`, and `data/services.json`.

Hide removes a project from public listings. Delete removes it from the site index and moves its project files into a recoverable `.<SITE_ROOT_NAME>-offline-cms-trash` folder beside the selected site root.

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python -m pip install -r offline_cms\requirements.txt
.\.venv\Scripts\python offline_cms\main.py
```

Choose the website root as the source and a parent folder for the generated deployment version. The “Deployment na backend” action validates and builds the site in that folder before uploading it.
