import { api } from "./api.js";
import { PINNED_FOLDER } from "./names.js";
import { order } from "./write.js";
import { toBookmarksHtml } from "./zensession.js";

// Saved lists: where a save goes when the browser has no bookmarks for
// extensions to write to (Firefox for Android). Each save is kept in
// storage.local with the same shape a bookmark save would have had, so the
// exports below can rebuild the identical folder tree anywhere.
const KEY = "savedLists";

export async function listSaves() {
  const { [KEY]: saves } = await api.storage.local.get({ [KEY]: [] });
  return Array.isArray(saves) ? saves : [];
}

// Newest first, which is how the popup lists them.
export async function addSave(plan, { name, groupPlacement }) {
  const save = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    date: new Date().toISOString(),
    windows: plan.windows.map((win) => ({
      label: win.label,
      nodes: order(win.nodes, groupPlacement).map((node) =>
        node.kind === "tab"
          ? { kind: "tab", title: node.title, url: node.url }
          : { kind: node.kind, name: node.name, tabs: node.tabs.map(({ title, url }) => ({ title, url })) },
      ),
    })),
  };
  await api.storage.local.set({ [KEY]: [save, ...(await listSaves())] });
  return save;
}

export async function deleteSave(id) {
  await api.storage.local.set({ [KEY]: (await listSaves()).filter((save) => save.id !== id) });
}

// Every tab of a save in order, for counting, opening and the flat exports.
export function tabsOf(save) {
  const out = [];
  for (const win of save.windows) {
    for (const node of win.nodes) {
      if (node.kind === "tab") out.push(node);
      else out.push(...node.tabs);
    }
  }
  return out;
}

const folderName = (node) => (node.kind === "pinned" ? PINNED_FOLDER : node.name);

// The folder tree a bookmark save writes: the save, a folder per window when
// there are several, then pinned tabs, groups and loose tabs.
function treeOf(save) {
  const nodesOf = (win) =>
    win.nodes.map((node) =>
      node.kind === "tab"
        ? node
        : { kind: "folder", title: folderName(node), children: node.tabs.map((tab) => ({ kind: "tab", ...tab })) },
    );
  const children =
    save.windows.length > 1
      ? save.windows.map((win) => ({ kind: "folder", title: win.label, children: nodesOf(win) }))
      : nodesOf(save.windows[0] ?? { nodes: [] });
  return { kind: "folder", title: save.name, children };
}

// A browser's bookmark import file. Every save becomes a folder inside the
// parent folder, as it would have with real bookmarks.
export function toBookmarksFile(saves, containerName) {
  return toBookmarksHtml(saves.map(treeOf), containerName);
}

export function toMarkdown(saves) {
  const link = ({ title, url }) => `- [${String(title).replace(/([\[\]])/g, "\\$1")}](${url})`;
  const lines = [];
  for (const save of saves) {
    lines.push(`# ${save.name}`, "");
    for (const win of save.windows) {
      if (save.windows.length > 1) lines.push(`## ${win.label}`, "");
      const sub = save.windows.length > 1 ? "###" : "##";
      for (const node of win.nodes) {
        if (node.kind === "tab") lines.push(link(node));
        else lines.push("", `${sub} ${folderName(node)}`, "", ...node.tabs.map(link), "");
      }
      lines.push("");
    }
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

// Title and address on alternate lines, a blank line between tabs.
export function toText(saves) {
  return saves
    .map((save) => [save.name, "=".repeat(Math.min(60, save.name.length || 1)), ...tabsOf(save).map(({ title, url }) => `${title}\n${url}\n`)].join("\n"))
    .join("\n\n");
}

// Addresses only, one per line: what most apps accept when pasting a list.
export const toLinks = (saves) => saves.flatMap(tabsOf).map((tab) => tab.url).join("\n") + "\n";

export const toJson = (saves) => JSON.stringify({ app: "TabsExplode", version: 1, saves }, null, 2) + "\n";

export const FORMATS = {
  bookmarks: { label: "Bookmarks file (.html)", ext: "html", type: "text/html", make: (s, c) => toBookmarksFile(s, c) },
  markdown: { label: "Markdown (.md)", ext: "md", type: "text/markdown", make: toMarkdown },
  text: { label: "Text (.txt)", ext: "txt", type: "text/plain", make: toText },
  json: { label: "JSON (.json)", ext: "json", type: "application/json", make: toJson },
};
