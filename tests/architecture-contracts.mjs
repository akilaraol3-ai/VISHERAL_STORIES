import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("index.html", "utf8");
const js = readFileSync("script.js", "utf8");
const css = readFileSync("style.css", "utf8") + "\n" + readFileSync("reference.css", "utf8");

const checks = [];
function check(name, assertion) {
  assertion();
  checks.push(name);
}

// Source-level contracts complement, but do not replace, browser/device tests.

check("Extracted utility module is loaded before the application", () => {
  assert.match(html, /app-utils\.js\?v=[^"']+["'][^>]*defer/);
  assert.ok(html.indexOf("app-utils.js") < html.indexOf("script.js"), "Utility script must load before the application script");
  assert.match(js, /const \{ formatStoryDuration, escapeChatHtml, containsProfanity, getWeekBoundsForTimeZone, zonedDateTimeInputToUtc \} = window\.VishUtils/);
  assert.doesNotMatch(js, /function (?:formatStoryDuration|escapeChatHtml)\s*\(/);
  assert.match(js, /containsProfanity/);
  assert.doesNotMatch(js, /function containsProfanity\s*\(/);
});

check("Core application screens are present", () => {
  for (const id of [
    "home-page", "story-page", "profile-page", "owner-panel-page",
    "actor-panel-page", "chats-page", "owner-users-page"
  ]) assert.match(html, new RegExp(`id=["']${id}["']`), id + " is missing");
});

check("All six information sections remain wired", () => {
  for (const slug of ["about", "booking", "staff", "rules", "faq", "contacts"]) {
    assert.ok(js.includes(slug), "Information section missing: " + slug);
  }
  assert.match(js, /from\(["']info_pages["']\)/);
  assert.match(js, /function loadInfoPages\s*\(/);
  assert.match(js, /function openInfoPage\s*\(/);
});

check("Owner identity and maintenance bypass are preserved", () => {
  assert.match(js, /const \{ formatStoryDuration, escapeChatHtml, containsProfanity, getWeekBoundsForTimeZone, zonedDateTimeInputToUtc \} = window\.VishUtils/);
  assert.match(js, /function isPlatformOwner\s*\(/);
  assert.match(js, /if \(isPlatformOwner\(\)\)/);
});

check("Navigation has a stable active-state contract", () => {
  assert.match(js, /function setBottomNavActive\s*\(/);
  assert.match(js, /setAttribute\(["']aria-current["'],\s*["']page["']\)/);
  assert.match(css, /\.bottom-nav\s*\{[^}]*position\s*:\s*fixed/s);
  assert.match(css, /\.bottom-nav a\.active[^}]*background/s);
});

check("Profile image upload keeps validation and storage flow", () => {
  assert.match(js, /avatarFileInput\.addEventListener\(["']change["']/);
  assert.match(js, /avatarFileInput\.click\(\)/);
  assert.match(js, /\.from\(["']user-avatars["']\)/);
  assert.match(js, /file\.size\s*>\s*5\s*\*\s*1024\s*\*\s*1024/);
  assert.match(js, /update\(\{\s*avatar_url:\s*avatarUrl\s*\}\)/);
});

check("Schedule, booking and actor availability remain connected", () => {
  assert.match(js, /getWeekBoundsForTimeZone\(getUserTimeZone\(\)\)/);
  assert.match(js, /function loadScheduleSlots\s*\(/);
  assert.match(js, /\.from\(["']schedule_slots["']\)/);
  assert.match(js, /rpc\(["']request_booking["']/);
  assert.match(js, /\.from\(["']actor_availability["']\)/);
});

check("Chat navigation, room loading and messages remain connected", () => {
  assert.match(js, /function canUseChats\s*\(/);
  assert.match(js, /async function showChats\s*\([\s\S]*?await loadChatRooms\(\)/);
  assert.match(js, /async function loadChatRooms\s*\(/);
  assert.match(js, /\.from\(["']chat_rooms["']\)/);
  assert.match(js, /\.from\(["']chat_messages["']\)/);
  assert.match(js, /function stopChatRealtime\s*\(/);
});

check("Story authoring and session engine remain wired", () => {
  for (const table of [
    "stories", "story_episodes", "story_characters", "story_scenes",
    "story_scene_choices", "story_sessions", "story_session_events"
  ]) assert.ok(js.includes('"' + table + '"'), "Missing data access for " + table);
  assert.match(js, /functions\.invoke\(["']story-engine["']/);
});

check("Client bundle contains no privileged Supabase secret", () => {
  assert.doesNotMatch(js, /service_role|sb_secret_[A-Za-z0-9_-]+/i);
  assert.match(js, /sb_publishable_/);
});

console.log("VISHERAL STORIES architecture contracts passed: " + checks.length);
for (const name of checks) console.log("✓ " + name);
