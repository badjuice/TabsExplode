import { api, isGecko, canBookmark } from "../lib/api.js";
import { RELEASES } from "../lib/changelog.js";
import {
  DEFAULTS,
  getSettings,
  setSettings,
  getRootFolders,
  resolveRootId,
} from "../lib/settings.js";
import { listSaves, deleteSave, tabsOf, FORMATS, toLinks, toBookmarksFile } from "../lib/saves.js";

// No bookmarks for extensions (Firefox for Android): saves become saved lists.
const phone = !canBookmark;
if (phone) document.documentElement.classList.add("phone");

const el = (id) => document.getElementById(id);
const confirmView = el("confirm");
const doneView = el("done");
const summary = el("summary");
const nameInput = el("name");
const destination = el("destination");
const note = el("note");
const saveButton = el("save");
const openButton = el("open");
const doneText = el("done-text");

const scope = el("scope");
const groupPlacement = el("group-placement");
const afterSave = el("after-save");
const root = el("root");
const container = el("container");
const status = el("status");

let windowId = null;
let savedFolderId = null;
let flashTimer = null;

function timestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return (
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}.${pad(now.getMinutes())}`
  );
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

async function loadSettings() {
  if (phone) {
    // One window, no tab groups, no bookmark folders to pick from.
    for (const control of [scope, groupPlacement, root, container]) control.closest(".setting").hidden = true;
    const settings = await getSettings();
    afterSave.value = settings.afterSave;
    return;
  }
  const [settings, roots] = await Promise.all([getSettings(), getRootFolders()]);

  root.replaceChildren(
    ...roots.map((folder) => {
      const option = document.createElement("option");
      option.value = folder.id;
      option.textContent = folder.title || `Folder ${folder.id}`;
      return option;
    }),
  );

  scope.value = settings.scope;
  groupPlacement.value = settings.groupPlacement;
  afterSave.value = settings.afterSave;
  container.value = settings.containerName;
  root.value = await resolveRootId(settings, roots);
}

async function refreshPreview() {
  const preview = await api.runtime.sendMessage({ type: "preview", windowId });
  if (!preview?.ok) {
    summary.textContent = preview?.error ?? "Could not read the open tabs.";
    saveButton.disabled = true;
    return;
  }

  const { tabs, groups, windows, skipped, hidden } = preview.counts;
  const parts = [`Save ${plural(tabs, "tab")}`];
  if (groups) parts.push(`in ${plural(groups, "group")}`);
  if (windows > 1) parts.push(`across ${plural(windows, "window")}`);
  summary.textContent = parts.join(" ");
  destination.textContent = preview.destination;

  const notes = [];
  // Said out loud rather than dropped silently. Tabs vanishing from a save with
  // no explanation is what made this confusing in the first place.
  // Save only sees flat groups, so on Zen a subfolder lands beside its parent
  // and the parent folder itself is lost. The import keeps the tree.
  if (groups && (await isZen())) notes.push("Zen subfolders are saved flat here. Use Import Zen folders below to keep them nested.");
  if (hidden) notes.push(`Only the active space is saved; ${plural(hidden, "tab")} elsewhere skipped.`);
  if (skipped) notes.push(`${plural(skipped, "tab")} without an address will be skipped.`);
  if (preview.closesTabs) notes.push("Saved tabs will be closed afterwards.");
  note.textContent = notes.join(" ");
  note.hidden = notes.length === 0;

  saveButton.disabled = tabs === 0;
  if (tabs === 0) summary.textContent = "There are no tabs to save.";
}

function flash() {
  status.textContent = "Saved";
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    status.textContent = "";
  }, 1600);
}

// Settings feed the preview: scope changes the tab count, the destination
// fields change the folder line. So every change re-reads it.
function bind(element, patch) {
  element.addEventListener("change", async () => {
    await setSettings(patch());
    flash();
    await refreshPreview();
  });
}

bind(scope, () => ({ scope: scope.value }));
bind(groupPlacement, () => ({ groupPlacement: groupPlacement.value }));
bind(afterSave, () => ({ afterSave: afterSave.value }));
bind(root, () => ({ rootId: root.value }));
bind(container, () => {
  container.value = container.value.trim() || DEFAULTS.containerName;
  return { containerName: container.value };
});

async function save() {
  saveButton.disabled = true;
  saveButton.textContent = "Saving…";

  const result = await api.runtime.sendMessage({
    type: "save",
    windowId,
    sessionName: nameInput.value.trim() || timestamp(),
  });

  if (!result?.ok) {
    summary.textContent = result?.error ?? "The save failed.";
    saveButton.textContent = "Save";
    saveButton.disabled = false;
    return;
  }

  savedFolderId = result.folderId;
  doneText.textContent = result.list
    ? `Saved ${plural(result.written, "tab")} to your saved lists.`
    : `Saved ${plural(result.written, "bookmark")}.`;
  confirmView.hidden = true;
  doneView.hidden = false;
  openButton.focus();
}

saveButton.addEventListener("click", save);
el("cancel").addEventListener("click", () => window.close());
el("dismiss").addEventListener("click", () => window.close());

nameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !saveButton.disabled) save();
});

// Built from CHANGELOG.md at sync time, so the panel can't drift from it.
function renderChangelog() {
  const target = el("releases");
  target.replaceChildren(
    ...RELEASES.map((release) => {
      const wrap = document.createElement("article");
      wrap.className = "release";

      const heading = document.createElement("h3");
      heading.textContent = `v${release.version} `;
      const date = document.createElement("span");
      date.className = "date";
      date.textContent = release.date;
      heading.append(date);
      wrap.append(heading);

      for (const section of release.sections) {
        const kind = document.createElement("h4");
        kind.textContent = section.kind;
        const list = document.createElement("ul");
        list.append(
          ...section.items.map((text) => {
            const item = document.createElement("li");
            item.textContent = text;
            return item;
          }),
        );
        wrap.append(kind, list);
      }
      return wrap;
    }),
  );
}

// The header buttons open About or the saved lists over whatever was showing,
// which is confirm or done depending on whether a save has run. Back returns.
const viewToggle = el("view-toggle");
const listsToggle = el("lists-toggle");
let overlay = null; // null | "about" | "lists"
let viewBeforeOverlay = "confirm";

function showOverlay(name) {
  if (!overlay) viewBeforeOverlay = doneView.hidden ? "confirm" : "done";
  overlay = name;
  el("about").hidden = name !== "about";
  el("lists").hidden = name !== "lists";
  confirmView.hidden = Boolean(name) || viewBeforeOverlay !== "confirm";
  doneView.hidden = Boolean(name) || viewBeforeOverlay !== "done";
  viewToggle.textContent = name === "about" ? "Back" : "About";
  listsToggle.textContent = name === "lists" ? "Back" : "Saved";
  if (name === "lists") renderLists();
}

viewToggle.addEventListener("click", () => showOverlay(overlay === "about" ? null : "about"));
listsToggle.addEventListener("click", () => showOverlay(overlay === "lists" ? null : "lists"));

// Anchors inside a popup don't reliably open a tab, so every external link is
// routed through the tabs API instead.
document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="http"]');
  if (!link || link.classList.contains("tablink")) return;
  event.preventDefault();
  api.tabs.create({ url: link.href });
  window.close();
});

// Firefox's bookmark manager is a Library window with no navigable URL, so the
// button can never work there and is dropped rather than left dead. On Chromium
// it is still best effort: a fork may route the URL elsewhere, and failing to
// open it must not read as a failed save.
if (phone) {
  openButton.textContent = "See saved lists";
  openButton.addEventListener("click", () => showOverlay("lists"));
} else if (isGecko) {
  openButton.remove();
} else {
  openButton.addEventListener("click", async () => {
    try {
      await api.tabs.create({ url: `chrome://bookmarks/?id=${savedFolderId}` });
      window.close();
    } catch {
      openButton.textContent = "Can't open bookmarks";
      openButton.disabled = true;
    }
  });
}

