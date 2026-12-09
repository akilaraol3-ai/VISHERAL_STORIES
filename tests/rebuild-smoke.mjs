import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("rebuild/index.html", "utf8");
const js = readFileSync("rebuild/app.js", "utf8");
const css = readFileSync("rebuild/styles.css", "utf8");

new Function(js);
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(x => x[1]);
assert.equal(new Set(ids).size, ids.length, "Duplicate IDs in rebuilt HTML");

for (const id of [
  "boot", "auth-gate", "nickname-gate", "blocked-gate", "maintenance-gate",
  "page-home", "page-catalog", "page-story", "page-schedule", "page-games",
  "page-profile", "page-admin", "page-info", "home-links", "genre-filters",
  "story-search", "catalog-stories", "schedule-list", "my-games-list",
  "profile-avatar", "nickname-edit", "timezone-select", "owner-telegram-data",
  "admin-dashboard", "booking-dialog", "review-dialog", "confirm-dialog"
]) assert.ok(ids.includes(id), "Missing v2 screen/control: " + id);

for (const token of [
  "telegram-auth", "set-pseudonym", "request_booking", "booking-notify",
  "app_runtime_status", "list_platform_users", "stories", "story_episodes",
  "schedule_slots", "bookings", "reviews", "profiles", "user_roles",
  "user-avatars", "exit_game_account"
]) assert.ok(js.includes(token), "Missing v2 workflow/data source: " + token);

assert.match(js, /if\(!state\.profile\.pseudonym\)/, "Pseudonym must be required before showing the app");
assert.match(js, /state\.user\.id===OWNER_ID\|\|roles\.includes\("owner"\)/, "Owner role routing missing");
assert.match(js, /state\.role==="player"/, "Player role model missing");
assert.match(js, /function loadAdminDashboard/, "Admin dashboard missing");
assert.match(js, /function askBooking/, "Booking flow missing");
assert.match(js, /function openStory/, "Story detail flow missing");
assert.match(js, /function renderWeek/, "Weekly schedule rendering missing");
assert.match(html, /data-page="games"/, "My games navigation missing");
assert.match(html, /data-info="about"/, "Home information navigation missing");
assert.match(css, /\.bottom-nav\s*\{[^}]*position:fixed/s, "Fixed bottom navigation missing");
assert.match(css, /\.button:active/, "Pressed button state missing");
assert.doesNotMatch(js, /service_role|sb_secret_[A-Za-z0-9_-]+/i, "Privileged key leaked to client");
assert.doesNotMatch(html + js, /page-chats|page-chat-room|actor_availability|session_actor_assignments|chat_rooms|chat_messages/, "Legacy actor/work-chat UI leaked into v2");

console.log("VISHERAL STORIES v2 smoke tests passed: syntax, markup, onboarding, navigation and core workflows.");
