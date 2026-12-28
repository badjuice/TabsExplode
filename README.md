<p align="center">
  <img src="assets/logo-wordmark.png" alt="TabsExplode" width="380">
</p>

<p align="center">Bookmark every open tab in one click, keeping tab groups as folders. For Chromium browsers and Firefox.</p>

<p align="center"><img src="assets/popup.png" height="420" alt="TabsExplode popup"></p>

## Usage

Click the toolbar icon and press **Save**. Each save becomes a dated folder under *Other bookmarks / TabsExplode Saved Tabs*: pinned tabs first, then one folder per tab group, then the loose tabs. Settings are in the popup.

On Firefox for Android, which doesn't let extensions make bookmarks, each save is kept in TabsExplode instead. **Saved** lists your saves: open them again, or export them as a bookmarks file to import into any browser, as Markdown, text or JSON.

On Zen, **Import Zen folders…** keeps Zen folders, subfolders and Essentials (pick `zen-sessions.jsonlz4` from your profile folder).

## Install

Download the repo and keep the folder where it is.

- **Chromium:** `chrome://extensions` → **Developer mode** → **Load unpacked** → pick `chromium/`.
- **Firefox 139+ and Zen:** `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick `firefox/manifest.json`.
- **Firefox for Android:** use Firefox Nightly. In `about:config` set `xpinstall.signatures.required` to `false`. Then Settings → About Firefox Nightly, tap the logo 5 times, and back in Settings use **Install add-on from file** with a zip of the `firefox/` folder's contents.

## License

[GPL-3.0](LICENSE). Made by [BadJuice](https://github.com/badjuice) with [Claude](https://claude.ai).