// Zen's folder nesting lives only in its session file, which needs a file
// picker, and a picker would close the popup. So the import gets its own tab.
// getBrowserInfo is Gecko-only; if it is missing or fails, any Gecko build
// shows the link rather than risk hiding it on Zen.
let zenCheck = null;
function isZen() {
  if (!isGecko) return Promise.resolve(false);
  zenCheck ??= Promise.resolve(api.runtime.getBrowserInfo?.())
    .then((info) => !info || /zen/i.test(info.name ?? ""))
    .catch(() => true);
  return zenCheck;
}

isZen().then((zen) => {
  if (!zen) return;
  const zenImport = el("zen-import");
  zenImport.hidden = false;
  zenImport.querySelector("a").addEventListener("click", (event) => {
    event.preventDefault();
    api.tabs.create({ url: api.runtime.getURL("zen/zen.html") });
    window.close();
  });
});

// Both come from the manifest so each build reports its own version and neither
// value has to be duplicated in code.
const manifest = api.runtime.getManifest();
el("version").textContent = `v${manifest.version}`;

// Opening is handled by the delegated external-link listener below.
el("repo").href = manifest.homepage_url;

async function init() {
  nameInput.value = timestamp();
  renderChangelog();

  const [activeTab] = await api.tabs.query({ active: true, currentWindow: true });
  windowId = activeTab.windowId;

  // Independent of each other, so neither waits on the other's round trip.
  await Promise.all([loadSettings(), refreshPreview()]);

  nameInput.focus();
  nameInput.select();
}

init();

// ---------------------------------------------------------------- saved lists

const listsStatus = el("lists-status");
let listsTimer = null;
function say(text) {
  listsStatus.textContent = text;
  clearTimeout(listsTimer);
  listsTimer = setTimeout(() => (listsStatus.textContent = ""), 3000);
}

const EXPORT_CHOICES = [
  ["", "Export…"],
  ...Object.entries(FORMATS).map(([key, format]) => [key, format.label]),
  ["copy", "Copy the links"],
];
function exportSelect(label) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", label);
  select.append(
    ...EXPORT_CHOICES.map(([value, text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      return option;
    }),
  );
  return select;
}

