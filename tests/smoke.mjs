import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const html=readFileSync("index.html","utf8");
const js=readFileSync("script.js","utf8");
const css=readFileSync("style.css","utf8");
new Function(js);
const ids=[...html.matchAll(/\bid=["']([^"']+)["']/g)].map(x=>x[1]);
assert.deepEqual(ids.filter((id,i)=>ids.indexOf(id)!==i),[],"Duplicate HTML IDs");
for(const id of ["gate","nickname-form","maintenance-screen","shell","page-home","page-catalog","page-detail","page-schedule","page-profile","page-games","page-admin","modal-root","toast"]) assert.ok(ids.includes(id),"Missing "+id);
for(const phrase of ["О нас","Как записаться","Правила","Контакты","Истории,","в которых ты"]) assert.ok(html.includes(phrase),"Missing home content: "+phrase);
for(const feature of ["telegram-auth","verifyOtp","badName","request_booking_episode","story_progress","schedule_templates","review_booking_request_with_reason","set_user_role","user-avatars","deployment-status","countdown","Пользователи","Отзывы"]) assert.ok(js.includes(feature),"Missing core behavior: "+feature);
assert.match(js,/async function boot/);
assert.match(html, /id="admin-view" class="admin-view" hidden/);
assert.match(html, /id="admin-back"[^>]*>← Назад к панели</);
assert.ok(js.includes('$("#admin-menu").hidden=true;$("#admin-view").hidden=false'));
assert.ok(js.includes('$("#admin-view").hidden=true;$("#admin-menu").hidden=false'));
assert.match(css, /\.admin-menu\{display:flex;flex-direction:column/);
assert.match(css, /#modal-root \.modal-actions\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
assert.match(css, /#modal-root #role\{grid-column:1\/-1\}/);
assert.match(css, /#modal-root \.modal-actions \.btn\{box-sizing:border-box;min-width:0/);
assert.match(css, /\.admin-menu button\{display:flex;[\s\S]*width:100%/);
assert.match(js,/async function scheduleAdmin/);
assert.match(js,/async function loadUpcoming/);
assert.match(css,/--berry:/);
assert.match(css,/\.glass/);
assert.match(css,/\.bottom-nav button\.active/);
assert.match(css,/\.snow-layer\.winter/);
assert.doesNotMatch(html,/actor-panel|chats-nav-button|chat-rooms-list/i,"Legacy actor or work-chat UI remains");

assert.match(html, /profile-shortcut-label[^>]*>Профиль</);
assert.match(html, /<h1><span class="hero-title-line">Истории,<\/span><span class="hero-title-line">в которых ты<\/span><em>главный герой<\/em><\/h1>/);
assert.doesNotMatch(html, /hero-orbit/);
assert.doesNotMatch(html, /Истории для тебя|home-stories/);
assert.match(html, /cherry-mark-svg/);
assert.match(html, /aria-label="Две вишни"/);
assert.match(html, /M32 47 C35 34 43 21 51 14/);
assert.match(html, /M32 43 C24 40 16 47 13 58/);
assert.match(html, /M51 16 C58 7 70 7 78 12/);
assert.doesNotMatch(html, /brand-letter/);
assert.match(js, /function renderScheduleTable/);
assert.ok(js.includes('host.innerHTML=renderScheduleTable(days,{},tz,"data-home-slot")'), "Home weekly schedule should render even without available slots");
assert.ok(js.includes('async function schedule(id){') && js.includes('$("#schedule-list").innerHTML=renderScheduleTable(days,{},tz,"data-slot")'));
assert.match(js, /schedule-note/);
for(const genre of ["Детектив","Драма","Мистика","Романтика","Фэнтези","Хоррор"]) assert.ok(js.includes(genre), "Missing genre filter: "+genre);
for(const genre of ["Комедия","Приключения","Триллер","Фантастика"]) assert.ok(js.includes("hiddenGenres") && js.includes(genre), "Hidden genre exclusion missing: "+genre);
assert.match(js, /avatar-image/);
assert.doesNotMatch(js, /(?<!\\$)\\$\\([^()\\n]*\\)\\.forEach/, "Collections must use querySelectorAll, not querySelector");
assert.doesNotMatch(js, /(?<!\\$)\\$\\((?:"[^"]*"|'[^']*')\\)\\.(?:forEach|map|filter|find|some|every|reduce)/, "A single querySelector result must never be treated as a collection");
assert.ok(js.includes('$$(".page").forEach') && js.includes('if(n==="admin"&&!staff())'), "Page navigation must query all pages and guard the admin route");
assert.doesNotMatch(js, /(?<!\\$)\\$\\((?:"[^"]*"|'[^']*')\\)\\.(?:forEach|map|filter|find|some|every|reduce)/, "querySelector must not be used as a collection");
assert.ok(!js.includes('$("[data-page]").forEach') && !js.includes('$(".page").forEach'), "querySelector must not be used as a collection");
assert.ok(css.includes(".profile-head .avatar{") && css.includes("box-shadow:0 0 12px rgba(232,125,190,.82)") && css.includes("border:0;background:transparent"), "Profile photo should have neon glow without a visible frame");
assert.match(css, /profile-head \.profile-avatar-image/);
assert.match(js, /profile-avatar-placeholder/);
assert.ok(js.includes("<span>Пройдено историй</span>"), "Player profile should use the shorter completed stories label");
assert.match(css, /profile-head \.profile-avatar-placeholder\{[\s\S]*display:grid;place-items:center/);
assert.match(js, /Архив историй за неделю/);
assert.match(js, /schedule-table-row/);
assert.match(css, /schedule-table-row/);
assert.match(css, /-webkit-tap-highlight-color:transparent/);


assert.ok(js.includes("Примерная продолжительность одной серии, минут"), "Story editor must identify duration as one episode's approximate duration");
assert.ok(js.includes("◷ ≈ ") && js.includes("Примерная продолжительность одной серии — "), "Catalog must show approximate duration with a clock indicator and explain it is per episode");
assert.ok(!js.includes("(s.duration_minutes||60)"), "Catalog must not invent a default duration when none is set");

console.log("VISHERAL STORIES new-structure smoke checks passed");
console.log("Checked JS syntax, "+ids.length+" unique HTML IDs, Telegram gate, pseudonym, navigation, schedule, profile, reviews, staff controls, and seasonal design.");

assert.ok(js.includes('Записи нет'), "Empty schedule cells should say there are no bookings");
assert.ok(js.includes('В этот день график публикуется в 15:00'), "Schedule should show publication time inside the Monday row");
assert.ok(js.includes('x.title.toLowerCase().includes(q)&&(q||S.genre==="all"'), "Search query should ignore the active genre filter");
assert.match(html, /<h2><span>Расписание<\/span><span>недели<\/span><\/h2>/);
assert.doesNotMatch(js, /График опубликуется автоматически в понедельник в 15:00/);
assert.match(css, /\.btn:has\(\.btn-arrow\)\{position:relative;padding-right:42px\}/);

assert.ok(js.includes('publish_time:"15:00:00"'), "Schedule publication time should be fixed at 15:00");
assert.ok(js.includes('const time="15:00"'), "Schedule editor should save the fixed 15:00 publication time");

assert.ok(js.includes('(times||(i===0?"":\'<span class="schedule-empty">Записи нет</span>\'))'), "Monday publication row must not show an empty-state label");
assert.ok(css.includes(".schedule-empty{display:inline-flex;align-items:center;justify-content:center;min-height:34px") && css.includes("border:1px dashed rgba(213,138,166,.3)"), "Empty schedule labels should retain their subtle dashed frame and compact layout");
assert.ok(css.includes('"Cormorant Garamond"') && css.includes('"Manrope"') && html.includes("family=Cormorant+Garamond") && html.includes("family=Manrope"), "Agreed Cormorant Garamond and Manrope typography should be loaded and used");
assert.ok(css.includes(".home-schedule-heading{display:block;text-align:left"), "Home weekly schedule heading should stay stacked and left aligned");

assert.ok(html.includes("style.css?v=20261209-58") && html.includes("script.js?v=20261209-58"), "Stylesheet and script cache versions should be refreshed");

assert.match(html, /id="gate-bot-link"[^>]*href="https:\/\/t\.me\/VISHERAL_STORIES_bot"/);
assert.ok(html.includes('Войти в приложение <span class="btn-arrow" aria-hidden="true">›</span>'), "Player login button must use the shared simple chevron");
assert.match(js, /Перейди в бота VISHERAL STORIES и нажми «Запустить»/);

assert.match(js, /avatar-upload-trigger/);
assert.match(js, /profile-avatar-wrap/);
assert.ok(js.includes('path=S.user.id+"/avatar"'));
assert.match(js, /bucket\.remove\(\[oldPath\]\)/);
assert.match(css, /\.avatar-add-button/);
assert.ok(js.includes('<span class="avatar-add-symbol">＋</span>'), "Avatar plus should use a separately centered glyph");
assert.ok(css.includes(".avatar-add-symbol{display:block;transform:translateY(-1px)}"), "Avatar plus glyph should sit slightly above center");

assert.match(js, /function syncProfileIdentity\(\)/);
assert.match(js, /saveInlineNickname/);
assert.match(js, /addEventListener\("keydown",e=>\{if\(\(e\.key==="Enter"\|\|e\.keyCode===13\)/, "Keyboard Enter should save the edited nickname");
assert.ok(js.includes("syncProfileIdentity()}"), "Pseudonym changes should update visible profile identity immediately");
assert.ok(js.includes("S.profile.timezone=z;close();profile();"), "Timezone should update local profile state immediately");
assert.ok(js.includes("S.homeScheduleAt=0;"), "Timezone changes should refresh the home schedule immediately");
assert.ok(js.includes("schedule(S.story.id)"), "Timezone changes should refresh the story schedule immediately");


assert.match(css, /\.btn:has\(\.btn-arrow\)\{position:relative;padding-right:42px\}/, "Arrow buttons should reserve text space and establish their own positioning context");
assert.ok(css.includes("right:15px;top:50%;transform:translateY(-58%)"), "Arrow should sit at the right edge and be vertically centered");
assert.match(css, /width:14px;height:22px/, "All button arrows should use the same compact size");

assert.ok(css.includes("font-size:30px") && css.includes("width:14px;height:22px") && css.includes("color:#aa829f"), "Shared button arrows should use the simple muted-color chevron");

assert.ok(js.includes("class=\"user-telegram-link\""),"Telegram data panel itself must be clickable");
assert.ok(js.includes("class=\"user-card-actions\""),"User card should contain the two management actions");
assert.ok(js.includes("p.is_blocked?\"Разблокировать\":\"Заблокировать\""),"Block action should toggle to unblock");
assert.ok(js.includes("p.role===\"admin\"?\"user\":\"admin\""),"Role action should toggle administrator status");
assert.ok(css.includes("#modal-root .user-telegram-link{")&&css.includes("#modal-root .user-card-actions{"),"User card Telegram panel and actions should be styled");

assert.ok(js.includes('function showBlockedGate()') && js.includes('У вас нет доступа к приложению. Вас заблокировал администратор.'), "Blocked users must see a full-app access-denied screen");
assert.ok(js.includes('profile-access-') && js.includes('payload.new?.is_blocked===true'), "An already-open app must be covered immediately when its profile is blocked");
assert.ok(js.includes('$$("[data-user]")'), "Blocked user cards must be clickable");
assert.ok(js.includes('adminSection(next?"blocked":"users")'), "Block and unblock actions must move users between the correct lists");

assert.ok(js.includes('items=[["users","Пользователи"],["stories"'), "Blocked users should be a tab inside Users, not a separate owner-menu section");
assert.ok(js.includes('Пользователи ("+activeTotal+")'), "Users section heading should show the active-user count");
assert.ok(js.includes('data-user-tab="active">Активные ('), "Users view should have an Active tab with the active count");
assert.ok(js.includes('data-user-tab="blocked">Заблокированные ('), "Users view should have a separate Blocked tab");
assert.ok(js.includes('adminSection(next?"blocked":"users")'), "Blocking should open the Blocked tab and unblocking should return to Active users");
assert.ok(css.includes(".user-tabs{display:grid;grid-template-columns:1fr 1fr") && css.includes(".user-tab.active{"), "User tabs should have a clear selected state");
assert.ok(html.includes("style.css?v=20261209-58") && html.includes("script.js?v=20261209-58"), "Users tabs change should refresh cached assets");

assert.ok(js.includes('const canManage=(S.role==="owner"||S.role==="admin")&&p.role!=="owner"'), "Owner and admin must see management controls on non-owner user cards");
assert.ok(!js.includes('user-telegram-arrow'), "Telegram card must not show a decorative arrow");
assert.ok(css.includes("#modal-root .user-card-actions{display:grid!important;grid-template-columns:minmax(0,1fr)!important") && css.includes("white-space:nowrap!important") && css.includes("font-size:13px!important"), "User management buttons should be full-width with single-line labels");

assert.ok(js.includes('if(n==="admin"&&!staff())'), "Ordinary players must be blocked from opening the admin page");
assert.ok(js.includes('async function adminMenu(){if(!staff())'), "Admin menu must independently verify staff role");
assert.ok(js.includes('async function adminSection(s){if(!staff())'), "Admin sections must independently verify staff role");

assert.ok(js.includes("async function storiesAdmin(o)"), "Stories section should open the story creator dashboard");
assert.ok(js.includes("async function storyEditor(o,storyId,focusEpisodeId)"), "Story editor should load story, episode, character and scene data");
assert.ok(js.includes("ed-save-source") && js.includes("Исходный сценарий"), "Story editor should preserve and save the original script separately");
assert.ok(js.includes("background_changes") && js.includes("media_message"), "Story editor should store authored background triggers and media messages");
assert.ok(js.includes("player_gender=male") && js.includes("player_gender=female"), "Character editor should support gender-specific character branches");
assert.ok(js.includes("age_rating") && js.includes("completion_status"), "Story editor should save age rating and completion status");
assert.ok(html.includes("script.js?v=20261209-58") && html.includes("style.css?v=20261209-58"), "Creator changes should refresh cached assets");

assert.ok(js.includes('db.functions.invoke("story-engine"'), "Player chat must invoke the scripted story engine");
assert.ok(js.includes('async function openStoryChat(sessionId,title,viewer="player")'), "Confirmed booking must open a story chat");
assert.ok(html.includes('id="page-chat"') && html.includes('id="chat-input"'), "A minimal temporary chat page must exist");
assert.ok(css.includes(".chat-narration") && css.includes(".chat-character") && css.includes(".chat-player"), "Chat must visually separate narrator, characters and player");

assert.match(js,/async function openStoryChat\(sessionId,title,viewer="player"\)/);
assert.ok(js.includes('action:"owner_start"'),"Owner must explicitly launch the shared session");
assert.ok(js.includes('Чат подготовится за 5 минут до начала'),"Player must wait for owner launch");
assert.ok(js.includes('data-owner-open'),"Owner must see open-chat control for confirmed bookings");
assert.ok(js.includes('storyEventChannel=db.channel'),"Player and owner views must receive shared chat updates");
assert.ok(js.includes('S.chatViewer==="owner"'),"Owner chat must be read-only");

assert.ok(js.includes('session.state?.preload_ready'),"Owner launch control must wait until the five-minute preload is ready");
assert.ok(js.includes('Чат и сценарий подготовятся автоматически за 5 минут до начала'),"Owner booking card must explain five-minute preload");
assert.ok(js.includes('Чат подготовится за 5 минут до начала'),"Player card must wait for owner launch after preload");
