import { ESSENTIAL_FOLDER, PINNED_FOLDER } from "./names.js";

// Reads Zen's zen-sessions.jsonlz4 into a bookmark tree. Zen keeps folder
// nesting (folders[].parentId) only in this file; the tabGroups API exposes
// folders as flat groups, so a subfolder can't be rebuilt from the extension
// APIs alone. Pure code with no browser APIs, so the Node exporter in
// tools/zen-export.mjs and the extension's import page share it.

const MAGIC = "mozLz40\0";

// Mozilla's container: 8-byte magic, u32 LE decompressed size, one LZ4 block.
export function decodeMozLz4(bytes) {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const magic = String.fromCharCode(...src.subarray(0, 8));
  if (magic !== MAGIC) throw new Error("Not a mozLz4 file (wrong header).");
  const size = src[8] | (src[9] << 8) | (src[10] << 16) | (src[11] << 24);
  const out = new Uint8Array(size >>> 0);
  let i = 12;
  let o = 0;

  while (i < src.length) {
    const token = src[i++];
    let literals = token >> 4;
    if (literals === 15) {
      let b;
      do literals += b = src[i++];
      while (b === 255);
    }
    out.set(src.subarray(i, i + literals), o);
    i += literals;
    o += literals;
    if (i >= src.length) break; // the last sequence is literals only

    const offset = src[i] | (src[i + 1] << 8);
    i += 2;
    let match = token & 15;
    if (match === 15) {
      let b;
      do match += b = src[i++];
      while (b === 255);
    }
    match += 4;
    // Byte by byte on purpose: a match may overlap the bytes it is producing.
    for (let from = o - offset, end = o + match; o < end; ) out[o++] = out[from++];
  }

  return new TextDecoder().decode(out.subarray(0, o));
}

export function parseSession(bytes) {
  return JSON.parse(decodeMozLz4(bytes));
}

// Node shapes: { kind: "folder", title, children } and { kind: "tab", title, url }.
// Layout, per Space: [Pinned Tabs] (folders nested as in the sidebar, then loose
// pinned tabs in order), then Tabs (unpinned). Essentials are shared across
// Spaces in Zen, so they get one top-level folder. With a single Space its
// wrapper folder is dropped.
export function buildTree(session) {
  const counts = { tabs: 0, folders: 0, essentials: 0, skipped: 0, spaces: 0 };
  const spaces = (session.spaces ?? []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const folderInfo = new Map();
  for (const folder of [...(session.groups ?? []), ...(session.folders ?? [])]) {
    folderInfo.set(folder.id, { ...folderInfo.get(folder.id), ...folder });
  }

  const essentials = folderNode(ESSENTIAL_FOLDER);
  const perSpace = new Map();
  const spaceFor = (id) => {
    // An unknown Space id falls into the only Space when there is just one.
    const known = spaces.some((s) => s.uuid === id);
    const key = known ? id : spaces.length === 1 ? spaces[0].uuid : "";
    if (!perSpace.has(key)) {
      const space = spaces.find((s) => s.uuid === key);
      perSpace.set(key, {
        node: folderNode(space?.name || "Other tabs"),
        pinned: folderNode(PINNED_FOLDER),
        tabs: folderNode("Tabs"),
      });
    }
    return perSpace.get(key);
  };

  // A folder is placed when it is first needed, parents before children, so
  // the order follows the first tab seen in each. Its Space comes from the
  // folder itself (or its top-level ancestor), not from the tab inside it:
  // some tabs carry no zenWorkspace at all.
  const placed = new Map();
  const folderNodeFor = (id, fallbackSpace) => {
    if (placed.has(id)) return placed.get(id);
    const info = folderInfo.get(id) ?? {};
    const node = folderNode(info.name?.trim() || "Unnamed folder");
    placed.set(id, node);
    counts.folders++;
    const hasParent = info.parentId && folderInfo.has(info.parentId);
    const space = spaceFor(info.workspaceId ?? fallbackSpace);
    const parent = hasParent
      ? folderNodeFor(info.parentId, info.workspaceId ?? fallbackSpace)
      : info.pinned === false ? space.tabs : space.pinned;
    parent.children.push(node);
    return node;
  };

  for (const tab of session.tabs ?? []) {
    const space = spaceFor(tab.zenWorkspace ?? "");
    const parent = tab.zenEssential
      ? essentials
      : tab.groupId && folderInfo.has(tab.groupId)
        ? folderNodeFor(tab.groupId, tab.zenWorkspace ?? "")
        : tab.pinned ? space.pinned : space.tabs;

    // Zen keeps a blank placeholder tab in every folder. It still places the
    // folder above, so an empty folder survives, but it isn't bookmarked.
    if (tab.zenIsEmpty) continue;
    const entry = tab.entries?.[(tab.index ?? tab.entries?.length ?? 1) - 1] ?? tab.entries?.at(-1);
    const url = entry?.url || tab.userTypedValue;
    if (!url || url === "about:blank") {
      counts.skipped++;
      continue;
    }
    parent.children.push({ kind: "tab", title: entry?.title || url, url });
    counts.tabs++;
    if (tab.zenEssential) counts.essentials++;
  }

  // Folders that hold no tab at all (not even the placeholder) still belong in
  // the backup; they go at the end of their parent.
  for (const folder of session.folders ?? []) {
    folderNodeFor(folder.id, folder.workspaceId ?? "");
  }

  const roots = [];
  if (essentials.children.length) roots.push(essentials);
  const used = [...perSpace.values()]
    .map((space) => {
      space.node.children = [space.pinned, space.tabs].filter((f) => f.children.length);
      return space.node;
    })
    .filter((node) => node.children.length);
  counts.spaces = used.length;
  if (used.length === 1) roots.push(...used[0].children);
  else roots.push(...used);

  return { roots, counts };
}

function folderNode(title) {
  return { kind: "folder", title, children: [] };
}

// Netscape bookmark file, the format every browser's "Import bookmarks from
// HTML" accepts.
export function toBookmarksHtml(roots, title = "Zen tabs") {
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const lines = [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    "<TITLE>Bookmarks</TITLE>",
    "<H1>Bookmarks</H1>",
    "<DL><p>",
  ];
  const walk = (nodes, depth) => {
    const pad = "    ".repeat(depth);
    for (const node of nodes) {
      if (node.kind === "tab") {
        lines.push(`${pad}<DT><A HREF="${esc(node.url)}">${esc(node.title)}</A>`);
      } else {
        lines.push(`${pad}<DT><H3>${esc(node.title)}</H3>`, `${pad}<DL><p>`);
        walk(node.children, depth + 1);
        lines.push(`${pad}</DL><p>`);
      }
    }
  };
  walk([{ kind: "folder", title, children: roots }], 1);
  lines.push("</DL><p>", "");
  return lines.join("\n");
}
