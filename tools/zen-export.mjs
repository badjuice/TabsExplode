// Writes every Zen tab (Essentials, pinned, folders and subfolders, normal
// tabs) to a bookmarks.html that any browser can import. Reads the session file
// directly, so it works with Zen open or closed and needs no extension.
//   node tools/zen-export.mjs [zen-sessions.jsonlz4] [out.html]
// With no arguments it finds the default profile of a Flatpak or native Zen
// install and writes ~/Downloads/zen-bookmarks-<date>.html.
import { readFile, writeFile, access } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { parseSession, buildTree, toBookmarksHtml } = await import(
  pathToFileURL(join(ROOT, "chromium", "lib", "zensession.js")).href
);

const ZEN_DIRS = [
  join(homedir(), ".var", "app", "app.zen_browser.zen", ".zen"),
  join(homedir(), ".zen"),
];

const exists = (path) => access(path).then(() => true, () => false);

// installs.ini names the profile the installed build actually opens;
// profiles.ini's Default= can point at a stale one.
async function defaultSessionFile() {
  for (const dir of ZEN_DIRS) {
    for (const ini of ["installs.ini", "profiles.ini"]) {
      const text = await readFile(join(dir, ini), "utf8").catch(() => "");
      for (const [, path] of text.matchAll(/^(?:Default|Path)=(.+)$/gm)) {
        const file = join(dir, path.trim(), "zen-sessions.jsonlz4");
        if (await exists(file)) return file;
      }
    }
  }
  throw new Error("No Zen profile found. Pass the path to zen-sessions.jsonlz4.");
}

const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const stamp =
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
  `${pad(now.getHours())}.${pad(now.getMinutes())}`;
const input = process.argv[2] ?? (await defaultSessionFile());
const output = process.argv[3] ?? join(homedir(), "Downloads", `zen-bookmarks-${stamp.replace(/[ .]/g, "-")}.html`);

const { roots, counts } = buildTree(parseSession(await readFile(input)));
await writeFile(output, toBookmarksHtml(roots, `Zen tabs ${stamp}`), "utf8");

console.log(`read  ${input}`);
console.log(`wrote ${output}`);
console.log(
  `${counts.tabs} tabs (${counts.essentials} essential), ${counts.folders} folders, ` +
    `${counts.spaces} space(s), ${counts.skipped} skipped without an address`,
);
