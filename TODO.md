# TODO

## Zen

- **Save should keep folder nesting by default.** Today only *Import Zen
  folders* (or `tools/zen-export.mjs`) rebuilds the tree, because the
  tabGroups API shows Zen folders as flat groups with no parent. The regular
  Save writes subfolders beside their parent and drops the parent folder.
  Find a source of parent information an extension can read without a file
  picker, or make Save fall back to the session file automatically.
- **The Import link did not show in the 1.11.1 popup on Zen.** The popup
  decides "this is Zen" from `runtime.getBrowserInfo().name`. Check what Zen
  actually reports there and fix the detection.
- **Essentials in the regular Save.** Zen reports Essentials to extensions as
  ordinary pinned tabs, so Save files them under `[Pinned Tabs]`. They should
  go into `[Essential Tabs]`, which today only the import does.
- **Workspaces (Spaces).** Save covers the active Space only. The import
  already makes one folder per Space when there are several.

## Firefox on Linux (Flatpak)

- *Load Temporary Add-on* in about:debugging silently does nothing in the
  Flatpak builds. Workarounds are in the README. Signing through AMO would
  allow a normal permanent install.
