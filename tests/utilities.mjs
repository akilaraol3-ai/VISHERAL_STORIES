import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = readFileSync("app-utils.js", "utf8");
const context = { console };
vm.runInNewContext(source, context, { filename: "app-utils.js" });

const utils = context.VishUtils;
assert.ok(utils, "Utility API was not exposed");
assert.equal(utils.formatStoryDuration(null), "Уточняется");
assert.equal(utils.formatStoryDuration("invalid"), "Уточняется");
assert.equal(utils.formatStoryDuration(0), "Уточняется");
assert.equal(utils.formatStoryDuration(45), "≈ 45 мин");
assert.equal(utils.formatStoryDuration(60), "≈ 1 ч");
assert.equal(utils.formatStoryDuration(90), "≈ 1,5 ч");
assert.equal(utils.escapeChatHtml(null), "");
assert.equal(
  utils.escapeChatHtml(`<script title="x">&'hello'</script>`),
  "&lt;script title=&quot;x&quot;&gt;&amp;&#39;hello&#39;&lt;/script&gt;"
);

console.log("VISHERAL STORIES utility tests passed");

assert.equal(utils.containsProfanity("Акила"), false);
assert.equal(utils.containsProfanity("Visheral_2026"), false);
assert.equal(utils.containsProfanity("хуйня"), true);
assert.equal(utils.containsProfanity("xуйн"), true);
assert.equal(utils.containsProfanity("f.u.c.k"), true);
assert.equal(utils.containsProfanity(null), false);
assert.equal(Object.isFrozen(utils), true);
