import { api, canBookmark } from "./lib/api.js";
import { getSettings, resolveRootId } from "./lib/settings.js";
import { collect } from "./lib/collect.js";
import { write } from "./lib/write.js";
import { addSave } from "./lib/saves.js";

// The manifest's "Bookmark all tabs" is wrong where saves become saved lists.
if (!canBookmark) api.action?.setTitle?.({ title: "Save all tabs" })?.catch?.(() => {});

// The save runs here rather than in the popup: an action popup is destroyed as
// soon as it loses focus, which would abandon a half-written save.
api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handler = { preview, save }[message?.type];
  if (!handler) return;
  handler(message).then(sendResponse, (error) =>
    sendResponse({ ok: false, error: error?.message ?? String(error) }),
  );
  return true;
});

async function preview({ windowId }) {
  const settings = await getSettings();
  if (!canBookmark) {
    const plan = await collect(settings.scope, windowId);
    return { ok: true, counts: plan.counts, destination: "Saved lists, in TabsExplode", closesTabs: settings.afterSave === "close" };
  }
  const [plan, rootId] = await Promise.all([
    collect(settings.scope, windowId),
    resolveRootId(settings),
  ]);
  const [root] = await api.bookmarks.get(rootId);
  return {
    ok: true,
    counts: plan.counts,
    destination: `${root.title} / ${settings.containerName}`,
    closesTabs: settings.afterSave === "close",
  };
}

async function save({ windowId, sessionName }) {
  const settings = await getSettings();
  const plan = await collect(settings.scope, windowId);
  if (!plan.counts.tabs) return { ok: false, error: "There are no tabs to save." };

  if (!canBookmark) {
    const saved = await addSave(plan, { name: sessionName, groupPlacement: settings.groupPlacement });
    if (settings.afterSave === "close") await closeSaved(plan);
    return { ok: true, saveId: saved.id, written: plan.counts.tabs, list: true };
  }

  const result = await write(plan, {
    rootId: await resolveRootId(settings),
    containerName: settings.containerName,
    groupPlacement: settings.groupPlacement,
    sessionName,
  });

  if (settings.afterSave === "close") await closeSaved(plan);
  return { ok: true, ...result };
}

// Only reached once every bookmark has been written. A window closes along with
// its last tab, so each one gets a replacement tab before being emptied.
async function closeSaved(plan) {
  for (const win of plan.windows) {
    if (!win.tabIds.length) continue;
    try {
      // Firefox for Android has a single window and may not take windowId.
      await api.tabs.create({ windowId: win.windowId, active: false }).catch(() => api.tabs.create({ active: false }));
      await api.tabs.remove(win.tabIds);
    } catch {
      // Window went away on its own; the bookmarks are already safe.
    }
  }
}
