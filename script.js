document.addEventListener("DOMContentLoaded",()=>{
"use strict";
const URL="https://dmrdicmbqkymxlmyztau.supabase.co",KEY="sb_publishable_DYp1cVFq26YDwg0OYJlBZQ_A29DK0mS";
const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true}}),tg=window.Telegram?.WebApp;
tg?.ready();tg?.expand();
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const S={user:null,profile:null,role:"user",stories:[],story:null,slots:[],genre:"all",tab:"active",ratings:{},countdownTimer:null,homeScheduleAt:0,upcomingAt:0,accessChannel:null};
function weekDates(tz){const p=new Intl.DateTimeFormat("en-US",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=Object.fromEntries(p.map(x=>[x.type,x.value]));const base=new Date(Date.UTC(Number(v.year),Number(v.month)-1,Number(v.day)));const dow=base.getUTCDay()||7;base.setUTCDate(base.getUTCDate()-dow+1);return Array.from({length:7},(_,i)=>new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth(),base.getUTCDate()+i)))}function dayLabel(d){return d.toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"})}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const notify=m=>{let e=$("#toast");e.textContent=m;e.classList.add("show");setTimeout(()=>e.classList.remove("show"),2800)};
const close=()=>$("#modal-root").innerHTML="";
const modal=h=>{$("#modal-root").innerHTML='<div class="modal-backdrop"><div class="modal">'+h+'</div></div>';$("#modal-root").firstElementChild.onclick=e=>{if(e.target.classList.contains("modal-backdrop"))close()}};
const staff=()=>["owner","admin"].includes(S.role),zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"Europe/Moscow",zoneLabel=z=>({"Europe/Kaliningrad":"Калининград","Europe/Moscow":"Москва","Europe/Samara":"Самара","Asia/Yekaterinburg":"Екатеринбург","Asia/Omsk":"Омск","Asia/Novosibirsk":"Новосибирск","Asia/Krasnoyarsk":"Красноярск","Asia/Irkutsk":"Иркутск","Asia/Yakutsk":"Якутск","Asia/Vladivostok":"Владивосток","Europe/Kyiv":"Киев","Europe/Minsk":"Минск","Asia/Almaty":"Алматы","Asia/Aqtau":"Актау","Asia/Aqtobe":"Актобе","Asia/Atyrau":"Атырау","Asia/Oral":"Уральск"}[z]||z);
const show=n=>{if(n==="admin"&&!staff()){notify("Панель доступна только владельцу и администраторам.");n="profile"}$(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+n));$$(".bottom-nav button").forEach(x=>x.classList.toggle("active",x.dataset.page===n||(n==="detail"&&x.dataset.page==="catalog")||(n==="schedule"&&x.dataset.page==="catalog")));$("#home-links").hidden=n!=="home";window.scrollTo(0,0);if(n==="home"){loadUpcoming();loadHomeSchedule()}if(n==="profile")profile();if(n==="games")games();if(n==="admin")adminMenu()};
const gate=(h,p)=>{$("#gate-title").innerHTML=h;$("#gate-copy").textContent=p;$("#gate").classList.remove("gate-loading")};
function showBlockedGate(){$("#shell").hidden=true;$("#maintenance-screen").hidden=true;$("#nickname-form").hidden=true;$("#gate").hidden=false;gate("Доступ<br><em>заблокирован</em>","У вас нет доступа к приложению. Вас заблокировал администратор.");}
function badName(v){let n=v.toLowerCase().replace(/ё/g,"е").replace(/[^a-zа-я0-9]+/g," ");let blocked=["\\u0445\\u0443\\u0439","\\u043f\\u0438\\u0437\\u0434","\\u0435\\u0431","\\u0431\\u043b\\u044f","\\u0441\\u0443\\u043a","\\u043c\\u0443\\u0434","\\u0433\\u0430\\u043d\\u0434","\\u0448\\u043b\\u044e","\\u0437\\u0430\\u043b\\u0443\\u043f","\\u0434\\u043e\\u043b\\u0431","\\u0443\\u0435\\u0431","\\u043f\\u0438\\u0434\\u043e\\u0440"];return blocked.some(x=>n.includes(JSON.parse('"'+x+'"')))}
async function profileLoad(hint){let r=await db.from("profiles").select("*").eq("id",S.user.id).single();if(r.error)throw r.error;S.profile=r.data;let roles=await db.from("user_roles").select("role").eq("user_id",S.user.id);let rs=new Set((roles.data||[]).map(x=>x.role));S.role=rs.has("owner")?"owner":rs.has("admin")?"admin":S.profile.role==="owner"?"owner":S.profile.role==="admin"?"admin":hint==="owner"?"owner":"user";if(!S.profile.timezone){let z=zone();let saved=await db.from("profiles").update({timezone:z}).eq("id",S.user.id);if(!saved.error)S.profile.timezone=z}}
async function maintenance(){let r=await db.from("app_runtime_status").select("maintenance_mode").eq("id",1).maybeSingle();if(r.error)throw r.error;if(r.data?.maintenance_mode&&S.role!=="owner"){$("#gate").hidden=true;$("#shell").hidden=true;$("#maintenance-screen").hidden=false;return true}$("#maintenance-screen").hidden=true;return false}
async function boot(){if(!tg?.initData){gate("Открой приложение<br><em>через Telegram</em>","Перейди в бота VISHERAL STORIES и нажми «Запустить».");$("#gate-bot-link").hidden=false;return}gate("Проверяем вход","Секунду…");$("#gate").classList.add("gate-loading");let a=await db.functions.invoke("telegram-auth",{body:{initData:tg.initData}});if(a.data?.blocked){showBlockedGate();return}if(a.error||a.data?.error||!a.data?.token_hash)throw Error(a.data?.error||a.error?.message||"Ошибка проверки Telegram");let v=await db.auth.verifyOtp({token_hash:a.data.token_hash,type:"magiclink"});if(v.error)throw v.error;let u=await db.auth.getUser();if(u.error)throw u.error;S.user=u.data.user;await profileLoad(a.data.app_role);S.accessChannel=db.channel("profile-access-"+S.user.id).on("postgres_changes",{event:"UPDATE",schema:"public",table:"profiles",filter:"id=eq."+S.user.id},payload=>{if(payload.new?.is_blocked===true)showBlockedGate()}).subscribe();await applyAppearance();if(S.profile.is_blocked){showBlockedGate();return}if(await maintenance())return;if(!S.profile.pseudonym){$("#nickname-form").hidden=false;gate("Добро пожаловать<br><em>в VISHERAL STORIES</em>","Придумай псевдоним — он будет виден в профиле и отзывах.");return}enter()}
async function nickname(v){v=v.trim().replace(/\\s+/g," ");if(v.length<2||v.length>24)throw Error("Псевдоним должен содержать от 2 до 24 символов.");if(badName(v))throw Error("Этот псевдоним нельзя использовать. Попробуй другой.");let r=await db.functions.invoke("set-pseudonym",{body:{nickname:v}});if(r.error||r.data?.error)throw Error(r.data?.error||r.error?.message||"Не удалось сохранить псевдоним.");S.profile.pseudonym=v;S.profile.username=v;syncProfileIdentity()}
function syncProfileIdentity(){const name=S.profile?.pseudonym||"V";const heading=$("#profile-card .profile-head h2");if(heading)heading.textContent=name;const profileInitial=$("#profile-card .profile-avatar-placeholder");if(profileInitial)profileInitial.textContent=name[0].toUpperCase();const input=$("#nick-inline");if(input&&input.disabled)input.value=name;const avatar=$("#header-avatar");if(avatar&&!avatar.querySelector("img"))avatar.textContent=name[0].toUpperCase()}
$("#nickname-form").onsubmit=async e=>{e.preventDefault();const b=$("#nickname-form button[type=submit]");b.disabled=true;b.textContent="Сохраняем…";$("#nickname-error").textContent="";try{await nickname($("#nickname-input").value);enter()}catch(x){$("#nickname-error").textContent=x.message}finally{b.disabled=false;b.innerHTML='Войти в приложение <span class="btn-arrow">›</span>'}};
async function applyAppearance(){let r=await db.from("app_appearance_settings").select("season").eq("id",1).maybeSingle();let season=r.data?.season||"winter";document.body.dataset.season=season;$("#season-effects").classList.toggle("winter",season==="winter")}
function enter(){
 $("#gate").hidden=true;$("#shell").hidden=false;
 $("#header-avatar").textContent=(S.profile.pseudonym||"V")[0].toUpperCase();
 if(S.profile.avatar_url)$("#header-avatar").innerHTML='<img class="avatar-image" src="'+esc(S.profile.avatar_url)+'" alt="Фото профиля">';
 loadStories();show("home")
}
async function loadUpcoming(){
 const r=await db.from("bookings").select("id,stories(title,cover_url),story_episodes(episode_number,title),schedule_slots(start_at)").eq("user_id",S.user.id).eq("status","confirmed").gt("schedule_slots.start_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(1);
 const host=$("#upcoming-content"),b=r.data?.[0];
 if(r.error||!b){if(S.countdownTimer){clearInterval(S.countdownTimer);S.countdownTimer=null}host.innerHTML='<p class="muted">Выбери историю из каталога и найди своё время для прохождения.</p><button class="btn outline" data-page="catalog">Выбрать историю <span class="btn-arrow">›</span></button>';host.querySelector("button").onclick=()=>show("catalog");return}
 const when=b.schedule_slots?.start_at;
 host.innerHTML=(b.stories?.cover_url?'<img src="'+esc(b.stories.cover_url)+'" style="width:100%;height:135px;object-fit:cover;border-radius:15px;margin:8px 0">':"")+'<h2>'+esc(b.stories?.title)+'</h2><p class="muted">'+esc(b.story_episodes?(b.story_episodes.episode_number+". "+b.story_episodes.title):"История")+' · '+(when?new Date(when).toLocaleString("ru-RU",{dateStyle:"long",timeStyle:"short",timeZone:S.profile.timezone||zone()}):"Время уточняется")+'</p><p id="countdown" class="eyebrow"></p>';
 if(when){if(S.countdownTimer)clearInterval(S.countdownTimer);const tick=()=>{const el=$("#countdown");if(!el)return;let d=new Date(when)-new Date();if(d<=0){el.textContent="ВРЕМЯ НАСТАЛО";return}let days=Math.floor(d/86400000),h=Math.floor(d%86400000/3600000),m=Math.floor(d%3600000/60000),s=Math.floor(d%60000/1000);el.textContent="ДО НАЧАЛА: "+(days?days+" д ":"")+h+" ч "+m+" мин "+s+" сек"};tick();S.countdownTimer=setInterval(tick,30000)}
}
function renderScheduleTable(days,groups,tz,buttonAttr){
 const rows=days.map((d,i)=>{
  const key=d.toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"});
  const date=d.toLocaleDateString("ru-RU",{day:"numeric",month:"long",timeZone:"UTC"});
  const weekday=d.toLocaleDateString("ru-RU",{weekday:"long",timeZone:"UTC"});
  const slots=groups[key]||[];
  const times=slots.map(x=>'<button class="slot '+(["full","closed"].includes(x.status)?"busy":"")+'" '+buttonAttr+'="'+x.id+'" '+(["full","closed"].includes(x.status)?"disabled":"")+'>'+new Date(x.start_at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:tz})+'</button>').join("");
  return '<div class="schedule-table-row"><div class="schedule-date"><b>'+esc(date)+'</b><span>'+esc(weekday)+'</span></div><div class="schedule-times">'+(i===0?'<span class="schedule-publish-note">В этот день график публикуется в 15:00</span>':"")+(times||(i===0?"":'<span class="schedule-empty">Записи нет</span>'))+'</div></div>';
 }).join("");
 return '<div class="schedule-table" role="table" aria-label="Расписание недели">'+rows+'</div>';
}
async function loadHomeSchedule(){
 const host=$("#home-schedule");if(!host)return;
 if(Date.now()-S.homeScheduleAt<20000&&host.dataset.loaded==="1")return;
 const tz=S.profile.timezone||zone(),days=weekDates(tz),emptyGroups={};
 host.innerHTML=renderScheduleTable(days,emptyGroups,tz,"data-home-slot");
 host.dataset.loaded="0";
 try{
  const r=await db.rpc("get_public_schedule");
  if(r.error){
   host.insertAdjacentHTML("beforeend",'<p class="muted schedule-note">Пока нет опубликованных свободных окон.</p>');
   console.warn("get_public_schedule:",r.error);
   return;
  }
  const groups={};
  (r.data||[]).forEach(x=>{let k=new Date(x.start_at).toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:tz});(groups[k]??=[]).push(x)});
  host.innerHTML=renderScheduleTable(days,groups,tz,"data-home-slot");
  host.dataset.loaded="1";S.homeScheduleAt=Date.now();
  $$("#home-schedule [data-home-slot]").forEach(b=>b.onclick=()=>{modal('<h2>Сначала выбери историю</h2><p class="muted">Выбери историю, и после этого сможешь выбрать свободное время.</p><div class="modal-actions"><button class="btn outline" id="home-slot-cancel">Отмена</button><button class="btn primary" id="home-slot-catalog">К историям <span class="btn-arrow">›</span></button></div>');$("#home-slot-cancel").onclick=close;$("#home-slot-catalog").onclick=()=>{close();show("catalog")}});
 }catch(e){
  host.insertAdjacentHTML("beforeend",'<p class="muted schedule-note">Пока нет опубликованных свободных окон.</p>');
  console.warn("loadHomeSchedule:",e);
 }
}
async function loadStories(){let r=await db.from("stories").select("id,title,description,genre,duration_minutes,cover_url,status,completion_status,price_amount,price_currency").in("status",["published","archived"]).order("sort_order");if(r.error){notify(r.error.message);return}S.stories=r.data||[];let rv=await db.from("reviews").select("story_id,rating");S.ratings={};(rv.data||[]).forEach(x=>{let v=S.ratings[x.story_id]||(S.ratings[x.story_id]={sum:0,count:0});v.sum+=Number(x.rating);v.count++});const standardGenres=["Детектив","Драма","Мистика","Романтика","Фэнтези","Хоррор"];const hiddenGenres=["Комедия","Приключения","Триллер","Фантастика"];const storedGenres=[...new Set(S.stories.flatMap(x=>x.genre||[]))];const gs=[...standardGenres,...storedGenres.filter(g=>!hiddenGenres.some(x=>x.toLowerCase()===String(g).toLowerCase())&&!standardGenres.some(x=>x.toLowerCase()===String(g).toLowerCase()))];$("#genre-filters").innerHTML='<button class="chip selected" data-g="all">Все</button>'+gs.map(g=>'<button class="chip" data-g="'+esc(g)+'">'+esc(g)+'</button>').join("");$$("[data-g]").forEach(b=>b.onclick=()=>{S.genre=b.dataset.g;$$("[data-g]").forEach(x=>x.classList.toggle("selected",x===b));catalog()});$("#story-search").oninput=catalog;catalog()}
function card(s){
 const cover=s.cover_url?'style="background-image:url(&quot;'+esc(s.cover_url)+'&quot;)"':"";
 if(s.status==="archived")return '<article class="story-card story-placeholder"><div class="story-art" '+cover+'><span class="story-genre">'+esc((s.genre||[]).join(" · ")||"История")+'</span><span class="story-status">Скоро</span><b class="story-title">'+esc(s.title)+'</b><span class="story-duration">Готовится</span></div><div class="story-side"><span class="muted">Сценарий пока не подключён</span><span class="muted">История скоро появится</span></div></article>';
 const rating=S.ratings[s.id];const ratingText=rating?"★ "+(rating.sum/rating.count).toFixed(1)+" · "+rating.count:"Без оценок";return '<article class="story-card"><div class="story-art" '+cover+'><span class="story-genre">'+esc((s.genre||[]).join(" · ")||"История")+'</span><span class="story-status">'+(s.completion_status==="completed"?"Завершена":"Не завершена")+'</span><b class="story-title">'+esc(s.title)+'</b><span class="story-duration">'+(s.duration_minutes||60)+' мин</span></div><div class="story-side"><button class="btn outline" data-story="'+s.id+'">Узнать больше <span class="btn-arrow">›</span></button><span class="muted">'+ratingText+'</span></div></article>'
}
function bindStories(){ $$("[data-story]").forEach(b=>b.onclick=()=>openStory(b.dataset.story))}
function homeStories(){$("#home-stories").innerHTML=S.stories.slice(0,4).map(card).join("")||'<p class="muted">Истории скоро появятся.</p>';bindStories()}
function catalog(){let q=$("#story-search").value.trim().toLowerCase();let a=S.stories.filter(x=>x.title.toLowerCase().includes(q)&&(q||S.genre==="all"||(x.genre||[]).includes(S.genre)));$("#catalog-stories").innerHTML=a.map(card).join("");$("#catalog-empty").hidden=!!a.length;bindStories()}
async function openStory(id){
 S.story=S.stories.find(x=>x.id===id);if(!S.story)return;
 let s=S.story;
 let [er,pr,rr,br]=await Promise.all([
  db.from("story_episodes").select("id,episode_number,title,status").eq("story_id",id).eq("status","published").order("episode_number"),
  db.from("story_progress").select("episode_id,status").eq("user_id",S.user.id).eq("story_id",id),
  db.from("reviews").select("rating,comment,created_at,profiles(pseudonym)").eq("story_id",id).order("created_at",{ascending:false}),
  db.from("bookings").select("id,status").eq("user_id",S.user.id).eq("story_id",id).in("status",["pending","confirmed"]).limit(1)
 ]);
 S.episodes=er.data||[];S.progress=pr.data||[];S.storyHasBooking=!!br.data?.length;
 const done=new Set(S.progress.filter(x=>x.status==="completed").map(x=>x.episode_id));
 S.episode=S.episodes.find(x=>!done.has(x.id))||S.episodes[0]||null;
 const allDone=S.episodes.length>0&&S.episodes.every(x=>done.has(x.id));
 const actionLabel=s.completion_status==="completed"&&allDone?"Перепройти":(S.progress.length||S.storyHasBooking)?"Продолжить прохождение":"Записаться на прохождение";
 const ratings=(rr.data||[]).map(x=>Number(x.rating)).filter(Number.isFinite);
 const avg=ratings.length?(ratings.reduce((x,y)=>x+y,0)/ratings.length).toFixed(1):"—";
 const cover=s.cover_url?'style="background-image:url(&quot;'+esc(s.cover_url)+'&quot;)"':"";
 const price=Number(s.price_amount)>0?Number(s.price_amount)+" "+esc(s.price_currency||"₽"):"Бесплатно";
 const reviewsHtml=(rr.data||[]).map(x=>'<div class="episode-row"><span><b>'+esc(x.profiles?.pseudonym||"Игрок")+'</b><br>'+esc(x.comment||"")+'</span><b>'+Number(x.rating)+' ★</b></div>').join("")||'<p class="muted">Пока нет отзывов.</p>';
 $("#story-detail").innerHTML='<div class="detail-cover" '+cover+'><b class="story-title">'+esc(s.title)+'</b></div><h1>'+esc(s.title)+'</h1><div class="detail-meta"><span>'+esc((s.genre||[]).join(" · "))+'</span><span>'+(s.duration_minutes||60)+' мин / серия</span><span>'+(s.completion_status==="completed"?"Завершена":"Не завершена")+'</span><span>'+S.episodes.length+' серий</span><span>'+price+'</span></div><button class="btn primary" id="book-story">'+actionLabel+' <span class="btn-arrow">›</span></button><p class="detail-description">'+esc(s.description||"Описание скоро появится.")+'</p><details class="episode-details"><summary>Серии · '+S.episodes.length+'</summary><div class="episode-list">'+(S.episodes.map(e=>'<div class="episode-row"><span>'+e.episode_number+'. '+esc(e.title)+'</span><span class="'+(done.has(e.id)?"good":"muted")+'">'+(done.has(e.id)?"Пройдена":S.progress.some(x=>x.episode_id===e.id)?"В процессе":"Не начата")+'</span></div>').join("")||'<p class="muted">Серии скоро появятся.</p>')+'</div></details><details class="review-details"><summary>Отзывы · '+ratings.length+' · ★ '+avg+' / 5</summary><div class="review-list">'+reviewsHtml+'</div></details>';
 $("#book-story").onclick=()=>schedule(id);show("detail");
}
async function schedule(id){
 if(!S.story)S.story=S.stories.find(x=>x.id===id);
 const tz=S.profile.timezone||zone(),days=weekDates(tz);
 $("#schedule-list").innerHTML=renderScheduleTable(days,{},tz,"data-slot");
 show("schedule");
 try{
  const r=await db.rpc("get_public_schedule");
  if(r.error){notify("Пока нет опубликованных свободных окон.");console.warn("get_public_schedule:",r.error);return}
  S.slots=r.data||[];
  const groups={};
  S.slots.forEach(x=>{let d=new Date(x.start_at).toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:tz});(groups[d]??=[]).push(x)});
  $("#schedule-list").innerHTML=renderScheduleTable(days,groups,tz,"data-slot");
  $$("#schedule-list [data-slot]").forEach(btn=>btn.onclick=()=>book(btn.dataset.slot));
 }catch(e){notify("Пока нет опубликованных свободных окон.");console.warn("schedule:",e)}
}
async function book(id){
 let slot=S.slots.find(x=>x.id===id);if(!slot)return;
 const episodes=S.episodes||[],done=new Set((S.progress||[]).filter(x=>x.status==="completed").map(x=>x.episode_id));
 const options=episodes.map(e=>'<option value="'+e.id+'" '+(S.episode?.id===e.id?"selected":"")+'>'+e.episode_number+'. '+esc(e.title)+(done.has(e.id)?" — пройдена":"")+'</option>').join("");
 modal('<h2>Подтверди данные</h2><div class="profile-line"><span>Дата и время</span><b>'+new Date(slot.start_at).toLocaleString("ru-RU",{timeZone:S.profile.timezone||zone()})+'</b></div><div class="profile-line"><span>История</span><b>'+esc(S.story.title)+'</b></div><label class="eyebrow">СЕРИЯ</label><select class="field" id="episode-choice">'+options+'</select><label class="eyebrow">ПСЕВДОНИМ</label><input class="field" id="booking-pseudonym" maxlength="24" value="'+esc(S.profile.pseudonym)+'"><div class="modal-actions"><button class="btn outline" id="no">Отмена</button><button class="btn primary" id="yes">Отправить заявку</button></div>');
 $("#no").onclick=()=>{close();show("detail")};
 $("#yes").onclick=async()=>{
  const episodeId=$("#episode-choice").value||null,chosen=episodes.find(e=>e.id===episodeId);
  const reset=episodeId&&episodes.some(e=>e.episode_number>=chosen.episode_number&&done.has(e.id));
  if(reset){modal('<h2>Сбросить прогресс?</h2><p class="muted">Ты выбрал уже пройденную серию. При подтверждении прогресс этой серии и всех последующих серий будет сброшен. Предыдущие серии сохранятся.</p><div class="modal-actions"><button class="btn outline" id="reset-no">Вернуться</button><button class="btn primary" id="reset-yes">Принимаю</button></div>');$("#reset-no").onclick=()=>{S.episode=chosen;book(id)};$("#reset-yes").onclick=()=>send(episodeId);return}
  await send(episodeId);
 };
 async function send(episodeId){try{await nickname($("#booking-pseudonym")?.value||S.profile.pseudonym)}catch(e){notify(e.message);return}let r=await db.rpc("request_booking_episode",{p_story_id:S.story.id,p_slot_id:id,p_episode_id:episodeId});if(r.error){let msg=r.error.message||"Не удалось отправить заявку.";if(msg.includes("одну заявку на игру в неделю"))msg="Вы уже записались на эту неделю. Ожидайте выхода графика на следующей неделе.";notify(msg);return}await db.functions.invoke("booking-notify",{body:{action:"request",booking_id:r.data}});close();modal('<h2>Заявка отправлена</h2><p class="muted">Ожидай одобрения владельца или администратора. Мы сообщим тебе о результате.</p><button class="btn primary" id="ok">Хорошо</button>');$("#ok").onclick=close}
}
async function profile(){let p=S.profile;let av=p.avatar_url?'<img class="avatar profile-avatar-image" src="'+esc(p.avatar_url)+'" alt="Фото профиля">':'<div class="avatar profile-avatar-placeholder">'+esc((p.pseudonym||"V")[0].toUpperCase())+'</div>';$("#profile-card").innerHTML='<div class="profile-head"><div class="profile-avatar-wrap">'+av+'<button type="button" class="avatar-add-button" id="avatar-upload-trigger" aria-label="Добавить или заменить фото" title="Добавить или заменить фото"><span class="avatar-add-symbol">＋</span></button><input id="avatar-upload" type="file" accept="image/*" hidden></div><div><h2>'+esc(p.pseudonym)+'</h2><span class="muted">'+({owner:"Владелец",admin:"Администратор",user:"Игрок"}[S.role])+'</span></div></div><div class="profile-line"><span>Псевдоним</span><div class="inline-edit"><input id="nick-inline" class="inline-field" value="'+esc(p.pseudonym)+'" disabled><button class="text-link" id="nick-edit" aria-label="Изменить псевдоним">✎</button></div></div><div class="profile-line"><span>Часовой пояс</span><b>'+esc(zoneLabel(p.timezone||zone()))+' <button class="text-link" id="zone-edit">✎</button></b></div>'+(S.role==="owner"?'<div class="profile-line"><span>Telegram</span><b>@'+esc(p.telegram_username||"—")+' · '+esc(p.telegram_id||"—")+'</b></div>':"")+(staff()?'<button class="btn primary" id="panel">Панель '+(S.role==="owner"?"владельца":"администратора")+'</button>':'<div class="profile-line"><span>Пройдено историй</span><b id="completed-count">0</b></div>')+'<p><button class="btn outline" id="logout">Выйти из игрового аккаунта</button></p>';$("#avatar-upload-trigger").onclick=()=>$("#avatar-upload").click();$("#avatar-upload").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith("image/")||file.size>5242880){notify("Выбери изображение до 5 МБ.");e.target.value="";return}const bucket=db.storage.from("user-avatars"),path=S.user.id+"/avatar";const oldUrl=S.profile.avatar_url;const up=await bucket.upload(path,file,{upsert:true,contentType:file.type,cacheControl:"3600"});if(up.error){notify(up.error.message);e.target.value="";return}const baseUrl=bucket.getPublicUrl(path).data.publicUrl;const url=baseUrl+"?v="+Date.now();const saved=await db.from("profiles").update({avatar_url:url}).eq("id",S.user.id);if(saved.error){notify(saved.error.message);e.target.value="";return}if(oldUrl){try{const marker="/storage/v1/object/public/user-avatars/";const pathname=new URL(oldUrl).pathname;const index=pathname.indexOf(marker);if(index>=0){const oldPath=decodeURIComponent(pathname.slice(index+marker.length));if(oldPath&&oldPath!==path)await bucket.remove([oldPath])}}catch(err){console.warn("Не удалось удалить предыдущий файл аватара",err)}}S.profile.avatar_url=url;profile();$("#header-avatar").innerHTML='<img class="avatar-image" src="'+esc(url)+'" alt="Фото профиля">';e.target.value="";notify("Фото профиля обновлено.")};const saveInlineNickname=async()=>{const input=$("#nick-inline"),button=$("#nick-edit");if(input.disabled)return;const value=input.value;input.disabled=true;button.disabled=true;try{await nickname(value);input.value=S.profile.pseudonym;button.textContent="✎";syncProfileIdentity();notify("Псевдоним обновлён.")}catch(e){input.disabled=false;input.focus();button.textContent="✓";notify(e.message)}finally{button.disabled=false}};$("#nick-edit").onclick=()=>{const input=$("#nick-inline"),button=$("#nick-edit");if(input.disabled){input.disabled=false;input.focus();input.select();button.textContent="✓";return}saveInlineNickname()};$("#nick-inline").addEventListener("keydown",e=>{if((e.key==="Enter"||e.keyCode===13)&&!e.isComposing){e.preventDefault();e.stopPropagation();saveInlineNickname()}});$("#zone-edit").onclick=()=>{let zones=[["Europe/Kaliningrad","Калининград"],["Europe/Moscow","Москва"],["Europe/Samara","Самара"],["Asia/Yekaterinburg","Екатеринбург"],["Asia/Omsk","Омск"],["Asia/Novosibirsk","Новосибирск"],["Asia/Krasnoyarsk","Красноярск"],["Asia/Irkutsk","Иркутск"],["Asia/Yakutsk","Якутск"],["Asia/Vladivostok","Владивосток"],["Europe/Kyiv","Киев"],["Europe/Minsk","Минск"],["Asia/Almaty","Алматы"],["Asia/Aqtau","Актау"],["Asia/Aqtobe","Актобе"],["Asia/Atyrau","Атырау"],["Asia/Oral","Уральск"]];let current=p.timezone||zone();if(!zones.some(x=>x[0]===current))zones.unshift([current,"Автоматически определённый · "+current]);modal('<h2>Часовой пояс</h2><select class="field" id="zone-value">'+zones.map(z=>'<option value="'+z[0]+'" '+(z[0]===current?"selected":"")+'>'+z[1]+'</option>').join("")+'</select><div class="modal-actions"><button class="btn outline" id="cancel">Отмена</button><button class="btn primary" id="save">Сохранить</button></div>');$("#cancel").onclick=close;$("#save").onclick=async()=>{let z=$("#zone-value").value;let r=await db.from("profiles").update({timezone:z}).eq("id",S.user.id);if(r.error){notify(r.error.message);return}S.profile.timezone=z;close();profile();if($("#page-home").classList.contains("active")){S.homeScheduleAt=0;$("#home-schedule").dataset.loaded="0";loadHomeSchedule();loadUpcoming()}if($("#page-schedule").classList.contains("active")&&S.story?.id)schedule(S.story.id);notify("Часовой пояс обновлён.")}};$("#panel")?.addEventListener("click",()=>show("admin"));$("#logout").onclick=()=>{modal('<h2>Выйти из игрового аккаунта?</h2><p class="muted">Telegram, роль и прогресс сохранятся. При следующем входе приложение снова попросит ввести псевдоним.</p><div class="modal-actions"><button class="btn outline" id="no">Отмена</button><button class="btn primary" id="yes">Выйти</button></div>');$("#no").onclick=close;$("#yes").onclick=async()=>{const out=await db.rpc("exit_game_account");if(out.error){notify(out.error.message);return}await db.auth.signOut();tg?.close()}};if(!staff())refreshCompletedCount();
}
async function refreshCompletedCount(){
 const el=$("#completed-count");if(!el||staff())return;
 const r=await db.from("story_progress").select("story_id,episode_id").eq("user_id",S.user.id).eq("status","completed");
 if(r.error)return;
 const byStory={};(r.data||[]).forEach(x=>(byStory[x.story_id]??=new Set()).add(x.episode_id));
 let count=0;
 for(const [storyId,done] of Object.entries(byStory)){
  const [story,episodes]=await Promise.all([db.from("stories").select("completion_status").eq("id",storyId).maybeSingle(),db.from("story_episodes").select("id").eq("story_id",storyId).eq("status","published")]);
  const all=episodes.data||[];
  if(story.data?.completion_status==="completed"&&all.length&&all.every(ep=>done.has(ep.id)))count++;
 }
 if($("#completed-count"))$("#completed-count").textContent=String(count);
}
async function games(){
 if(staff()){$(".tabs").hidden=true;$("#my-games-list").innerHTML='<button class="btn outline owner-week-archive" id="weekly-story-archive">Архив историй за неделю <span class="btn-arrow">›</span></button><p class="muted">Здесь будут храниться истории прошедшей недели.</p>';$("#weekly-story-archive").onclick=()=>notify("Архив историй за неделю подключим на следующем этапе.");return}else{$(".tabs").hidden=false}
 let r=await db.from("bookings").select("id,status,story_id,created_at,stories(id,title,description,genre,duration_minutes,cover_url,completion_status)").eq("user_id",S.user.id).in("status",["pending","confirmed","completed"]).order("created_at",{ascending:false});
 if(r.error){$("#my-games-list").innerHTML='<p class="muted">Не удалось загрузить истории.</p>';return}
 const groups=new Map();
 for(const booking of r.data||[]){if(!booking.stories)continue;if(!groups.has(booking.story_id))groups.set(booking.story_id,{story:booking.stories,bookings:[]});groups.get(booking.story_id).bookings.push(booking)}
 const cards=[];let promptReview=null;
 for(const [storyId,item] of groups){
  const [eps,prog,review]=await Promise.all([
   db.from("story_episodes").select("id").eq("story_id",storyId).eq("status","published"),
   db.from("story_progress").select("episode_id").eq("user_id",S.user.id).eq("story_id",storyId).eq("status","completed"),
   db.from("reviews").select("id").eq("user_id",S.user.id).eq("story_id",storyId).maybeSingle()
  ]);
  const all=eps.data||[],done=new Set((prog.data||[]).map(x=>x.episode_id));
  const completed=item.story.completion_status==="completed"&&all.length>0&&all.every(ep=>done.has(ep.id));
  const last=item.bookings.find(x=>x.status==="completed");
  if(completed&&!review.data&&last&&!promptReview)promptReview={id:last.id,title:item.story.title};
  if((S.tab==="completed")!==completed)continue;
  let extra=completed?'<span class="good">Пройдена ✓</span>':'<span class="muted">В процессе</span>';
  if(completed&&!review.data&&last)extra+='<button class="btn primary" data-review="'+last.id+'" data-title="'+esc(item.story.title)+'">Оставить отзыв</button>';
  if(review.data)extra+='<span class="good">Отзыв отправлен ✓</span>';
  cards.push(card(item.story)+'<div class="episode-row">'+extra+'</div>');
 }
 $("#my-games-list").innerHTML=cards.join("")||'<p class="muted">Здесь пока пусто.</p>';
 bindStories();$$("[data-review]").forEach(b=>b.onclick=()=>openReview(b.dataset.review,b.dataset.title));
 if(promptReview)openReview(promptReview.id,promptReview.title);
}
function openReview(bookingId,storyTitle){
 let rating=5;
 modal('<h2>Оцени историю</h2>'+(storyTitle?'<p class="muted">'+esc(storyTitle)+'</p>':"")+'<p class="muted">Твой отзыв появится в карточке истории после отправки.</p>'+ '<div class="stars" id="rating-stars">'+[1,2,3,4,5].map(n=>'<button type="button" data-star="'+n+'" class="on">★</button>').join("")+'</div><textarea class="field" id="review-comment" rows="4" placeholder="Поделись впечатлениями…"></textarea><div class="modal-actions"><button class="btn outline" id="review-cancel">Отмена</button><button class="btn primary" id="review-send">Отправить</button></div>');
 $$("[data-star]").forEach(b=>b.onclick=()=>{rating=Number(b.dataset.star);$$("[data-star]").forEach(x=>x.classList.toggle("on",Number(x.dataset.star)<=rating))});
 $("#review-cancel").onclick=close;
 $("#review-send").onclick=async()=>{let comment=$("#review-comment").value.trim();if(!comment){notify("Напиши отзыв перед отправкой.");return}let r=await db.rpc("submit_story_review",{p_booking_id:bookingId,p_rating:rating,p_comment:comment});if(r.error){notify(r.error.message);return}close();modal('<h2>Спасибо за обратную связь!</h2><p class="muted">Ты помогаешь нам становиться лучше.</p><button class="btn primary" id="thanks">Хорошо</button>');$("#thanks").onclick=()=>{close();games()}};
}
$$("[data-game-tab]").forEach(b=>b.onclick=()=>{S.tab=b.dataset.gameTab;$$("[data-game-tab]").forEach(x=>x.classList.toggle("selected",x===b));games()});
const info={about:["О нас","VISHERAL STORIES — пространство интерактивных историй, в которых ты не наблюдатель, а главный герой. Твои решения влияют на события, а каждая история открывает новый мир."],booking:["Как записаться","Выбери историю в каталоге, открой описание, нажми «Записаться на прохождение», выбери свободное время и отправь заявку. После подтверждения бот пришлёт уведомление."],rules:["Правила","Уважай других участников, используй корректный псевдоним и соблюдай правила выбранной истории. Не передавай доступ к своему аккаунту."],contacts:["Контакты","По вопросам работы VISHERAL STORIES напиши владельцу проекта в Telegram."]};
$$("[data-info]").forEach(b=>b.onclick=()=>{$("#info-content").innerHTML='<p class="eyebrow">VISHERAL STORIES</p><h1>'+info[b.dataset.info][0]+'</h1><p>'+info[b.dataset.info][1]+'</p>';show("info")});
async function adminMenu(){if(!staff()){notify("Панель доступна только владельцу и администраторам.");show("profile");return} $("#admin-heading").textContent=S.role==="owner"?"Панель владельца":"Панель администратора";$("#admin-menu").hidden=false;$("#admin-view").hidden=true;$("#admin-content").innerHTML="";let items=[["users","Пользователи"],["stories","Истории"],["schedule","Расписание"],["bookings","Записи"],["reviews","Отзывы"]];if(S.role==="owner")items.push(["stats","Статистика"],["settings","Настройки приложения"]);let c=await db.from("profiles").select("id",{count:"exact",head:true}).eq("is_active",true).eq("is_blocked",false);$("#admin-menu").innerHTML=items.map(x=>'<button data-admin="'+x[0]+'">'+x[1]+(x[0]==="users"?" ("+(c.count||0)+")":"")+'</button>').join("");$$("[data-admin]").forEach(b=>b.onclick=()=>adminSection(b.dataset.admin))}
async function adminSection(s){if(!staff()){notify("Панель доступна только владельцу и администраторам.");show("profile");return}let o=$("#admin-content");const labels={users:"Пользователи",blocked:"Заблокированные",stories:"Истории",schedule:"Расписание",bookings:"Записи",reviews:"Отзывы",stats:"Статистика",settings:"Настройки приложения"};$("#admin-menu").hidden=true;$("#admin-view").hidden=false;$("#admin-view-heading").textContent=labels[s]||"Раздел панели";$("#admin-back").onclick=()=>{ $("#admin-view").hidden=true;$("#admin-menu").hidden=false;o.innerHTML="";window.scrollTo(0,0)};window.scrollTo(0,0);o.innerHTML="Загружаем…";if(s==="stories"){o.innerHTML='<div class="glass" style="padding:22px;margin-top:12px"><p class="eyebrow">VISHERAL STORIES</p><h2>Раздел находится в разработке</h2><p class="muted">Здесь появятся инструменты для создания, редактирования и публикации историй. Пока эти функции недоступны.</p></div>';return}if(s==="users"||s==="blocked"){
 const initialTab=s==="blocked"?"blocked":"active";
 const [activeCount,blockedCount]=await Promise.all([
  db.from("profiles").select("id",{count:"exact",head:true}).eq("is_active",true).eq("is_blocked",false),
  db.from("profiles").select("id",{count:"exact",head:true}).eq("is_blocked",true)
 ]);
 const activeTotal=activeCount.count||0;
 $( "#admin-view-heading").textContent="Пользователи ("+activeTotal+")";
 o.innerHTML='<div class="user-tabs" role="tablist"><button type="button" class="user-tab" data-user-tab="active">Активные ('+activeTotal+')</button><button type="button" class="user-tab" data-user-tab="blocked">Заблокированные ('+(blockedCount.count||0)+')</button></div><div id="users-list" class="admin-list"></div>';
 async function renderUsersTab(tab){
  const host=$("#users-list");
  $$(".user-tab").forEach(b=>{const selected=b.dataset.userTab===tab;b.classList.toggle("active",selected);b.setAttribute("aria-selected",String(selected))});
  host.innerHTML='<p class="muted">Загружаем…</p>';
  let q=db.from("profiles").select("id,pseudonym,telegram_username,telegram_id,avatar_url,role,last_seen_at,is_blocked");
  q=tab==="active"?q.eq("is_active",true).eq("is_blocked",false):q.eq("is_blocked",true);
  const r=await q.order(tab==="active"?"last_seen_at":"created_at",{ascending:tab==="active"?false:false});
  if(r.error){host.textContent=r.error.message;return}
  const rows=r.data||[];
  host.innerHTML=rows.length?rows.map(p=>'<button class="admin-row" data-user="'+p.id+'">'+(p.avatar_url?'<img class="avatar tiny" src="'+esc(p.avatar_url)+'">':'<span class="avatar tiny">'+esc((p.pseudonym||"V").slice(0,1))+'</span>')+'<span><b>'+esc(p.pseudonym||"Без псевдонима")+'</b><small>'+({owner:"Владелец",admin:"Администратор",user:"Игрок"}[p.role]||"Игрок")+(tab==="active"?" · "+activityLabel(p.last_seen_at):" · Заблокирован")+'</small></span><span>›</span></button>').join(""):'<p class="muted">'+(tab==="active"?"Активных пользователей пока нет.":"Заблокированных пользователей нет.")+'</p>';
  $$("[data-user]").forEach(b=>b.onclick=()=>userCard(rows.find(x=>x.id===b.dataset.user)));
 }
 $$(".user-tab").forEach(b=>b.onclick=()=>renderUsersTab(b.dataset.userTab));
 await renderUsersTab(initialTab);
 return
}if(s==="bookings"){await adminBookings(o);return}
if(s==="reviews"){let r=await db.from("reviews").select("rating,comment,profiles(pseudonym,telegram_username,telegram_id),stories(title)").order("created_at",{ascending:false});o.innerHTML=(r.data||[]).map(x=>'<article class="glass" style="padding:15px;margin:9px 0"><b>'+esc(x.profiles?.pseudonym)+'</b> · '+x.rating+' ★<p class="muted">'+esc(x.stories?.title)+'</p><a class="text-link" href="'+(x.profiles?.telegram_username?"https://t.me/"+encodeURIComponent(x.profiles.telegram_username):"tg://user?id="+encodeURIComponent(x.profiles?.telegram_id||""))+'">'+(x.profiles?.telegram_username?"@"+esc(x.profiles.telegram_username):"Telegram")+" · ID: "+esc(x.profiles?.telegram_id||"—")+' ›</a><p>'+esc(x.comment)+'</p></article>').join("")||'<p class="muted">Отзывов пока нет.</p>';return}
if(s==="settings"){
 let [runtime,appearance,bot]=await Promise.all([db.from("app_runtime_status").select("maintenance_mode").eq("id",1).single(),db.from("app_appearance_settings").select("season").eq("id",1).single(),db.from("bot_settings").select("welcome_image").eq("id",1).single()]);
 let on=runtime.data?.maintenance_mode===true,season=appearance.data?.season||"winter";
 o.innerHTML='<div class="glass" style="padding:20px;margin-bottom:14px"><h2>Фото приветствия бота</h2><p class="muted">Это изображение будет отправляться вместе с приветствием по команде /start.</p>'+(bot.data?.welcome_image?'<img src="'+esc(bot.data.welcome_image)+'" style="width:100%;max-height:190px;object-fit:cover;border-radius:14px;margin-bottom:12px">' : '<p class="muted">Фото пока не загружено.</p>')+'<input class="field" id="welcome-image" type="file" accept="image/png,image/jpeg,image/webp"><button class="btn outline" id="welcome-upload">Загрузить фото</button> <button class="btn outline" id="welcome-remove">Убрать фото</button></div><div class="glass" style="padding:20px;margin-bottom:14px"><h2>Сезонное оформление</h2><p class="muted">Меняй атмосферу VISHERAL STORIES в течение года.</p><select class="field" id="season-select"><option value="winter">Зима</option><option value="spring">Весна</option><option value="summer">Лето</option><option value="autumn">Осень</option><option value="none">Без сезонных эффектов</option></select><button class="btn outline" id="season-save">Сохранить оформление</button></div><div class="glass" style="padding:20px"><h2>Профилактические работы</h2><p class="muted">Игроки и администраторы увидят информационный экран. Владелец сохранит доступ.</p><button class="btn primary" id="maint">'+(on?"Завершить профилактические работы":"Начать профилактические работы")+'</button></div>';
 $("#season-select").value=season;
 $("#season-save").onclick=async()=>{let v=$("#season-select").value;let q=await db.from("app_appearance_settings").upsert({id:1,season:v,updated_at:new Date().toISOString(),updated_by:S.user.id});if(q.error){notify(q.error.message);return}await applyAppearance();notify("Оформление обновлено.")};
 $("#maint").onclick=async()=>{let x=await db.functions.invoke("deployment-status",{body:{action:on?"finish":"start"}});if(x.error||x.data?.error){notify(x.data?.error||x.error.message);return}adminSection("settings")};return
}
if(s==="stats"){o.innerHTML='<div class="glass" style="padding:20px"><p class="muted">Раздел статистики настроим отдельно, когда определим нужные показатели.</p></div>';return}if(s==="schedule"){await scheduleAdmin(o);return}
async function scheduleAdmin(o){
 let [settings,templates]=await Promise.all([db.from("schedule_settings").select("*").eq("id",1).single(),db.from("schedule_templates").select("*").order("weekday,start_time")]);
 if(settings.error||templates.error){o.textContent=(settings.error||templates.error).message;return}
 const cfg=settings.data, rows=templates.data||[];
 const days=["Понедельник — публикация","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];
 o.innerHTML='<div class="glass" style="padding:18px"><h2>Публикация расписания</h2><p class="muted">Публикация: понедельник, 15:00.</p><label class="eyebrow">ЧАСОВОЙ ПОЯС РАСПИСАНИЯ</label><select class="field" id="pub-zone">'+[["Europe/Moscow","Москва"],["Europe/Kyiv","Киев"],["Europe/Minsk","Минск"],["Asia/Almaty","Алматы"],["Asia/Yekaterinburg","Екатеринбург"],["Asia/Omsk","Омск"],["Asia/Novosibirsk","Новосибирск"],["Asia/Krasnoyarsk","Красноярск"],["Asia/Irkutsk","Иркутск"],["Asia/Vladivostok","Владивосток"]].map(z=>'<option value="'+z[0]+'" '+(z[0]===cfg.timezone?"selected":"")+' >'+z[1]+'</option>').join("")+'</select></div><div class="section-heading"><h2>Окна для записи</h2></div><p class="muted">Выбери время для каждого дня недели.</p><div id="template-days"></div><button class="btn primary" id="save-template">Сохранить расписание <span class="btn-arrow">›</span></button>';
 const host=$("#template-days");
 for(let day=2;day<=7;day++){let entries=rows.filter(x=>x.weekday===day);host.insertAdjacentHTML("beforeend",'<div class="day-card" data-day="'+day+'"><h3>'+days[day-1]+'</h3><div class="slot-grid template-times">'+entries.map(x=>'<span class="admin-row"><input class="field" type="time" value="'+x.start_time.slice(0,5)+'"><button class="text-link remove-time">×</button></span>').join("")+'</div><button class="text-link add-time" data-day="'+day+'">+ Добавить время</button></div>')}
 $$(".add-time").forEach(b=>b.onclick=()=>{let host=$('[data-day="'+b.dataset.day+'"] .template-times');host.insertAdjacentHTML("beforeend",'<span class="admin-row"><input class="field" type="time" value="18:00"><button class="text-link remove-time">×</button></span>');bindRemove()});
 function bindRemove(){$$(".remove-time").forEach(x=>x.onclick=()=>x.parentElement.remove())}bindRemove();
 $("#save-template").onclick=async()=>{
  const list=[];$$("[data-day]").forEach(card=>card.querySelectorAll('input[type="time"]').forEach(input=>{if(input.value)list.push({weekday:Number(card.dataset.day),start_time:input.value+":00",duration_minutes:60,capacity:1,is_enabled:true})}));
  const time="15:00";
  let up=await db.from("schedule_settings").upsert({id:1,publish_weekday:1,publish_time:"15:00:00",timezone:$("#pub-zone").value,updated_at:new Date().toISOString(),updated_by:S.user.id});
  if(up.error){notify(up.error.message);return}
  let del=await db.from("schedule_templates").delete().neq("id","00000000-0000-0000-0000-000000000000");if(del.error){notify(del.error.message);return}
  if(list.length){let ins=await db.from("schedule_templates").insert(list);if(ins.error){notify(ins.error.message);return}}
  notify("Шаблон расписания сохранён.");scheduleAdmin(o);
 };
}
}
async function adminBookings(o){
 let r=await db.from("bookings").select("id,created_at,episode_id,profiles(pseudonym,telegram_username,telegram_id),stories(title),story_episodes(episode_number,title),schedule_slots(start_at)").eq("status","pending").order("created_at");
 if(r.error){o.textContent=r.error.message;return}
 o.innerHTML=(r.data||[]).map(b=>{
  let tg=b.profiles?.telegram_username?"https://t.me/"+encodeURIComponent(b.profiles.telegram_username):"tg://user?id="+encodeURIComponent(b.profiles?.telegram_id||"");
  return '<article class="glass" style="padding:16px;margin:10px 0"><p class="eyebrow">ЗАЯВКА НА ПРОХОЖДЕНИЕ</p><b>'+esc(b.stories?.title)+'</b><p>Серия: '+esc(b.story_episodes?.episode_number||"—")+' · '+esc(b.story_episodes?.title||"")+'</p><p>'+esc(b.profiles?.pseudonym)+' · '+(b.schedule_slots?.start_at?new Date(b.schedule_slots.start_at).toLocaleString("ru-RU",{timeZone:S.profile.timezone||zone()}):"")+'</p><a class="btn outline" href="'+tg+'">'+(b.profiles?.telegram_username?"@"+esc(b.profiles.telegram_username):"Telegram")+" · ID: "+esc(b.profiles?.telegram_id||"—")+' ›</a><div class="modal-actions"><button class="btn primary" data-yes="'+b.id+'">Подтвердить</button><button class="btn outline" data-no="'+b.id+'">Отклонить</button></div></article>'
 }).join("")||'<p class="muted">Новых заявок нет.</p>';
 $$("[data-yes]").forEach(b=>b.onclick=()=>decision(b.dataset.yes,"confirmed"));
 $$("[data-no]").forEach(b=>b.onclick=()=>reject(b.dataset.no));
}
function activityLabel(v){if(!v)return"давно не заходил";let d=(Date.now()-new Date(v).getTime())/86400000;return d<1?"был сегодня":d<2?"был вчера":d<7?"на этой неделе":d<30?"в этом месяце":"давно не заходил"}
function userCard(p){
 const chatUrl=p.telegram_username?"https://t.me/"+encodeURIComponent(p.telegram_username):"tg://user?id="+encodeURIComponent(p.telegram_id||"");
 const avatar=p.avatar_url?'<img class="avatar user-card-avatar" src="'+esc(p.avatar_url)+'" alt="Аватар пользователя">':'<div class="avatar user-card-avatar">'+esc((p.pseudonym||"V").slice(0,1).toUpperCase())+'</div>';
 const canManage=(S.role==="owner"||S.role==="admin")&&p.role!=="owner";
 const roleLabel=p.role==="admin"?"Разжаловать":"Назначить администратором";
 const blockLabel=p.is_blocked?"Разблокировать":"Заблокировать";
 modal('<div class="user-card-head">'+avatar+'<h2>'+esc(p.pseudonym||"Игрок")+'</h2></div><a class="user-telegram-link" href="'+chatUrl+'" target="_blank" rel="noopener" aria-label="Открыть чат с пользователем в Telegram"><span class="user-telegram-label">TELEGRAM</span><b>'+(p.telegram_username?"@"+esc(p.telegram_username):"Username не указан")+'</b><span class="user-telegram-id">ID: '+esc(p.telegram_id||"—")+'</span></a>'+(canManage?'<div class="user-card-actions"><button class="btn primary" id="role">'+roleLabel+'</button><button class="btn outline '+(p.is_blocked?"":"danger")+'" id="block">'+blockLabel+'</button></div>':""));
 $("#role")?.addEventListener("click",async()=>{let role=p.role==="admin"?"user":"admin";let x=await db.rpc("set_user_role",{p_user_id:p.id,p_role:role});if(x.error){notify(x.error.message);return}p.role=role;userCard(p);notify(role==="admin"?"Пользователь назначен администратором.":"Роль администратора снята.")});
 $("#block")?.addEventListener("click",()=>{const next=!p.is_blocked;modal('<h2>'+(next?"Заблокировать пользователя?":"Разблокировать пользователя?")+'</h2><p class="muted">'+(next?"Пользователь потеряет доступ к приложению. Его прогресс и роль сохранятся.":"Пользователь снова получит доступ к приложению и сможет войти с сохранёнными данными.")+'</p><div class="modal-actions"><button class="btn outline" id="block-cancel">Отмена</button><button class="btn primary '+(next?"danger":"")+'" id="block-confirm">'+(next?"Заблокировать":"Разблокировать")+'</button></div>');$("#block-cancel").onclick=()=>{close();userCard(p)};$("#block-confirm").onclick=async()=>{let x=await db.functions.invoke("manage-user-access",{body:{userId:p.id,blocked:next}});if(x.error||x.data?.error){notify(x.data?.error||x.error.message);return}p.is_blocked=next;p.is_active=!next;close();await adminSection(next?"blocked":"users");notify(next?"Пользователь заблокирован.":"Доступ пользователя восстановлен.")}});
}
async function decision(id,d){let r=await db.rpc("review_booking_request_with_reason",{p_booking_id:id,p_decision:d,p_reason:null});if(r.error){notify(r.error.message);return}await db.functions.invoke("booking-notify",{body:{action:"decision",booking_id:id,decision:d}});adminSection("bookings")}
function reject(id){modal('<h2>Причина отклонения</h2><textarea id="reason" class="field" rows="3" placeholder="Напиши причину для игрока"></textarea><div class="modal-actions"><button class="btn outline" id="cancel">Отмена</button><button class="btn primary" id="send">Отклонить</button></div>');$("#cancel").onclick=close;$("#send").onclick=async()=>{let reason=$("#reason").value.trim();let r=await db.rpc("review_booking_request_with_reason",{p_booking_id:id,p_decision:"cancelled",p_reason:reason});if(r.error){notify(r.error.message);return}await db.functions.invoke("booking-notify",{body:{action:"decision",booking_id:id,decision:"cancelled",reason}});close();adminSection("bookings")}}
$$("[data-page]").forEach(b=>b.onclick=()=>show(b.dataset.page));$$(".brand").forEach(b=>b.onclick=()=>show("home"));
boot().catch(e=>{console.error(e);gate("Не удалось войти<br><em>в приложение</em>",e.message)});
})
// Users panel: active and blocked accounts are displayed in separate tabs.
