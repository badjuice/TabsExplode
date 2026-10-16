// Exercises the Zen session reader: the mozLz4 decoder and the folder tree.
//   node test/zensession.test.mjs
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { decodeMozLz4, buildTree, toBookmarksHtml } = await import(
  pathToFileURL(join(ROOT, "chromium", "lib", "zensession.js")).href
);

// mozLz4 header + one hand-built LZ4 block: literals "abc", then a match of
// length 6 at offset 3 (overlapping), then the final literals "!".
const text = "abcabcabc!";
const block = [0x32, 0x61, 0x62, 0x63, 0x03, 0x00, 0x10, 0x21];
const file = new Uint8Array([
  ...new TextEncoder().encode("mozLz40\0"),
  text.length, 0, 0, 0,
  ...block,
]);
assert.strictEqual(decodeMozLz4(file), text);
assert.throws(() => decodeMozLz4(new Uint8Array(16)), /mozLz4/);

const tab = (url, extra = {}) => ({ entries: [{ url, title: url.toUpperCase() }], index: 1, ...extra });
const session = {
  spaces: [
    { uuid: "s1", name: "Work", position: 0 },
    { uuid: "s2", name: "Home", position: 1 },
  ],
  folders: [
    { id: "f1", name: "Parent", workspaceId: "s1", pinned: true },
    { id: "f2", name: "Child", parentId: "f1", workspaceId: "s1", pinned: true },
    { id: "f3", name: "Empty", workspaceId: "s2", pinned: true },
  ],
  groups: [],
  tabs: [
    tab("https://ess", { zenEssential: true, pinned: true }),
    tab("https://p1", { pinned: true, groupId: "f1", zenWorkspace: "s1" }),
    tab("about:blank", { pinned: true, groupId: "f2", zenIsEmpty: true }),
    tab("https://c1", { pinned: true, groupId: "f2" }),
    tab("https://loose", { pinned: true, zenWorkspace: "s1" }),
    tab("https://normal", { zenWorkspace: "s2" }),
  ],
};

const { roots, counts } = buildTree(session);
assert.deepStrictEqual(counts, { tabs: 5, folders: 3, essentials: 1, skipped: 0, spaces: 2 });
const shape = (nodes) =>
  nodes.map((n) => (n.kind === "tab" ? n.url : { [n.title]: shape(n.children) }));
assert.deepStrictEqual(shape(roots), [
  { "[Essential Tabs]": ["https://ess"] },
  { Work: [{ "[Pinned Tabs]": [{ Parent: ["https://p1", { Child: ["https://c1"] }] }, "https://loose"] }] },
  { Home: [{ "[Pinned Tabs]": [{ Empty: [] }] }, { Tabs: ["https://normal"] }] },
]);

// A single Space drops its wrapper folder.
const single = buildTree({ ...session, spaces: [session.spaces[0]], folders: session.folders.slice(0, 2) });
assert.deepStrictEqual(shape(single.roots).map((n) => Object.keys(n)[0]), ["[Essential Tabs]", "[Pinned Tabs]", "Tabs"]);

const html = toBookmarksHtml([{ kind: "tab", title: 'a<b>"c"', url: "https://x/?a=1&b=2" }]);
assert.match(html, /HREF="https:\/\/x\/\?a=1&amp;b=2">a&lt;b&gt;&quot;c&quot;</);

console.log("all green");
