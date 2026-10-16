<p align="center">
  <img src="assets/logo-wordmark.png" alt="TabsExplode" width="380">
</p>

Bookmarks every open tab in one click and keeps your tab groups as folders.
The browser's own "Bookmark all tabs" throws that structure away.

Available for Chromium browsers and Firefox.

```
Other bookmarks/
└─ TabsExplode Saved Tabs/
   └─ 2026-08-04 17.20/     ← one folder per save, name editable in the popup
      ├─ Research/          ← group folders first, by default
      │  ├─ arXiv paper
      │  └─ Wikipedia: Kalman filter
      ├─ Group 1/           ← an untitled group
      │  └─ ...
      ├─ Hacker News        ← then the ungrouped tabs, in tab-strip order
      └─ Another loose tab
```

Two groups sharing a name get a ` (2)` suffix. Saving with more than one window
in scope adds a `Window 1` / `Window 2` layer; with a single window that layer is
skipped.

## Why this exists

I use several different browsers, and none of them solved this properly. The
built-in "Bookmark all tabs" flattens everything into a single folder, and the
extensions I could find either did the same thing or handled tab groups badly
enough to be useless: no folder per group, or group membership dropped on the
floor entirely. I wanted the structure I actually work in to survive the save.

It was built with Claude because of time, not ability. I have a lot of ideas and
very little room to implement them all. Some are things I genuinely need, some
just make my work easier or faster, and some are side projects I want to see
exist. This was one of them, and the assistance is what moved it from an idea to
something I actually use.

## Tech stack

Plain JavaScript, ES modules, and CSS. No framework, no bundler, no build step,
and no dependencies. There is no `package.json` in this repo.

Partly that is a size argument. The shipped extension is about 950 lines across
eight files, and roughly half of that is the popup's stylesheet. A framework
would have weighed more than the thing it was building.

Skipping the build step matters more. The folder you point "Load unpacked" at
is the source itself, so what runs in the browser is what sits in the repo, with
no bundle or source map in between. When something breaks, the file in the
debugger is the file you edit.

Zero dependencies is a deliberate choice for this kind of extension rather than
a general principle. TabsExplode can read every tab you have open and write to
your bookmarks. That is a lot of trust to hand to a transitive dependency you
have never read.

Node is used, but never inside the extension. The two test files run on the
built-in runtime with no test runner, `tools/sync.mjs` mirrors the Chromium
build into the Firefox one, and `tools/changelog.mjs` turns `CHANGELOG.md` into
the data the About panel renders. The icons are resized by a PowerShell script
through System.Drawing, which was already on the machine and was enough for
cropping and scaling one PNG.

## Install

Neither build needs compiling. Get the code first:

```bash
git clone https://github.com/badjuice/TabsExplode.git
```

Or download the ZIP from the GitHub page and extract it somewhere permanent.
Both browsers load the extension from that folder and will break if you move or
delete it later.

### Chromium

Chrome, Edge, Brave, Vivaldi, Opera, Helium, ungoogled-chromium, Arc.

1. Open `chrome://extensions`
2. Turn on **Developer mode**
3. **Load unpacked** → select the `chromium/` folder (the one containing
   `manifest.json`, not a folder inside it)

The extension stays installed across restarts.

### Firefox

Firefox 139 or newer, and forks on a 139+ base: Zen, LibreWolf, Waterfox,
Floorp.

1. Open `about:debugging#/runtime/this-firefox`
2. **Load Temporary Add-on…**
3. Select `firefox/manifest.json`

Temporary add-ons are removed when the browser restarts, so this has to be
repeated each session. A signed build for permanent installation is on the
roadmap.

**Linux with a Flatpak or Snap browser:** the sandbox lets the browser read only
the single file you pick, so loading `manifest.json` leaves the popup blank.
Pack the extension and load the `.xpi` instead, from a folder the browser can
see such as `~/Downloads`:

    cd firefox && zip -r ~/Downloads/tabsexplode.xpi .

On Zen specifically, two things to know.

