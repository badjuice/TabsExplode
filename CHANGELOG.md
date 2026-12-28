# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.13.0] - 2026-12-28

### Added

- Firefox for Android. It gives extensions no bookmarks, so there a save is
  kept inside TabsExplode as a saved list instead, with the same pinned tabs
  and groups a bookmark save would have.
- Saved lists page, opened with the Saved button: each save shows its tabs,
  and can be opened again all at once or one tab at a time, or deleted.
- Export of one save or of all of them as a bookmarks file that Firefox,
  Chrome and other browsers can import, as Markdown, as text or as JSON, or
  copy of all their links. Files go to Downloads; Firefox asks once for
  permission to save them there.
- Larger buttons and a full-width page on phones.

## [1.12.0] - 2026-10-16

### Added

- Pinned tabs are saved into a `[Pinned Tabs]` folder, placed first in each
  save (or each window's folder), on Chromium, Firefox and Zen alike. A pinned
  tab inside a group stays in that group.

### Changed

- The Zen import names its folders `[Essential Tabs]` and `[Pinned Tabs]`,
  matching the regular Save.

## [1.11.1] - 2026-10-16

### Changed

- On Zen, the popup says that Save keeps subfolders flat and points to Import
  Zen folders, which keeps the parent folder and the nesting. The import link
  now shows only on Zen, not on plain Firefox.

## [1.11.0] - 2026-10-15

### Added

- Zen folders and subfolders. Zen keeps folder nesting only in its session
  file, so a new page (Import Zen folders, from the popup) reads
  `zen-sessions.jsonlz4` and writes Essentials, pinned tabs, every folder and
  subfolder, and normal tabs as nested bookmarks, one folder per Space.
- `tools/zen-export.mjs` writes the same tree to a bookmarks.html that any
  browser can import, without loading the extension at all.

### Fixed

- Documented why the popup came up blank on Linux. Flatpak browsers can only
  read the one file picked in Load Temporary Add-on, so an unpacked
  `manifest.json` loads without its popup. Load a packed `.xpi` instead.

## [1.10.0] - 2026-08-05

### Added

- Hover and focus now fade over 140ms instead of snapping. background-image is
  not animatable, so a gradient cannot transition into another one directly.
  The gradients are built from registered custom properties and the alpha is
  what animates, which the browser can interpolate.
- README section on the tech stack and why there is no framework, no build step
  and no dependencies.

## [1.9.0] - 2026-08-05

### Changed

- The About toggle moved from the footer to the brand row, top right. The views
  differ in height, so a footer-mounted button shifted out from under the cursor
  on every click; the brand row is the one strip whose position never moves.
- Cancel, Close and the toggle carry a gradient outline at rest and fill with
  the gradient on hover. A CSS border cannot take a gradient, so these use two
  background layers: the page colour clipped to the padding box, the gradient
  clipped to the border box, with a transparent border between them.
- Dropdowns and text fields take the same gradient border on hover and focus,
  replacing the flat accent outline.
- Dropdowns draw their own chevron. Setting any background-image on a select
  removes the native arrow, so it had to be supplied.

## [1.8.0] - 2026-08-05

### Changed

- The popup now uses the logo's colours. Headings and the brand name carry the
  amber-to-red gradient, and the Save button is filled with it. The accent was
  still the blue placeholder from before the logo existed, so nothing on screen
  matched the icon.
- Every button has a visible border or fill, so none of them read as plain text.
- About and Back collapsed into one toggle button in the bottom-right of the
  footer, bordered and aligned against the version on the opposite edge.

## [1.7.1] - 2026-08-05

### Changed

- The footer now carries the version and an About link only. "See on GitHub"
  moved into the About panel, next to the credits.

## [1.7.0] - 2026-08-05

### Added

- About panel in the popup, reached from the footer and hidden until asked for.
  Carries the development credits and the full changelog.
- `tools/changelog.mjs`, which generates `chromium/lib/changelog.js` from this
  file. `parity.test.mjs` fails if the generated copy falls behind, so the
  in-app changelog cannot drift from this one.

### Changed

- Removed every em-dash from the README, this changelog, the popup text and the
  source comments, and stopped using them.

## [1.6.0] - 2026-08-05

### Changed

- Saves now cover the active Zen Space only, and say so. Zen exposes no Spaces
  API, so a saved folder cannot record which Space a tab came from; pooling
  every Space into one unlabelled folder was worse than leaving them out. The
  popup reports how many tabs were skipped, so nothing disappears silently.
- Dropped the space count from the summary line. It was inferred from cookie
  stores, which only detects container-bound Spaces and would have been wrong
  for anyone whose Spaces have no container assigned.

## [1.5.1] - 2026-08-05

### Fixed

- Popup settings took a visible moment to populate, and got worse the more the
  extension was used. `getRootFolders()` called `bookmarks.getTree()`, which
  serialises every bookmark in the profile. It ran three times per open: twice
  in the popup, once in the background preview. It now reads only the
  root's children via `bookmarks.getChildren()`, `resolveRootId()` accepts
  already-fetched folders instead of refetching, and the popup loads settings
  and preview in parallel. On a 2,000-bookmark profile this drops one popup
  open from 6,009 serialised nodes to 4.

## [1.5.0] - 2026-08-05

### Fixed

- Tabs in inactive Zen Spaces were silently omitted from saves. `collect()` read
  tabs via `windows.get({ populate: true })`, which excludes hidden tabs. Zen
  hides every tab belonging to a Space that isn't active. It now reads through
  `tabs.query()`, which returns them.

### Added

- The summary line reports spaces when they are detectable, and a note when a
  save includes tabs from other spaces.

## [1.4.0] - 2026-08-05

### Added

- Real logo, replacing the placeholder icon. Source artwork lives in `assets/`,
  outside both builds so it is not shipped inside the extension package.
- The mark now appears in the popup header, and the wordmark heads the README.
- `tools/icons.ps1`, which regenerates the four icon sizes from
  `assets/logo.png`. It crops to the artwork's opaque bounds first, because
  scaling the padded 1254x1254 square directly left the toolbar icon looking
  undersized. It also firms up alpha at 16 and 32 px, where the shard trail
  otherwise faded to pale noise.

## [1.3.0] - 2026-08-04

### Added

- Popup footer showing the running version on the left and a "See on GitHub"
  link on the right. Both read from the manifest, so each build reports its own
  version and the URL is not duplicated in code.
- `homepage_url` in both manifests.

## [1.2.0] - 2026-08-04

### Added

- Firefox support, as a separate `firefox/` build. Requires Firefox 139 or newer,
  where `browser.tabGroups` shipped.
- `lib/api.js`, which resolves the extension namespace once. Firefox's `chrome`
  shim is callback-based, so awaiting it returns `undefined` rather than a
  result. The promise-based `browser` namespace is preferred where it exists.
- `tools/sync.mjs`, mirroring `chromium/` into `firefox/`. Only `manifest.json`
  differs between the two builds.
- `test/parity.test.mjs`, which fails if the two builds drift apart and covers
  both branches of the namespace resolution.
- README with install steps for both browsers and a feature checklist, this
  changelog, and the GPL-3.0 license.

### Changed

- The Chromium extension moved from the repository root into `chromium/`.
  Existing installations must be re-loaded from the new path.
- "Other bookmarks" is now resolved across browsers. Chromium ids it `2`,
  Firefox ids it `unfiled_____`.

### Removed

- The "Open folder" button on Firefox, where the bookmark manager is a Library
  window with no navigable URL and the button could never work.

## [1.1.0] - 2026-08-04

### Added

- **Group folders** setting: group folders are hoisted above the loose tabs by
  default, or left in tab order.
- Settings moved into the popup, alongside the save button, applying immediately.
  Changing one re-reads the preview, so the tab count and destination never go
  stale above the Save button.

### Changed

- Default parent folder is now `TabsExplode Saved Tabs`. Folders saved by earlier
  versions are left untouched.
- The separate options page was removed; `options_ui` now points at the popup, so
  there is only one copy of the settings UI.

## [1.0.0] - 2026-08-04

### Added

- Bookmark every open tab in one click, with tab groups preserved as folders and
  tab-strip order preserved throughout.
- Confirmation popup with an editable, timestamped folder name.
- Settings for scope, after-save behaviour, and destination.
- Saving runs in the service worker, so a popup dismissed mid-save cannot leave a
  half-written folder behind.
- Untitled groups are numbered; duplicate group names get a ` (2)` suffix.

[1.12.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.12.0
[1.11.1]: https://github.com/badjuice/TabsExplode/releases/tag/v1.11.1
[1.11.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.11.0
[1.10.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.10.0
[1.9.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.9.0
[1.8.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.8.0
[1.7.1]: https://github.com/badjuice/TabsExplode/releases/tag/v1.7.1
[1.7.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.7.0
[1.6.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.6.0
[1.5.1]: https://github.com/badjuice/TabsExplode/releases/tag/v1.5.1
[1.5.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.5.0
[1.4.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.4.0
[1.3.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.3.0
[1.2.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.2.0
[1.1.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.1.0
[1.0.0]: https://github.com/badjuice/TabsExplode/releases/tag/v1.0.0
