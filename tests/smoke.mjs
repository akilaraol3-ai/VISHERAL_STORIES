import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html=readFileSync("index.html","utf8");
const js=readFileSync("script.js","utf8");
const css=readFileSync("style.css","utf8");

new Function(js);
const ids=[...html.matchAll(/\\bid=["']([^"']+)["']/g)].map(x=>x[1]);
assert.deepEqual(ids.filter((id,i)=>ids.indexOf(id)!==i),[],"Duplicate HTML IDs");
for(const id of ["gate","nickname-form","maintenance-screen","shell","page-home","page-catalog","page-detail","page-schedule","page-profile","page-games","page-admin","modal-root","toast"]) assert.ok(ids.includes(id),"Missing "+id);
for(const phrase of ["О нас","Как записаться","Правила","Контакты","Истории, в которых"]) assert.ok(html.includes(phrase),"Missing home content: "+phrase);
for(const feature of ["telegram-auth","verifyOtp","containsProfanity","request_booking_episode","story_progress","schedule_templates","review_booking_request_with_reason","set_user_role","user-avatars","deployment-status","countdown","Пользователи","Отзывы"]) assert.ok(js.includes(feature),"Missing core behavior: "+feature);
assert.match(js,/async function authenticate/);
assert.match(js,/async function scheduleAdmin/);
assert.match(js,/async function loadUpcoming/);
assert.match(css,/--berry:/);
assert.match(css,/\.glass/);
assert.match(css,/\.bottom-nav button\.active/);
assert.match(css,/\.snow-layer\.winter/);
assert.doesNotMatch(html,/actor-panel|chats-nav-button|chat-rooms-list/i,"Legacy actor or work-chat UI remains");
console.log("VISHERAL STORIES new-structure smoke checks passed");
console.log("Checked JS syntax, "+ids.length+" unique IDs, Telegram gate, pseudonym, player navigation, schedule, profile, reviews, admin/owner controls, and seasonal design.");