Its nested **tab folders** are Zen's own feature, and the extension APIs show
them as flat groups. To keep folders, subfolders, Essentials and pinned tabs,
use **Import Zen folders…** in the popup and pick `zen-sessions.jsonlz4` from
your Zen profile folder. Without the extension,
`node tools/zen-export.mjs` writes the same tree to an importable
bookmarks.html.

**The popup's Save covers only the active Space.** Zen exposes no Spaces API to extensions, so
a saved folder has no way to record which Space a tab belonged to. Pooling
every Space into one folder unlabelled would be worse than leaving them out. The
popup says how many tabs it skipped, so this is never silent.

## Use

Click the toolbar icon. The popup shows what will be saved, lets you rename the
folder, saves on Enter, and carries all the settings underneath.

| Setting | Default |
| --- | --- |
| Save tabs from | The current window |
| Group folders | At the top. Set to **In tab order** to keep each group where it sat in the strip |
| After saving | Leave tabs open |
| Save into | Other bookmarks |
| Parent folder | `TabsExplode Saved Tabs` |

Changes apply immediately. Closing tabs after a save only runs once every
bookmark is written, and each window gets a fresh blank tab first so it does not
disappear along with its last tab.

## Features

- [x] Bookmark every open tab in one click
- [x] Tab groups saved as folders, with their real titles
- [x] Group folders hoisted to the top, or left in tab order
- [x] Pinned tabs saved into a `[Pinned Tabs]` folder, first in every save
- [x] Zen folders, subfolders and Essentials (`[Essential Tabs]`) through
      Import Zen folders, or `tools/zen-export.mjs`
- [x] Current window or every open window
- [x] Optional close-after-save
- [x] Configurable destination and parent folder
- [x] Settings live in the popup
- [x] Chromium support
- [x] Firefox support
- [ ] Keyboard shortcut
- [ ] Skip duplicate and junk URLs
- [ ] Popup remembers last-used choices
- [ ] Restore: rebuild windows and tab groups from a saved folder
- [ ] Published to the Chrome Web Store and AMO
- [ ] Zen: keep subfolders and Essentials in the regular Save (see TODO.md)

## Browser support

Two floors, both set by when the tab-groups API became available: **Chromium 89**
(March 2021) and **Firefox 139**. Both are old enough that any browser still
receiving updates clears them comfortably. The numbers below matter only if you
are pinned to something ancient.

| Browser | Minimum | Notes |
| --- | --- | --- |
| Chrome | 89 | Where `chrome.tabGroups` shipped |
| Edge | 89 | Tracks Chrome release for release |
| Brave | 1.22 | The first Brave built on Chromium 89 |
| Vivaldi | 3.7 | 3.6 was still on Chromium 88 |
| Opera | ~75 | The Chromium 89 generation |
| Helium | any release | Chromium-based and well past the floor |
| ungoogled-chromium | 89 | Tracks Chromium directly |
| Firefox | 139 | Where `browser.tabGroups` shipped |
| Safari | n/a | Not supported; would need an Xcode conversion |

Other Chromium forks not listed here work too. The requirement is a Chromium 89
or newer base with the extension system intact.

Tab-group support is feature-detected rather than assumed, so on a browser that
lacks the API tabs still group correctly; only the folder names fall back to
`Group 1`, `Group 2`. That also means the extension degrades instead of breaking
on a fork that has stripped parts of the extension surface.

## Development

Only `manifest.json` differs between the two builds. Everything else is mirrored
from `chromium/` into `firefox/`:

```bash
node tools/sync.mjs
```

Edit under `chromium/`, sync, then run both suites:

```bash
node test/logic.test.mjs && node test/parity.test.mjs
```

`logic.test.mjs` drives `collect()` and `write()` against a fake browser API,
covering tab ordering, both group placements, name collisions, the multi-window
layer, and the no-`tabGroups` fallback. `parity.test.mjs` fails if the two builds
drift apart.

## License

[GPL-3.0](LICENSE).

---

Made by [BadJuice](https://github.com/badjuice) with the assistance of
[Claude](https://claude.ai).