const fileSafe = (name) => name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 100) || "tabs";

// Through the downloads API where the browser grants it, else a plain link.
// The permission is optional, so it is asked for on the first export only.
async function deliver(text, format, base) {
  const url = URL.createObjectURL(new Blob([text], { type: `${format.type};charset=utf-8` }));
  const filename = `${fileSafe(base)}.${format.ext}`;
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  try {
    const granted = api.permissions?.request ? await api.permissions.request({ permissions: ["downloads"] }) : false;
    if (granted && api.downloads?.download) {
      await api.downloads.download({ url, filename, saveAs: false });
      return filename;
    }
  } catch {
    // Not offered on this browser: fall back to the link below.
  }
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  return filename;
}

async function runExport(choice, saves, base) {
  if (!choice || !saves.length) return;
  try {
    if (choice === "copy") {
      await navigator.clipboard.writeText(toLinks(saves));
      say(`Copied ${plural(saves.flatMap(tabsOf).length, "link")}.`);
      return;
    }
    const format = FORMATS[choice];
    const { containerName } = await getSettings();
    const text = choice === "bookmarks" ? toBookmarksFile(saves, containerName) : format.make(saves);
    say(`Saved ${await deliver(text, format, base)} to Downloads.`);
  } catch (error) {
    say(`Could not export: ${error?.message ?? error}`);
  }
}

async function openTabs(tabs) {
  let opened = 0;
  for (const tab of tabs) {
    try {
      await api.tabs.create({ url: tab.url, active: false });
      opened++;
    } catch {
      // Browser-internal pages (about:, settings) can't be opened by extensions.
    }
  }
  const missed = tabs.length - opened;
  say(`Opened ${plural(opened, "tab")}${missed ? `; ${missed} can't be opened by an extension` : ""}.`);
}

function dateText(iso) {
  const date = new Date(iso);
  return isNaN(date) ? "" : date.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function tabItem(tab) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = tab.url;
  link.className = "tablink";
  link.textContent = tab.title || tab.url;
  const address = document.createElement("small");
  address.textContent = tab.url;
  link.append(address);
  item.append(link);
  return item;
}

function saveCard(save) {
  const card = document.createElement("article");
  card.className = "save";
  const title = document.createElement("h3");
  title.textContent = save.name;
  const tabs = tabsOf(save);
  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = `${plural(tabs.length, "tab")} · ${dateText(save.date)}`;

  // The tab list is built when first opened: long saves would slow the popup.
  const details = document.createElement("details");
  const summaryEl = document.createElement("summary");
  summaryEl.textContent = "Show tabs";
  details.append(summaryEl);
  details.addEventListener("toggle", () => {
    if (!details.open || details.dataset.built) return;
    details.dataset.built = "1";
    for (const win of save.windows) {
      if (save.windows.length > 1) {
        const heading = document.createElement("p");
        heading.className = "folder";
        heading.textContent = win.label;
        details.append(heading);
      }
      let loose = null;
      for (const node of win.nodes) {
        if (node.kind === "tab") {
          if (!loose) details.append((loose = document.createElement("ul")));
          loose.append(tabItem(node));
          continue;
        }
        loose = null;
        const heading = document.createElement("p");
        heading.className = "folder";
        heading.textContent = node.kind === "pinned" ? "Pinned tabs" : node.name;
        const list = document.createElement("ul");
        list.append(...node.tabs.map(tabItem));
        details.append(heading, list);
      }
    }
  });

  const actions = document.createElement("div");
  actions.className = "actions";
  const open = document.createElement("button");
  open.type = "button";
  open.className = "ghost";
  open.textContent = "Open all";
  open.addEventListener("click", () => openTabs(tabs));
  const exporter = exportSelect(`Export ${save.name}`);
  exporter.addEventListener("change", async () => {
    await runExport(exporter.value, [save], `TabsExplode ${save.name}`);
    exporter.value = "";
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "ghost danger";
  remove.textContent = "Delete";
  // Two taps, so a stray tap can't lose a save.
  remove.addEventListener("click", async () => {
    if (!remove.dataset.armed) {
      remove.dataset.armed = "1";
      remove.textContent = "Sure?";
      setTimeout(() => {
        delete remove.dataset.armed;
        remove.textContent = "Delete";
      }, 3000);
      return;
    }
    await deleteSave(save.id);
    say(`Deleted ${save.name}.`);
    renderLists();
  });
  actions.append(open, exporter, remove);
  card.append(title, meta, details, actions);
  return card;
}

const exportAll = el("export-all");
exportAll.replaceWith(Object.assign(exportSelect("Export all saves"), { id: "export-all" }));
el("export-all").addEventListener("change", async (event) => {
  const select = event.currentTarget;
  await runExport(select.value, await listSaves(), `TabsExplode ${timestamp()}`);
  select.value = "";
});

async function renderLists() {
  const saves = await listSaves();
  el("lists-empty").hidden = saves.length > 0;
  el("export-all-row").hidden = saves.length === 0;
  el("saves").replaceChildren(...saves.map(saveCard));
}

if (phone) listsToggle.hidden = false;
