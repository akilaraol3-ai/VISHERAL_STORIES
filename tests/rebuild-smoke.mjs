import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("rebuild/index.html", "utf8");
const js = readFileSync("rebuild/app.js", "utf8");
const css = readFileSync("rebuild/styles.css", "utf8");

new Function(js);
assert.ok(!html.includes("\\n      <section"), "Literal escaped newline found in HTML");
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(x => x[1]);
assert.equal(new Set(ids).size, ids.length, "Duplicate IDs in rebuilt HTML");
for (const id of ["page-home","page-catalog","page-story","page-schedule","page-profile","page-portal","page-info","page-chats","page-chat-room","schedule-story","avatar-upload","chat-send-form"]) {
  assert.ok(ids.includes(id), "Missing rebuilt screen/control: " + id);
}
for (const id of ["booking-confirm","chat-back","chat-send","save-nickname","timezone","logout","profile-shortcut"]) {
  assert.ok(ids.includes(id) && js.includes(id), "Missing wired control: " + id);
}
for (const table of ["stories","story_episodes","story_characters","story_character_private","story_scenes","story_scene_choices","story_sessions","story_session_events","bookings","schedule_slots","actor_availability","session_actor_assignments","chat_rooms","chat_members","chat_messages","info_pages","profiles","user_roles"]) {
  assert.ok(js.includes('"'+table+'"'), "Missing rebuilt data flow: " + table);
}
for (const fn of ["request_booking","review_booking_request","finish_session_chat","list_platform_users","story-engine","booking-notify","manage-user-access"]) {
  assert.ok(js.includes(fn), "Missing rebuilt workflow: " + fn);
}
for (const section of ["loadStoryManager","loadEpisodeManager","loadCharacterManager","loadSceneManager","loadScheduleManager","loadBookingManagement","loadActorManager","loadUserManager","loadInfoManager","loadSessionManager","loadActorAvailability","loadActorAssignments"]) {
  assert.ok(js.includes("function "+section), "Missing management screen: " + section);
}
assert.ok(css.includes(".bottom-nav") && css.includes("position:fixed"), "Fixed navigation styles missing");
assert.doesNotMatch(js, /service_role|sb_secret_[A-Za-z0-9_-]+/i);
console.log("Rebuild smoke tests passed: syntax, markup, navigation, data flows and management screens.");
