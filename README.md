<p align="center">
  <img src="assets/logo-wordmark.png" alt="TabsExplode" width="380">
</p>

Bookmark every open tab in one click, keeping tab groups as folders.
For Chromium browsers and Firefox.

## Usage

Click the toolbar icon, check the folder name, press **Save** (or Enter).

```
Other bookmarks/
└─ TabsExplode Saved Tabs/
   └─ 2026-08-04 17.20/      ← one folder per save
      ├─ [Pinned Tabs]/      ← pinned tabs first
      ├─ Research/           ← then each tab group
      ├─ Group 1/            ← an untitled group
      ├─ Hacker News         ← then the loose tabs, in order
      └─ Another loose tab
```

Saving several windows adds a `Window 1`, `Window 2` layer.

### Settings

All in the popup, applied immediately.

| Setting | Default | Options |
| --- | --- | --- |
| Save tabs from | The current window | All open windows |
| Group folders | At the top | In tab order |
| After saving | Leave tabs open | Close saved tabs |
| Save into | Other bookmarks | Any top-level folder |
| Parent folder | `TabsExplode Saved Tabs` | Any name |

### Zen

Zen folders and subfolders are only kept by **Import Zen folders…** in the
popup: pick `zen-sessions.jsonlz4` from your profile folder (`about:support` →
Profile Folder). It also saves Essentials into `[Essential Tabs]`. The regular
Save keeps folders flat and covers the active Space only.

Without the extension, `node tools/zen-export.mjs` writes the same tree to a
`bookmarks.html` you can import into any browser.

## Install

Download or clone the repo and keep the folder where it is.

**Chromium** (Chrome, Edge, Brave, Vivaldi, Opera, Arc…): `chrome://extensions`
→ turn on **Developer mode** → **Load unpacked** → pick the `chromium/` folder.

**Firefox** (139+, and Zen, LibreWolf, Waterfox, Floorp):
`about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick
`firefox/manifest.json`. It is removed when the browser restarts.

**Linux, Flatpak or Snap browsers:** pack it first, then load the `.xpi` from
`~/Downloads`:

```bash
cd firefox && zip -r ~/Downloads/tabsexplode.xpi .
```

If the button does nothing, drag the `.xpi` onto the browser window instead
(needs `xpinstall.signatures.required` set to `false` in `about:config`, which
works on Zen).

## License

[GPL-3.0](LICENSE). Made by [BadJuice](https://github.com/badjuice) with the
assistance of [Claude](https://claude.ai).
