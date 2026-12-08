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

const fixedNow = new Date("2026-12-09T17:00:00.000Z");
const week = utils.getWeekBoundsForTimeZone("America/New_York", fixedNow);
assert.equal(week.start.toISOString(), "2026-12-07T05:00:00.000Z");
assert.equal(week.end.toISOString(), "2026-12-14T05:00:00.000Z");
assert.equal(week.localMonday.toISOString(), "2026-12-07T00:00:00.000Z");
assert.equal(
  utils.zonedDateTimeInputToUtc("2026-12-09T12:30", "America/New_York").toISOString(),
  "2026-12-09T17:30:00.000Z"
);
assert.equal(utils.zonedDateTimeInputToUtc("not-a-date", "UTC").toString(), "Invalid Date");
