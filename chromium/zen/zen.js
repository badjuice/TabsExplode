import { api } from "../lib/api.js";
import { getSettings, resolveRootId } from "../lib/settings.js";
import { parseSession, buildTree } from "../lib/zensession.js";

const el = (id) => document.getElementById(id);
const summary = el("summary");
const note = el("note");
const saveButton = el("save");
const status = el("status");

let tree = null;

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function timestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return (
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}.${pad(now.getMinutes())}`
  );
}

async function destination() {
  const settings = await getSettings();
  const rootId = await resolveRootId(settings);
  const [root] = await api.bookmarks.get(rootId);
  return { rootId, settings, label: `${root.title} / ${settings.containerName}` };
}

el("file").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  saveButton.disabled = true;
  note.hidden = true;
  if (!file) return;
  try {
    tree = buildTree(parseSession(await file.arrayBuffer()));
  } catch (error) {
    tree = null;
    summary.textContent = `Could not read that file: ${error.message}`;
    return;
  }
  const { tabs, folders, essentials, spaces, skipped } = tree.counts;
  summary.textContent = `Save ${plural(tabs, "tab")} in ${plural(folders, "folder")}`;
  const notes = [];
  if (essentials) notes.push(`${plural(essentials, "Essential")} included.`);
  if (spaces > 1) notes.push(`Each of the ${spaces} Spaces gets its own folder.`);
  if (skipped) notes.push(`${plural(skipped, "tab")} without an address will be skipped.`);
  note.textContent = notes.join(" ");
  note.hidden = notes.length === 0;
  saveButton.disabled = tabs === 0;
});

// Awaited one at a time on purpose, as in lib/write.js: bookmarks are ordered
// by insertion.
async function writeNodes(parentId, nodes) {
  let written = 0;
  for (const node of nodes) {
    if (node.kind === "tab") {
      await api.bookmarks.create({ parentId, title: node.title, url: node.url });
      written++;
    } else {
      const folder = await api.bookmarks.create({ parentId, title: node.title });
      written += await writeNodes(folder.id, node.children);
    }
  }
  return written;
}

saveButton.addEventListener("click", async () => {
  if (!tree) return;
  saveButton.disabled = true;
  saveButton.textContent = "Saving…";
  try {
    const { rootId, settings } = await destination();
    const children = await api.bookmarks.getChildren(rootId);
    const container =
      children.find((child) => !child.url && child.title === settings.containerName) ??
      (await api.bookmarks.create({ parentId: rootId, title: settings.containerName }));
    const session = await api.bookmarks.create({ parentId: container.id, title: `${timestamp()} Zen` });
    const written = await writeNodes(session.id, tree.roots);
    summary.textContent = `Saved ${plural(written, "bookmark")}.`;
    status.textContent = "Done. Check Bookmarks → Manage Bookmarks.";
    saveButton.textContent = "Saved";
  } catch (error) {
    summary.textContent = `The save failed: ${error.message}`;
    saveButton.textContent = "Save bookmarks";
    saveButton.disabled = false;
  }
});

destination().then(
  ({ label }) => (el("destination").textContent = label),
  () => (el("destination").textContent = "your bookmarks"),
);
