// Saved lists (Firefox for Android, where extensions get no bookmarks): a save
// is kept in storage and exported. Runs against a fake browser API with no
// bookmarks and no windows, as on Android.
//   node test/saves.test.mjs
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import assert from "node:assert";

const EXT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "chromium");

const store = {};
const TABS = [
  { id: 1, windowId: 5, index: 0, url: "https://pin.example/", title: "Pinned", pinned: true, groupId: -1 },
  { id: 2, windowId: 5, index: 1, url: "https://a.example/", title: "A [x] <b>", groupId: -1 },
  { id: 3, windowId: 5, index: 2, url: "https://b.example/?q=1&r=2", title: "B & co", groupId: -1 },
  { id: 4, windowId: 5, index: 3, url: "", title: "Blank", groupId: -1 },
];
globalThis.browser = {
  storage: {
    local: {
      async get(defaults) {
        const out = {};
        for (const [k, v] of Object.entries(defaults)) out[k] = k in store ? structuredClone(store[k]) : v;
        return out;
      },
      async set(patch) {
        Object.assign(store, structuredClone(patch));
      },
    },
  },
  tabs: {
    async query(filter) {
      return TABS.filter((t) => filter.windowId == null || t.windowId === filter.windowId);
    },
  },
  runtime: {},
};

const { canBookmark } = await import(pathToFileURL(`${EXT}/lib/api.js`));
const { collect } = await import(pathToFileURL(`${EXT}/lib/collect.js`));
const S = await import(pathToFileURL(`${EXT}/lib/saves.js`));

let failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (error) {
    failures++;
    console.log(`FAIL  ${name}\n  ${error.message}`);
  }
}

await check("no bookmarks API means saved lists", () => assert.strictEqual(canBookmark, false));

const plan = await collect("all", null);
await check("collect works without the windows API", () => {
  assert.strictEqual(plan.counts.tabs, 3);
  assert.strictEqual(plan.counts.skipped, 1);
  assert.strictEqual(plan.windows.length, 1);
});

const first = await S.addSave(plan, { name: "First", groupPlacement: "top" });
const second = await S.addSave(plan, { name: "Second/Two", groupPlacement: "top" });
await check("saves are stored newest first", async () => {
  const saves = await S.listSaves();
  assert.deepStrictEqual(saves.map((s) => s.name), ["Second/Two", "First"]);
  assert.strictEqual(S.tabsOf(saves[0]).length, 3);
  assert.strictEqual(saves[0].windows[0].nodes[0].kind, "pinned");
});

await check("bookmarks file has the parent folder, the save and the pinned folder", () => {
  const html = S.toBookmarksFile([first], "TabsExplode Saved Tabs");
  assert.match(html, /^<!DOCTYPE NETSCAPE-Bookmark-file-1>/);
  const order = ["TabsExplode Saved Tabs", "First", "[Pinned Tabs]", "https://pin.example/", "https://a.example/"].map((t) => html.indexOf(t));
  assert.ok(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1])), String(order));
  assert.match(html, /HREF="https:\/\/b\.example\/\?q=1&amp;r=2">B &amp; co</);
  assert.match(html, />A \[x\] &lt;b&gt;</);
});

await check("markdown escapes brackets in titles", () => {
  const md = S.toMarkdown([first]);
  assert.match(md, /^# First/);
  assert.match(md, /## \[Pinned Tabs\]/);
  assert.match(md, /- \[A \\\[x\\\] <b>\]\(https:\/\/a\.example\/\)/);
});

await check("text and links", () => {
  assert.match(S.toText([first]), /B & co\nhttps:\/\/b\.example\/\?q=1&r=2/);
  assert.strictEqual(S.toLinks([first, second]).trim().split("\n").length, 6);
});

await check("JSON round-trips", () => {
  const data = JSON.parse(S.toJson([first]));
  assert.strictEqual(data.saves[0].name, "First");
});

await check("delete removes only that save", async () => {
  await S.deleteSave(second.id);
  assert.deepStrictEqual((await S.listSaves()).map((s) => s.name), ["First"]);
});

if (failures) {
  console.log(`\n${failures} failed`);
  process.exit(1);
}
console.log("\nall passed");
