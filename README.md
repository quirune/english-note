# English Note / 英文ノート

A browser-based English reading notebook for adding translations and annotations above and below text. A local-only adaptation of the original notebook UI. No account or external API is required.

- Edit source text, select a phrase, add upper/lower annotations and adjust positions.
- Local notebook library with automatic IndexedDB saving.
- Import/export the existing notebook JSON format (`text`, `notes`, `orphans`, `draft`, `fileName`, `size`, `layoutVersion`).
- Chrome/Edge: select JSON files and save to an authorized writable file; Safari/iOS: export and manually replace files.
- Batch translation import, printing, and mobile annotation panel retained from the original source.
- Offline PWA after an initial online visit.

No private notebook content, copyrighted source articles, credentials, or cloud server code is included. Export your existing notebooks from the original site before switching. Browser storage is not a backup; export JSON regularly. The new version does not automatically migrate data from the old website's origin.

## Deploy
Use GitHub Pages, Deploy from a branch, `main` / `/ (root)`. No build step required.

## Status
Migration prototype. JavaScript syntax checked; actual browser, mobile, file write, annotation rendering, printing and offline behavior require testing before relying on the app.