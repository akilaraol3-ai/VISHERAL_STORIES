document.addEventListener("DOMContentLoaded",()=>{
"use strict";
const URL="https://dmrdicmbqkymxlmyztau.supabase.co",KEY="sb_publishable_DYp1cVFq26YDwg0OYJlBZQ_A29DK0mS";
const tg=window.Telegram?.WebApp,telegramAccountId=String(tg?.initDataUnsafe?.user?.id||"unknown");
const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:"vish_auth_"+telegramAccountId}});
tg?.ready();tg?.expand();
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const S={user:null,profile:null,role:"user",stories:[],story:null,slots:[],genre:"all",tab:"active",ratings:{},countdownTimer:null,upcomingTimer:null,storyPlaybackTimer:null,homeScheduleAt:0,upcomingAt:0,accessChannel:null};
function weekDates(tz){const p=new Intl.DateTimeFormat("en-US",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=Object.fromEntries(p.map(x=>[x.type,x.value]));const base=new Date(Date.UTC(Number(v.year),Number(v.month)-1,Number(v.day)));const dow=base.getUTCDay()||7;base.setUTCDate(base.getUTCDate()-dow+1);return Array.from({length:7},(_,i)=>new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth(),base.getUTCDate()+i)))}function dayLabel(d){return d.toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"})}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const notify=m=>{let e=$("#toast");e.textContent=m;e.classList.add("show");setTimeout(()=>e.classList.remove("show"),2800)};
const close=()=>$("#modal-root").innerHTML="";
const modal=h=>{$("#modal-root").innerHTML='<div class="modal-backdrop"><div class="modal">'+h+'</div></div>';$("#modal-root").firstElementChild.onclick=e=>{if(e.target.classList.contains("modal-backdrop"))close()}};
const staff=()=>["owner","admin"].includes(S.role),zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"Europe/Moscow",zoneLabel=z=>({"Europe/Kaliningrad":"Калининград","Europe/Moscow":"Москва","Europe/Samara":"Самара","Asia/Yekaterinburg":"Екатеринбург","Asia/Omsk":"Омск","Asia/Novosibirsk":"Новосибирск","Asia/Krasnoyarsk":"Красноярск","Asia/Irkutsk":"Иркутск","Asia/Yakutsk":"Якутск","Asia/Vladivostok":"Владивосток","Europe/Kyiv":"Киев","Europe/Minsk":"Минск","Asia/Almaty":"Алматы","Asia/Aqtau":"Актау","Asia/Aqtobe":"Актобе","Asia/Atyrau":"Атырау","Asia/Oral":"Уральск"}[z]||z);
const show=n=>{if(n!=="chat"&&S.storyChatPollTimer){clearInterval(S.storyChatPollTimer);S.storyChatPollTimer=null}if(n==="admin"&&!staff()){notify("Панель доступна только владельцу и администраторам.");n="profile"}$$(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+n));$$(".bottom-nav button").forEach(x=>x.classList.toggle("active",x.dataset.page===n||(n==="detail"&&x.dataset.page==="catalog")||(n==="schedule"&&x.dataset.page==="catalog")));$(".bottom-nav").hidden=n==="chat";$("#home-links").hidden=n!=="home";window.scrollTo(0,0);if(n==="home"){loadUpcoming();loadHomeSchedule()}if(n==="profile")profile();if(n==="games")games();if(n==="admin")adminMenu()};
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
 loadStories();show("home");if(!S.upcomingTimer)S.upcomingTimer=setInterval(()=>{if($("#page-home")?.classList.contains("active"))loadUpcoming()},15000)
}
async function loadUpcoming(){
 const staffView=staff(),now=Date.now();
 let query=db.from("bookings").select("id,user_id,stories(title,cover_url),story_episodes!bookings_episode_id_fkey(episode_number,title),schedule_slots!bookings_slot_id_fkey(start_at)").eq("status","confirmed").order("created_at",{ascending:false}).limit(30);
 if(!staffView)query=query.eq("user_id",S.user.id);
 const r=await query,host=$("#upcoming-content");
 if(r.error){host.innerHTML='<p class="muted">Не удалось загрузить ближайшую историю.</p>';return}
 const candidates=(r.data||[]).map(x=>{const rel=x.schedule_slots;const slot=Array.isArray(rel)?rel[0]:rel;return {...x,_start:slot?.start_at||null}}).filter(x=>x._start).sort((a,b)=>new Date(a._start)-new Date(b._start));
 let b=null,session=null;
 for(const candidate of candidates){
  const sr=await db.from("story_sessions").select("id,status,state").eq("booking_id",candidate.id).maybeSingle();
  const candidateSession=sr.data;
  const future=new Date(candidate._start).getTime()>=now;
  const active=!!candidateSession&&candidateSession.status==="active"&&candidateSession.state?.story_started===true;
  if(future||active||(candidateSession&&!["completed","cancelled"].includes(candidateSession.status))){b=candidate;session=candidateSession;break}
 }
 if(!b){const ownerCard=$("#upcoming-card");if(ownerCard)ownerCard.hidden=staffView;if(S.countdownTimer){cancelAnimationFrame(S.countdownTimer);S.countdownTimer=null}host.innerHTML='<p class="muted">Выбери историю из каталога и найди своё время для прохождения.</p><button class="btn outline" data-page="catalog">Выбрать историю <span class="btn-arrow">›</span></button>';host.querySelector("button").onclick=()=>show("catalog");return}
 const when=b._start;
 const startMs=new Date(when).getTime();
 const ownerCard=$("#upcoming-card");
 if(ownerCard)ownerCard.hidden=staffView&&startMs-now>10*60*1000;
 const started=!!session?.state?.owner_started,ready=!!session?.state?.preload_ready;
 const title=b.stories?.title||"История";
 let action="";
 if(session&&session.status!=="cancelled"){
  if(staffView)action=ready?'<button class="btn primary" id="open-story-chat">'+"Открыть чат"+' <span class="btn-arrow">›</span></button>':'<p class="muted">Чат и сценарий подготовятся автоматически за 5 минут до начала. После подготовки здесь появится кнопка «Начать историю».</p>';
  else action=startMs<=now?'<button class="btn primary" id="open-story-chat">Начать прохождение <span class="btn-arrow">›</span></button>':'<p class="muted">Кнопка «Начать прохождение» появится в назначенное время.</p>';
 }else action='<p class="muted">Подготавливаем игровой чат.</p>';
 host.innerHTML=(b.stories?.cover_url?'<img src="'+esc(b.stories.cover_url)+'" style="width:100%;height:135px;object-fit:cover;border-radius:15px;margin:8px 0">':"")+'<h2>'+esc(title)+'</h2><p class="muted">'+esc("История")+' · '+(when?new Date(when).toLocaleString("ru-RU",{dateStyle:"long",timeStyle:"short",timeZone:S.profile.timezone||zone()}):"Время уточняется")+'</p><p id="countdown" class="eyebrow"></p>'+action;
 if(session&&((staffView&&ready)||(!staffView&&startMs<=now)))$("#open-story-chat").onclick=()=>openStoryChat(session.id,title,staffView?"owner":"player");
 if(when&&new Date(when).getTime()>now){if(S.countdownTimer)cancelAnimationFrame(S.countdownTimer);let lastSecond=-1;const tick=()=>{const el=$("#countdown");if(!el){S.countdownTimer=null;return}const remaining=new Date(when).getTime()-Date.now();if(remaining<=0){el.textContent=started?"ИСТОРИЯ НАЧАЛАСЬ":"ВРЕМЯ НАСТУПИЛО";S.countdownTimer=null;loadUpcoming();return}const totalSeconds=Math.ceil(remaining/1000);if(totalSeconds!==lastSecond){lastSecond=totalSeconds;const days=Math.floor(totalSeconds/86400),h=Math.floor(totalSeconds%86400/3600),m=Math.floor(totalSeconds%3600/60),s=totalSeconds%60;const value=totalSeconds<60?s+" сек":(days?days+" д ":"")+h+" ч "+m+" мин "+s+" сек";el.textContent="ДО НАЧАЛА: "+value}S.countdownTimer=requestAnimationFrame(tick)};tick()}else if(S.countdownTimer){cancelAnimationFrame(S.countdownTimer);S.countdownTimer=null}
}
async function openStoryChat(sessionId,title,viewer="player"){
 if(S.storyPlaybackTimer){clearTimeout(S.storyPlaybackTimer);S.storyPlaybackTimer=null}
 if(S.storyChatPollTimer){clearInterval(S.storyChatPollTimer);S.storyChatPollTimer=null}
 S.chatSessionId=sessionId;S.chatViewer=viewer;
 $("#chat-story-title").textContent=title||"История";
 $("#chat-messages").innerHTML='<p class="muted">Загружаем историю…</p>';
 $("#chat-composer").hidden=true;
 show("chat");
 try{
  if(S.storyEventChannel)await db.removeChannel(S.storyEventChannel);
  if(viewer==="owner"){
   const opened=await db.functions.invoke("story-engine",{body:{action:"owner_open",session_id:sessionId}});
   if(opened.error||opened.data?.error)throw Error(opened.data?.error||opened.error?.message||"Не удалось открыть игровой чат.");
  }
  await refreshStoryChat();
  S.storyEventChannel=db.channel("story-events-"+sessionId)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"story_session_events",filter:"session_id=eq."+sessionId},()=>refreshStoryChat())
   .subscribe();
  S.storyChatPollTimer=setInterval(()=>{if(S.chatSessionId===sessionId&&$("#page-chat")?.classList.contains("active"))refreshStoryChat()},5000);
 }catch(e){$("#chat-messages").innerHTML='<p class="muted">'+esc(e.message)+'</p>';notify(e.message)}
}
async function refreshStoryChat(){
 if(!S.chatSessionId)return;
 if(S.storyChatRefreshing){S.storyChatRefreshQueued=true;return}
 S.storyChatRefreshing=true;
 try{
  const sessionId=S.chatSessionId;
  const host=$("#chat-messages");
  const oldDock=$("#story-choice-dock");if(oldDock)oldDock.remove();
  const r=await db.from("story_session_events").select("id,event_type,content,metadata,created_at").eq("session_id",sessionId).order("created_at",{ascending:true}).limit(1000);
  if(r.error){notify(r.error.message);return}
  if(S.storyPlaybackTimer){clearTimeout(S.storyPlaybackTimer);S.storyPlaybackTimer=null}
  const allRows=r.data||[],now=Date.now();
  const backgroundRows=allRows.filter(x=>x.event_type==="state_change"&&x.metadata?.source==="chat_background"&&x.metadata?.background_url&&new Date(x.created_at).getTime()<=now);
  const activeBackground=backgroundRows[backgroundRows.length-1]?.metadata?.background_url||"";
  const chatPage=$("#page-chat");
  if(chatPage){if(/^https?:\/\//i.test(activeBackground)){try{const safeUrl=new URL(activeBackground);chatPage.style.backgroundImage='linear-gradient(rgba(24,20,28,.52),rgba(24,20,28,.68)),url("'+safeUrl.href.replace(/"/g,"%22")+'")';}catch(_){chatPage.style.backgroundImage="";}}else chatPage.style.backgroundImage="";}
  const relationshipRows=allRows.filter(x=>x.metadata?.source==="relationship_update"&&new Date(x.created_at).getTime()<=now);
  if(!S.storyRelationshipSeen)S.storyRelationshipSeen=new Set();
  if(!S.storyRelationshipReady){
   relationshipRows.forEach(x=>S.storyRelationshipSeen.add(x.id));
   S.storyRelationshipReady=true;
  }else{
   relationshipRows.filter(x=>!S.storyRelationshipSeen.has(x.id)).forEach(x=>{
    S.storyRelationshipSeen.add(x.id);
    const toast=document.createElement("div");toast.className="story-relationship-toast";toast.textContent=x.content;
    document.body.appendChild(toast);
    requestAnimationFrame(()=>toast.classList.add("show"));
    setTimeout(()=>{toast.classList.remove("show");setTimeout(()=>toast.remove(),350)},3400);
   });
  }
  const visible=allRows.filter(x=>["author_narration","character_message","player_message","media_message"].includes(x.event_type)&&x.metadata?.source!=="relationship_update"&&new Date(x.created_at).getTime()<=now);
  const future=allRows.filter(x=>["author_narration","character_message","player_message","media_message"].includes(x.event_type)&&x.metadata?.source!=="relationship_update"&&new Date(x.created_at).getTime()>now);
  host.innerHTML=visible.map(x=>{
   if(x.event_type==="author_narration")return '<div class="chat-narration">'+esc(x.content)+'</div>';
   if(x.event_type==="player_message")return '<div class="chat-player"><span>'+esc(x.content)+'</span></div>';
   if(x.event_type==="media_message"){const media=x.metadata?.media_type==="video"?'<video controls playsinline src="'+esc(x.metadata?.media_url||"")+'"></video>':'<img loading="lazy" src="'+esc(x.metadata?.media_url||"")+'" alt="">';return '<div class="chat-media">'+media+(x.metadata?.caption?'<p>'+esc(x.metadata.caption)+'</p>':"")+'</div>'}
   return '<div class="chat-character">'+(x.metadata?.character_avatar_url?'<img class="chat-character-avatar" src="'+esc(x.metadata.character_avatar_url)+'" alt="">':"")+'<div><small>'+esc(x.metadata?.character_name||"Персонаж")+'</small><span>'+esc(x.content)+'</span></div></div>';
  }).join("")||'<p class="muted">История скоро начнётся.</p>';
  host.scrollTop=host.scrollHeight;
  if(future.length){
   const nextAt=Math.min(...future.map(x=>new Date(x.created_at).getTime()));
   S.storyPlaybackTimer=setTimeout(()=>refreshStoryChat(),Math.max(250,nextAt-Date.now()+80));
   return;
  }
  const {data:session}=await db.from("story_sessions").select("state,current_scene_id,booking_id").eq("id",sessionId).maybeSingle();
  if(S.chatSessionId!==sessionId)return;
  if(session?.booking_id){const {data:bookingTime}=await db.from("bookings").select("schedule_slots!bookings_slot_id_fkey(start_at)").eq("id",session.booking_id).maybeSingle();const slot=Array.isArray(bookingTime?.schedule_slots)?bookingTime.schedule_slots[0]:bookingTime?.schedule_slots;session.booking_start_at=slot?.start_at||null;}
  const oldStart=$("#story-start-prompt");if(oldStart)oldStart.remove();
  if(S.chatViewer!=="owner"&&session?.state?.story_started!==true){
   const prompt=document.createElement("div");prompt.id="story-start-prompt";prompt.className="chat-start-prompt";
   if(session?.booking_start_at&&new Date(session.booking_start_at).getTime()<=Date.now()){
    prompt.innerHTML='<p class="eyebrow">ВСЁ ГОТОВО</p><h3>Твоя история ждёт тебя</h3><p>Когда будешь готов(а), нажми кнопку — и сценарий начнётся.</p><button type="button" class="btn primary" id="player-start-story">Начать историю <span class="btn-arrow">›</span></button>';
    prompt.querySelector("#player-start-story").onclick=async()=>{
     const button=prompt.querySelector("#player-start-story");button.disabled=true;button.textContent="Запускаем историю…";
     const result=await db.functions.invoke("story-engine",{body:{action:"start",session_id:S.chatSessionId}});
     if(result.error||result.data?.error){notify(result.data?.error||result.error?.message||"Не удалось начать историю.");button.disabled=false;button.innerHTML='Начать историю <span class="btn-arrow">›</span>';return}
     prompt.remove();await refreshStoryChat();
    };
   }else{
    prompt.innerHTML='<p class="eyebrow">ЧАТ ГОТОВИТСЯ</p><h3>Скоро начнём</h3><p>Кнопка «Начать прохождение» появится в назначенное время.</p>';
   }
   host.appendChild(prompt);host.scrollTop=host.scrollHeight;
  }
  if(S.chatViewer!=="owner"&&session?.state?.story_started===true&&session?.state?.script_waiting_for_player===true&&session?.state?.script_waiting_reason==="end"&&session.current_scene_id){
   const {data:scene}=await db.from("story_scenes").select("next_scene_id").eq("id",session.current_scene_id).maybeSingle();
   if(scene?.next_scene_id){
    const result=await db.functions.invoke("story-engine",{body:{action:"continue",session_id:sessionId}});
    if(!result.error&&!result.data?.error){await refreshStoryChat();return}
    notify(result.data?.error||result.error?.message||"Не удалось продолжить следующую сцену.");
   }
  }
  if(S.chatViewer!=="owner"&&session?.state?.story_started===true&&session?.state?.script_waiting_for_player===true&&session?.state?.script_waiting_reason==="checkpoint"&&session.current_scene_id){
   const {data:choices}=await db.from("story_scene_choices").select("id,label,choice_order,conditions").eq("scene_id",session.current_scene_id).eq("is_visible",true).order("choice_order");
   const checkpointIndex=Math.max(0,Number(session.state?.script_cursor||0)-1);
   const {data:sceneRow}=await db.from("story_scenes").select("script_events").eq("id",session.current_scene_id).maybeSingle();
   const firstCheckpoint=(sceneRow?.script_events||[]).findIndex(x=>x?.type==="player_checkpoint");
   const currentChoices=(choices||[]).filter(x=>Number(x.conditions?.checkpoint_index??firstCheckpoint)===checkpointIndex);
   if(currentChoices.length){
    const dock=document.createElement("div");dock.id="story-choice-dock";dock.className="story-choice-dock";
    dock.innerHTML='<div class="story-choice-title">Что ответить?</div>'+currentChoices.map(c=>'<button class="btn outline" data-story-choice="'+esc(c.id)+'">'+esc(c.label)+'</button>').join("");
    host.appendChild(dock);host.scrollTop=host.scrollHeight;
    dock.querySelectorAll("[data-story-choice]").forEach(button=>button.onclick=async()=>{
     dock.querySelectorAll("button").forEach(x=>x.disabled=true);
     const result=await db.functions.invoke("story-engine",{body:{action:"choose",session_id:S.chatSessionId,choice_id:button.dataset.storyChoice}});
     if(result.error||result.data?.error){notify(result.data?.error||result.error?.message||"Не удалось сохранить выбор.");dock.querySelectorAll("button").forEach(x=>x.disabled=false);return}
     dock.remove();await refreshStoryChat();
    });
   }
  }
 }finally{
  S.storyChatRefreshing=false;
  if(S.storyChatRefreshQueued){S.storyChatRefreshQueued=false;queueMicrotask(()=>refreshStoryChat())}
 }
}
async function sendStoryChatMessage(){
 const input=$("#chat-input"),send=$("#chat-send"),value=input.value.trim();
 if(!value||!S.chatSessionId)return;
 input.disabled=true;send.disabled=true;
 try{
  if(S.chatViewer==="owner")throw Error("Владелец может наблюдать переписку, но не писать от имени игрока.");
  const r=await db.functions.invoke("story-engine",{body:{action:"player_message",session_id:S.chatSessionId,player_message:value}});
  if(r.error||r.data?.error)throw Error(r.data?.error||r.error?.message||"Не удалось отправить сообщение.");
  input.value="";
  if(r.data?.telegram_notified===0)notify("Сообщение сохранено, но Telegram владельца пока не подключён.");
  await refreshStoryChat();
 }catch(e){notify(e.message)}
 finally{input.disabled=false;send.disabled=false;input.focus()}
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
 const host=$("#home-schedule");
 if(!host)return;
 const tz=S.profile?.timezone||zone(),days=weekDates(tz);
 // Render the weekly frame immediately; the schedule stays visible even when there are no slots.
 host.innerHTML=renderScheduleTable(days,{},tz,"data-home-slot");
 host.dataset.loaded="0";
 try{
  const r=await db.rpc("get_public_schedule");
  if(r.error){
   console.warn("get_public_schedule:",r.error);
   host.insertAdjacentHTML("beforeend",'<p class="muted schedule-note">Пока нет опубликованных свободных окон.</p>');
   host.dataset.loaded="1";S.homeScheduleAt=Date.now();return;
  }
  const groups={};
  (r.data||[]).forEach(x=>{
   const k=new Date(x.start_at).toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:tz});
   (groups[k]??=[]).push(x);
  });
  host.innerHTML=renderScheduleTable(days,groups,tz,"data-home-slot");
  host.dataset.loaded="1";S.homeScheduleAt=Date.now();
  $$("#home-schedule [data-home-slot]").forEach(b=>b.onclick=()=>{
   modal('<h2>Сначала выбери историю</h2><p class="muted">Выбери историю, и после этого сможешь выбрать свободное время.</p><div class="modal-actions"><button class="btn outline" id="home-slot-cancel">Отмена</button><button class="btn primary" id="home-slot-catalog">К историям <span class="btn-arrow">›</span></button></div>');
   $("#home-slot-cancel").onclick=close;$("#home-slot-catalog").onclick=()=>{close();show("catalog")};
  });
 }catch(e){
  console.warn("loadHomeSchedule:",e);
  host.insertAdjacentHTML("beforeend",'<p class="muted schedule-note">Пока нет опубликованных свободных окон.</p>');
  host.dataset.loaded="1";S.homeScheduleAt=Date.now();
 }
}
async function loadStories(){let r=await db.from("stories").select("id,title,description,genre,duration_minutes,cover_url,status,completion_status,price_amount,price_currency").in("status",["published","archived"]).order("sort_order");if(r.error){notify(r.error.message);return}S.stories=r.data||[];let rv=await db.from("reviews").select("story_id,rating");S.ratings={};(rv.data||[]).forEach(x=>{let v=S.ratings[x.story_id]||(S.ratings[x.story_id]={sum:0,count:0});v.sum+=Number(x.rating);v.count++});const standardGenres=["Детектив","Драма","Мистика","Романтика","Фэнтези","Хоррор"];const hiddenGenres=["Комедия","Приключения","Триллер","Фантастика"];const storedGenres=[...new Set(S.stories.flatMap(x=>x.genre||[]))];const gs=[...standardGenres,...storedGenres.filter(g=>!hiddenGenres.some(x=>x.toLowerCase()===String(g).toLowerCase())&&!standardGenres.some(x=>x.toLowerCase()===String(g).toLowerCase()))];$("#genre-filters").innerHTML='<button class="chip selected" data-g="all">Все</button>'+gs.map(g=>'<button class="chip" data-g="'+esc(g)+'">'+esc(g)+'</button>').join("");$$("[data-g]").forEach(b=>b.onclick=()=>{S.genre=b.dataset.g;$$("[data-g]").forEach(x=>x.classList.toggle("selected",x===b));catalog()});$("#story-search").oninput=catalog;catalog()}
function card(s){
 const cover=s.cover_url?'style="background-image:url(&quot;'+esc(s.cover_url)+'&quot;)"':"";
 if(s.status==="archived")return '<article class="story-card story-placeholder"><div class="story-art" '+cover+'><span class="story-genre">'+esc((s.genre||[]).join(" · ")||"История")+'</span><span class="story-status">Скоро</span><b class="story-title">'+esc(s.title)+'</b><span class="story-duration">Готовится</span></div><div class="story-side"><span class="muted">Сценарий пока не подключён</span><span class="muted">История скоро появится</span></div></article>';
 const rating=S.ratings[s.id];const ratingText=rating?"★ "+(rating.sum/rating.count).toFixed(1)+" · "+rating.count:"Без оценок";const duration=Number(s.duration_minutes)>0?'<span class="story-duration">◷ ≈ '+Number(s.duration_minutes)+' минут</span>':"";return '<article class="story-card"><div class="story-art" '+cover+'><span class="story-genre">'+esc((s.genre||[]).join(" · ")||"История")+'</span><span class="story-status">'+(s.completion_status==="completed"?"Завершена":"Не завершена")+'</span><b class="story-title">'+esc(s.title)+'</b>'+duration+'</div><div class="story-side"><button class="btn outline" data-story="'+s.id+'">Узнать больше <span class="btn-arrow">›</span></button><span class="muted">'+ratingText+'</span></div></article>'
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
 $("#story-detail").innerHTML='<div class="detail-cover" '+cover+'><b class="story-title">'+esc(s.title)+'</b></div><h1>'+esc(s.title)+'</h1><div class="detail-meta"><span>'+esc((s.genre||[]).join(" · "))+'</span>'+(Number(s.duration_minutes)>0?'<span class="story-duration">◷ ≈ '+Number(s.duration_minutes)+' минут</span>':"")+'<span>'+(s.completion_status==="completed"?"Завершена":"Не завершена")+'</span><span>'+S.episodes.length+' серий</span><span>'+price+'</span></div><button class="btn primary" id="book-story">'+actionLabel+' <span class="btn-arrow">›</span></button><p class="detail-description">'+esc(s.description||"Описание скоро появится.")+(Number(s.duration_minutes)>0?'<br><span class="muted">Примерная продолжительность одной серии — '+Number(s.duration_minutes)+' минут.</span>':"")+'</p><details class="episode-details"><summary>Серии · '+S.episodes.length+'</summary><div class="episode-list">'+(S.episodes.map(e=>'<div class="episode-row"><span>'+e.episode_number+'. '+esc(e.title)+'</span><span class="'+(done.has(e.id)?"good":"muted")+'">'+(done.has(e.id)?"Пройдена":S.progress.some(x=>x.episode_id===e.id)?"В процессе":"Не начата")+'</span></div>').join("")||'<p class="muted">Серии скоро появятся.</p>')+'</div></details><details class="review-details"><summary>Отзывы · '+ratings.length+' · ★ '+avg+' / 5</summary><div class="review-list">'+reviewsHtml+'</div></details>';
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
 modal('<h2>Подтверди данные</h2><div class="profile-line"><span>Дата и время</span><b>'+new Date(slot.start_at).toLocaleString("ru-RU",{timeZone:S.profile.timezone||zone()})+'</b></div><div class="profile-line"><span>История</span><b>'+esc(S.story.title)+'</b></div><label class="eyebrow">СЦЕНАРИЙ</label><select class="field" id="episode-choice">'+options+'</select><label class="eyebrow">ПСЕВДОНИМ</label><input class="field" id="booking-pseudonym" maxlength="24" value="'+esc(S.profile.pseudonym)+'"><div class="modal-actions"><button class="btn outline" id="no">Отмена</button><button class="btn primary" id="yes">Отправить заявку</button></div>');
 $("#no").onclick=()=>{close();show("detail")};
 $("#yes").onclick=async()=>{
  const episodeId=$("#episode-choice").value||null,chosen=episodes.find(e=>e.id===episodeId);
  const reset=episodeId&&episodes.some(e=>e.episode_number>=chosen.episode_number&&done.has(e.id));
  if(reset){modal('<h2>Сбросить прогресс?</h2><p class="muted">Ты выбрал уже пройденную серию. При подтверждении прогресс этой серии и всех последующих серий будет сброшен. Предыдущие серии сохранятся.</p><div class="modal-actions"><button class="btn outline" id="reset-no">Вернуться</button><button class="btn primary" id="reset-yes">Принимаю</button></div>');$("#reset-no").onclick=()=>{S.episode=chosen;book(id)};$("#reset-yes").onclick=()=>send(episodeId);return}
  await send(episodeId);
 };
 async function send(episodeId){try{await nickname($("#booking-pseudonym")?.value||S.profile.pseudonym)}catch(e){notify(e.message);return}let r=await db.rpc("request_booking_episode",{p_story_id:S.story.id,p_slot_id:id,p_episode_id:episodeId});if(r.error){let msg=r.error.message||"Не удалось отправить заявку.";if(msg.includes("одну заявку на игру в неделю"))msg="Вы уже записались на эту неделю. Ожидайте выхода графика на следующей неделе.";notify(msg);return}const notice=await db.functions.invoke("booking-notify",{body:{action:"request",booking_id:r.data}});close();modal('<h2>Заявка отправлена</h2><p class="muted">Ожидай одобрения владельца или администратора. Мы сообщим тебе о результате.</p>'+(notice.error||notice.data?.error||notice.data?.failed>0?'<p class="muted">Не удалось отправить уведомление владельцу в Telegram. Проверь связь с ботом.</p>':'')+'<button class="btn primary" id="ok">Хорошо</button>');$("#ok").onclick=close}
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
 if(staff()){
  $("#page-games .page-heading h1").innerHTML="Мои <em>истории</em>";
  if($("#page-games .page-heading .eyebrow"))$("#page-games .page-heading .eyebrow").textContent="ИСТОРИИ ИГРОКОВ";
  $(".tabs").hidden=true;
  const r=await db.from("bookings").select("id,user_id,status,story_id,episode_id,created_at,profiles!bookings_user_profile_fkey(pseudonym,username,telegram_id,telegram_username),stories(title),story_episodes!bookings_episode_id_fkey(episode_number,title),schedule_slots!bookings_slot_id_fkey(start_at),story_sessions(id,status,story_memory,created_at,state)").order("created_at",{ascending:false}).limit(500);
  const host=$("#my-games-list");
  if(r.error){host.innerHTML='<p class="muted">Не удалось загрузить архив: '+esc(r.error.message)+'</p>';return}
  const rows=(r.data||[]).map(x=>({ ...x,
   _profile:Array.isArray(x.profiles)?x.profiles[0]:x.profiles,
   _story:Array.isArray(x.stories)?x.stories[0]:x.stories,
   _episode:Array.isArray(x.story_episodes)?x.story_episodes[0]:x.story_episodes,
   _slot:Array.isArray(x.schedule_slots)?x.schedule_slots[0]:x.schedule_slots,
   _sessions:Array.isArray(x.story_sessions)?x.story_sessions:[]
  }));
  const now=Date.now();
  const next=rows.filter(x=>x.status==="confirmed"&&x._slot?.start_at&&new Date(x._slot.start_at).getTime()>=now).sort((a,b)=>new Date(a._slot.start_at)-new Date(b._slot.start_at))[0];
  let nextHtml='<section class="owner-next-booking"><div class="owner-next-head"><span class="eyebrow">БЛИЖАЙШАЯ ЗАПИСЬ</span><span class="owner-next-status">Ожидание записи</span></div><p class="muted">Здесь автоматически появится ближайшая подтверждённая запись.</p></section>';
  if(next){
   const p=next._profile||{},ep=next._episode;
   const prev=rows.filter(x=>x.user_id===next.user_id&&x.story_id===next.story_id&&x.status==="completed"&&x._episode).sort((x,y)=>Number(x._episode.episode_number)-Number(y._episode.episode_number));
   const uniquePrev=[...new Map(prev.map(x=>[x.episode_id,x._episode])).values()];
   const previousChats=prev.filter(x=>x._sessions.length).map(x=>'<button class="owner-archive-episode" data-archive-session="'+esc(x._sessions[0].id)+'" data-archive-label="'+esc((next._story?.title||"История")+" — Серия "+x._episode.episode_number+" · "+x._episode.title)+'">Открыть серию '+x._episode.episode_number+' <span>Перечитать ›</span></button>').join("");
   const tgLink=p.telegram_username?"https://t.me/"+encodeURIComponent(String(p.telegram_username).replace(/^@/,"")):(p.telegram_id?"tg://user?id="+encodeURIComponent(p.telegram_id):"");
   nextHtml='<section class="owner-next-booking"><div class="owner-next-head"><span class="eyebrow">БЛИЖАЙШАЯ ЗАПИСЬ</span><span class="owner-next-status">Подготовиться</span></div><h2>'+esc(p.pseudonym||p.username||"Игрок")+'</h2><p class="muted">'+(p.telegram_username?"@"+esc(p.telegram_username):"Telegram ID: "+esc(p.telegram_id||"не привязан"))+'</p><div class="owner-next-details"><b>'+esc(next._story?.title||"История")+'</b><span>'+(ep?"Серия "+ep.episode_number+" · "+esc(ep.title):"Серия не указана")+'</span><span>'+new Date(next._slot.start_at).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"long",timeStyle:"short"})+" · Москва"+'</span></div><div class="owner-next-prepare"><b>Что подготовить</b><p>'+(uniquePrev.length?"Перечитать серии: "+uniquePrev.map(x=>x.episode_number+". "+esc(x.title)).join(", ")+".":"Это первое прохождение игрока по этой истории.")+'</p></div>'+(previousChats?'<div class="owner-archive-episodes">'+previousChats+'</div>':"")+'<div class="owner-next-actions">'+(tgLink?'<a class="btn outline" href="'+esc(tgLink)+'" target="_blank" rel="noopener">Открыть Telegram игрока</a>':"")+'</div></section>';
  }
  const players=new Map();
  rows.forEach(x=>{if(!x._profile||!x._story)return;if(!players.has(x.user_id))players.set(x.user_id,{profile:x._profile,rows:[]});players.get(x.user_id).rows.push(x)});
  const playerHtml=[...players.entries()].map(([uid,item])=>{
   const p=item.profile,groups=new Map();
   item.rows.forEach(x=>{if(!groups.has(x.story_id))groups.set(x.story_id,{title:x._story.title,rows:[]});groups.get(x.story_id).rows.push(x)});
   const history=[...groups.values()].map(g=>{
    const episodes=g.rows.filter(x=>x._episode||x._sessions.length).sort((a,b)=>Number(a._episode?.episode_number||0)-Number(b._episode?.episode_number||0));
    const buttons=episodes.map(x=>{
     const session=x._sessions[0],label=x._episode?("Серия "+x._episode.episode_number+" · "+x._episode.title):"Переписка";
     return session?'<button class="owner-archive-episode" data-archive-session="'+esc(session.id)+'" data-archive-label="'+esc(g.title+" — "+label)+'">'+esc(label)+' <span>Открыть переписку ›</span></button>':'<span class="muted owner-archive-missing">'+esc(label)+' · переписка не создана</span>';
    }).join("");
    return '<div class="owner-archive-story"><b>'+esc(g.title)+'</b><div class="owner-archive-episodes">'+(buttons||'<span class="muted">Пока нет серий.</span>')+'</div></div>';
   }).join("");
   const link=p.telegram_username?"https://t.me/"+encodeURIComponent(String(p.telegram_username).replace(/^@/,"")):(p.telegram_id?"tg://user?id="+encodeURIComponent(p.telegram_id):"");
   return '<article class="owner-player-card"><div class="owner-player-head"><div><b>'+esc(p.pseudonym||p.username||"Игрок")+'</b><small>'+(p.telegram_username?"@"+esc(p.telegram_username):"Telegram ID: "+esc(p.telegram_id||"не привязан"))+'</small></div>'+(link?'<a href="'+esc(link)+'" target="_blank" rel="noopener">Telegram ↗</a>':"")+'</div>'+history+'</article>';
  }).join("");
  host.innerHTML='<section class="owner-next-booking"><div class="owner-next-head"><span class="eyebrow">TELEGRAM · УПРАВЛЕНИЕ ИСТОРИЕЙ</span><span class="owner-next-status">Один бот</span></div><p class="muted">Сообщения игрока будут приходить сюда. Выбирай персонажа кнопкой и отвечай обычным сообщением.</p><button class="btn outline" id="telegram-bridge-connect">Подключить Telegram</button><p class="muted" id="telegram-bridge-status"></p></section>'+nextHtml+'<div class="owner-archive-heading"><h2>Истории игроков</h2><span>'+players.size+' игроков</span></div>'+(playerHtml||'<p class="muted">Пока нет игроков с игровыми записями.</p>');
  $("[data-archive-session]").forEach(btn=>btn.onclick=()=>openArchivedSession(btn.dataset.archiveSession,btn.dataset.archiveLabel));
  const bridgeButton=$("#telegram-bridge-connect");
  if(bridgeButton)bridgeButton.onclick=async()=>{bridgeButton.disabled=true;bridgeButton.textContent="Подключаем…";const result=await db.functions.invoke("telegram-webhook-setup");const status=$("#telegram-bridge-status");if(result.error||result.data?.error){status.textContent=result.data?.error||result.error?.message||"Не удалось подключить Telegram.";bridgeButton.disabled=false;bridgeButton.textContent="Повторить подключение";return}status.textContent="Telegram подключён. Открой @VISHERAL_STORIES_bot и отправь /start.";bridgeButton.textContent="Подключено";};
  const nextBtn=$("#owner-next-history");
  if(nextBtn)nextBtn.onclick=()=>{const prior=next&&rows.filter(x=>x.user_id===next.user_id&&x.story_id===next.story_id&&x.status==="completed"&&x._sessions.length).sort((x,y)=>new Date(y.created_at)-new Date(x.created_at))[0];if(prior)openArchivedSession(prior._sessions[0].id,(next._story?.title||"История")+" — предыдущая серия");else notify("Предыдущих переписок пока нет.")};
  return;
 }
 $("#page-games .page-heading h1").innerHTML="Мои <em>игры</em>";
 if($("#page-games .page-heading .eyebrow"))$("#page-games .page-heading .eyebrow").textContent="ТВОИ ИСТОРИИ";
 $(".tabs").hidden=false;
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
async function openArchivedSession(sessionId,label){
 modal('<div class="archive-transcript"><div class="archive-transcript-head"><h2>'+esc(label||"Архив переписки")+'</h2><button type="button" class="icon-button" id="archive-transcript-close">×</button></div><div id="archive-transcript-body"><p class="muted">Загружаем переписку…</p></div></div>');
 $("#archive-transcript-close").onclick=close;
 const body=$("#archive-transcript-body");
 const r=await db.from("story_session_events").select("id,event_type,content,metadata,created_at").eq("session_id",sessionId).order("created_at",{ascending:true}).limit(2000);
 if(r.error){body.innerHTML='<p class="muted">Не удалось загрузить переписку: '+esc(r.error.message)+'</p>';return}
 body.innerHTML=(r.data||[]).map(x=>{
  if(x.metadata?.source==="relationship_update")return '<div class="archive-transcript-note">'+esc(x.content)+'</div>';
  if(x.event_type==="author_narration")return '<div class="chat-narration">'+esc(x.content)+'</div>';
  if(x.event_type==="player_message")return '<div class="chat-player"><span>'+esc(x.content)+'</span></div>';
  if(x.event_type==="character_message")return '<div class="chat-character">'+(x.metadata?.character_avatar_url?'<img class="chat-character-avatar" src="'+esc(x.metadata.character_avatar_url)+'" alt="">':"")+'<div><small>'+esc(x.metadata?.character_name||"Персонаж")+'</small><span>'+esc(x.content)+'</span></div></div>';
  if(x.event_type==="media_message"){const media=x.metadata?.media_type==="video"?'<video controls playsinline src="'+esc(x.metadata?.media_url||"")+'"></video>':'<img loading="lazy" src="'+esc(x.metadata?.media_url||"")+'" alt="">';return '<div class="chat-media">'+media+(x.metadata?.caption?'<p>'+esc(x.metadata.caption)+'</p>':"")+'</div>'}
  if(x.event_type==="choice_made")return '<div class="archive-transcript-note">Выбор: '+esc(x.content)+'</div>';
  return "";
 }).join("")||'<p class="muted">В этой серии пока нет сообщений.</p>';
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

async function storiesAdmin(o){
 const r=await db.from("stories").select("id,title,description,genre,duration_minutes,cover_url,status,completion_status,price_amount,price_currency,created_at,updated_at,settings").order("updated_at",{ascending:false});
 if(r.error){o.textContent=r.error.message;return}
 const stories=r.data||[];
 const [epRes]=await Promise.all([db.from("story_episodes").select("id,story_id,episode_number,status")]);
 if(epRes.error){o.textContent=epRes.error.message;return}
 const episodes=epRes.data||[];
 const counts={draft:stories.filter(x=>x.status==="draft").length,published:stories.filter(x=>x.status==="published").length};
 let page=1,filter="all",query="";
 o.innerHTML='<div class="stories-dashboard">'+
 '<div class="story-counter-grid"><button class="story-counter" data-counter="draft"><span>Черновики</span><strong>'+counts.draft+'</strong></button><button class="story-counter" data-counter="published"><span>Опубликованные</span><strong>'+counts.published+'</strong></button></div>'+
 '<div class="story-create-actions"><button class="btn primary" id="story-create">＋ Создать новую историю</button><button class="btn outline" id="episode-create">＋ Создать новую серию</button></div>'+
 '<div class="story-list-tools"><select class="field" id="story-filter"><option value="all">Все истории</option><option value="published">Опубликованные</option><option value="draft">Черновики</option></select><input class="field" id="story-search" placeholder="Поиск по названию"></div>'+
 '<div id="story-admin-list" class="story-admin-list"></div><div id="story-admin-pages" class="story-admin-pages"></div></div>';
 const host=$("#story-admin-list"),pages=$("#story-admin-pages");
 function render(){
  const filtered=stories.filter(s=>(filter==="all"||s.status===filter)&&s.title.toLowerCase().includes(query));
  const size=5,total=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(page,total);
  const visible=filtered.slice((page-1)*size,page*size);
  host.innerHTML=visible.length?visible.map(s=>{
   const eps=episodes.filter(e=>e.story_id===s.id),pub=eps.filter(e=>e.status==="published").length,drafts=eps.filter(e=>e.status==="draft").length;
   return '<button class="story-admin-card" data-story-open="'+s.id+'">'+
    (s.cover_url?'<img class="story-admin-cover" src="'+esc(s.cover_url)+'" alt="">':'<span class="story-admin-cover story-cover-empty">✧</span>')+
    '<span class="story-admin-card-copy"><b>'+esc(s.title)+'</b><small>'+esc((s.genre||[]).join(" · ")||"Жанр не указан")+' · '+(s.completion_status==="completed"?"Завершена":"В процессе")+'</small><small>'+pub+' опубликовано · '+drafts+' черновик(а)</small></span>'+
    '<span class="story-status '+(s.status==="published"?"is-published":"is-draft")+'">'+(s.status==="published"?"Опубликована":"Черновик")+'</span></button>';
  }).join(""):'<p class="muted story-empty">Историй пока нет. Создай первую историю.</p>';
  pages.innerHTML=total>1?'<button class="btn outline" id="story-prev" '+(page===1?'disabled':'')+'>Назад</button><span>Страница '+page+' из '+total+'</span><button class="btn outline" id="story-next" '+(page===total?'disabled':'')+'>Далее</button>':'';
  $("#story-prev")?.addEventListener("click",()=>{page--;render()});$("#story-next")?.addEventListener("click",()=>{page++;render()});
  $$("[data-story-open]").forEach(b=>b.onclick=()=>storyEditor(o,b.dataset.storyOpen));
 }
 $("#story-filter").onchange=e=>{filter=e.target.value;page=1;render()};
 $("#story-search").oninput=e=>{query=e.target.value.trim().toLocaleLowerCase("ru");page=1;render()};
 $$("[data-counter]").forEach(b=>b.onclick=()=>{$("#story-filter").value=b.dataset.counter;filter=b.dataset.counter;page=1;render()});
 $("#story-create").onclick=async()=>{
  const x=await db.from("stories").insert({title:"Новая история",description:"",genre:[],status:"draft",completion_status:"in_progress",author_id:S.user.id,ai_mode:"scripted",settings:{age_rating:"",player_role:{is_player_character:true,narration_person:"second_person",neutral_until_gender_known:true}}}).select("*").single();
  if(x.error){notify(x.error.message);return}
  const ep=await db.from("story_episodes").insert({story_id:x.data.id,episode_number:1,title:"Серия 1",content:"",status:"draft"}).select("*").single();
  if(ep.error){notify("История создана, но серию создать не удалось: "+ep.error.message);storiesAdmin(o);return}
  storyEditor(o,x.data.id);
 };
 $("#episode-create").onclick=()=>{
  if(!stories.length){notify("Сначала создай историю.");return}
  modal('<h2>Новая серия</h2><p class="muted">Выбери историю, к которой добавится черновик серии.</p><select class="field" id="new-episode-story">'+stories.map(s=>'<option value="'+s.id+'">'+esc(s.title)+'</option>').join("")+'</select><div class="modal-actions"><button class="btn outline" id="new-episode-cancel">Отмена</button><button class="btn primary" id="new-episode-confirm">Создать черновик</button></div>');
  $("#new-episode-cancel").onclick=close;
  $("#new-episode-confirm").onclick=async()=>{
   const storyId=$("#new-episode-story").value;const er=await db.from("story_episodes").select("episode_number").eq("story_id",storyId).order("episode_number",{ascending:false}).limit(1);
   if(er.error){notify(er.error.message);return}
   const n=(er.data?.[0]?.episode_number||0)+1;
   const x=await db.from("story_episodes").insert({story_id:storyId,episode_number:n,title:"Серия "+n,content:"",status:"draft"}).select("id").single();
   if(x.error){notify(x.error.message);return}
   close();storyEditor(o,storyId,x.data.id);
  };
 };
 render();
}
async function storyUpload(file,storyId,kind){
 if(!file)return null;
 if(!/^image\/(png|jpeg|webp|gif)|^video\/(mp4|webm|quicktime)$/.test(file.type)){throw Error("Поддерживаются изображения PNG/JPG/WEBP/GIF и видео MP4/WEBM/MOV.")}
 const path=storyId+"/"+kind+"/"+Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
 const up=await db.storage.from("story-backgrounds").upload(path,file,{upsert:true,contentType:file.type});
 if(up.error)throw up.error;
 return db.storage.from("story-backgrounds").getPublicUrl(path).data.publicUrl;
}
async function storyEditor(o,storyId,focusEpisodeId){
 const [sr,er,cr]=await Promise.all([
  db.from("stories").select("*").eq("id",storyId).single(),
  db.from("story_episodes").select("*").eq("story_id",storyId).order("episode_number"),
  db.from("story_characters").select("*").eq("story_id",storyId).order("sort_order")
 ]);
 if(sr.error||er.error||cr.error){o.textContent=(sr.error||er.error||cr.error).message;return}
 const story=sr.data,episodes=er.data||[],characters=cr.data||[];
 if(!episodes.length){notify("У истории пока нет серий.");storiesAdmin(o);return}
 const settings=story.settings||{};
 const episode=episodes.find(e=>e.id===focusEpisodeId)||episodes[0];
 const [sceneRes,choiceRes]=await Promise.all([db.from("story_scenes").select("*").eq("episode_id",episode.id).order("scene_order"),db.from("story_scene_choices").select("*")]);
 if(sceneRes.error||choiceRes.error){o.textContent=(sceneRes.error||choiceRes.error).message;return}
 const scenes=sceneRes.data||[],allChoices=choiceRes.data||[],choicesByScene=Object.fromEntries(scenes.map(sc=>[sc.id,allChoices.filter(ch=>ch.scene_id===sc.id)]));
 $("#admin-view-heading").textContent=story.title;
 o.innerHTML='<div class="story-editor">'+
 '<button class="back-link" id="story-editor-back">← К списку историй</button>'+
 '<div class="story-editor-top"><div><p class="eyebrow">КРЕАТОР ИСТОРИЙ</p><h2>'+esc(story.title)+'</h2><p class="muted">Черновик · изменения сохраняются отдельно от публикации</p></div><span class="story-status is-draft">Черновик</span></div>'+
 '<section class="story-editor-section"><h3>1. Основная информация</h3><div class="story-editor-grid">'+
 '<label>Название<input class="field" id="ed-title" value="'+esc(story.title)+'"></label>'+
 '<label>Жанры<input class="field" id="ed-genre" value="'+esc((story.genre||[]).join(", "))+'" placeholder="Мистика, романтика, хоррор"></label>'+
 '<label>Возрастное ограничение<select class="field" id="ed-age"><option value="">Не выбрано</option>'+["0+","6+","12+","16+","18+"].map(v=>'<option '+(settings.age_rating===v?'selected':'')+'>'+v+'</option>').join("")+'</select></label>'+
 '<label>Примерная продолжительность одной серии, минут<input class="field" id="ed-duration" type="number" min="1" value="'+(story.duration_minutes||"")+'"></label>'+
 '<label>Статус истории<select class="field" id="ed-completion"><option value="in_progress" '+(story.completion_status!=="completed"?"selected":"")+'>В процессе</option><option value="completed" '+(story.completion_status==="completed"?"selected":"")+'>Завершена</option></select></label>'+
 '<label>Цена в Telegram Stars<input class="field" id="ed-price" type="number" min="0" step="1" value="'+Number(story.price_amount||0)+'"></label>'+
 '</div><label>Описание для каталога<textarea class="field" id="ed-description" rows="3">'+esc(story.description||"")+'</textarea></label>'+
 '<label class="story-upload-label">Обложка истории<input id="ed-cover-file" type="file" accept="image/png,image/jpeg,image/webp"><span class="muted">Загрузи изображение; ссылка сохранится в настройках истории.</span></label>'+
 '<div class="story-url-row"><input class="field" id="ed-cover-url" value="'+esc(story.cover_url||"")+'" placeholder="Ссылка на обложку">'+(story.cover_url?'<img src="'+esc(story.cover_url)+'" alt="">':"")+'</div>'+
 '<button class="btn primary" id="ed-save-main">Сохранить основную информацию</button></section>'+
 '<section class="story-editor-section"><h3>2. Дизайн игрового чата</h3><p class="muted">Аватарка и фон чата принадлежат истории. Смена фона задаётся автором в конкретных точках сценария.</p>'+
 '<label>Аватарка чата<input class="field" id="ed-chat-avatar" value="'+esc(settings.chat_avatar_url||"")+'" placeholder="Ссылка на аватарку"></label><label class="story-upload-label">Загрузить аватарку<input id="ed-chat-avatar-file" type="file" accept="image/png,image/jpeg,image/webp"></label>'+
 '<label>Начальный фон<input class="field" id="ed-chat-background" value="'+esc(settings.initial_background_url||"")+'" placeholder="Ссылка на начальный фон"></label><label class="story-upload-label">Загрузить начальный фон<input id="ed-chat-background-file" type="file" accept="image/png,image/jpeg,image/webp"></label>'+
 '<label>Точки смены фона (JSON)<textarea class="field" id="ed-background-triggers" rows="4" placeholder=\'[{"scene_id":"...","after_event_index":3,"background_url":"..."}]\'>'+esc(JSON.stringify(settings.background_changes||[],null,2))+'</textarea></label>'+
 '<button class="btn outline" id="ed-save-chat">Сохранить дизайн чата</button></section>'+
 '<section class="story-editor-section"><h3>3. Персонажи</h3><p class="muted">Мия как главная героиня не создаётся отдельным NPC. Для мужской ветки предусмотрен альтернативный персонаж Мия; для женской — Ной.</p><div id="ed-characters" class="story-character-list">'+characters.map(c=>'<article class="story-character-row"><div><b>'+esc(c.name)+'</b><small>'+esc(c.role_label||"Персонаж")+'</small><small>'+(c.voice_profile?.branch_condition==="player_gender=male"?"Мужская ветка":c.voice_profile?.branch_condition==="player_gender=female"?"Женская ветка":"Все игроки")+'</small></div><button class="btn outline" data-character-edit="'+c.id+'">Редактировать</button></article>').join("")+'</div><button class="btn outline" id="ed-add-character">＋ Добавить персонажа</button></section>'+
 '<section class="story-editor-section"><h3>4. Сценарий и сцены</h3><label>Выбрать сценарий<select class="field" id="ed-episode">'+episodes.map(e=>'<option value="'+e.id+'" '+(e.id===episode.id?"selected":"")+'>Серия '+e.episode_number+' · '+esc(e.title)+' · '+(e.status==="published"?"опубликована":"черновик")+'</option>').join("")+'</select></label><div class="story-scene-list">'+
 scenes.map(sc=>{
 const ev=Array.isArray(sc.script_events)?sc.script_events:[];
 const eventRows=ev.map((x,i)=>'<div class="story-event-row" data-event-row="'+sc.id+'-'+i+'"><label>Тип<select class="field" data-ev-type="'+sc.id+'-'+i+'"><option value="author_narration" '+(x.type==="author_narration"?"selected":"")+'>Повествование</option><option value="character_message" '+(x.type==="character_message"?"selected":"")+'>Реплика персонажа</option><option value="player_checkpoint" '+(x.type==="player_checkpoint"?"selected":"")+'>Точка выбора игрока</option><option value="player_reply" '+(x.type==="player_reply"?"selected":"")+'>Авторский ответ игрока</option><option value="media_message" '+(x.type==="media_message"?"selected":"")+'>Фото / медиа</option></select></label><label>Персонаж / говорящий<input class="field" data-ev-speaker="'+sc.id+'-'+i+'" value="'+esc(x.speaker||"")+'"></label><label>Текст<textarea class="field" rows="3" data-ev-content="'+sc.id+'-'+i+'">'+esc(x.content||"")+'</textarea></label><label>Ссылка на медиа<input class="field" data-ev-media-url="'+sc.id+'-'+i+'" value="'+esc(x.media_url||"")+'"></label><label>Подпись к медиа<input class="field" data-ev-caption="'+sc.id+'-'+i+'" value="'+esc(x.caption||"")+'"></label><label>Фон после этой реплики<input class="field" data-ev-bg-url="'+sc.id+'-'+i+'" value="'+esc(x.background_url_after||"")+'" placeholder="Ссылка на изображение (необязательно)"></label><label class="story-upload-label">Загрузить фон после реплики<input type="file" accept="image/png,image/jpeg,image/webp" data-ev-bg-file="'+sc.id+'-'+i+'"></label><label><input type="checkbox" data-ev-pause="'+sc.id+'-'+i+'" '+(x.pause_after?"checked":"")+'> Пауза после события</label><div class="modal-actions"><button class="btn outline" data-ev-up="'+sc.id+'-'+i+'" '+(i===0?"disabled":"")+'>↑</button><button class="btn outline" data-ev-down="'+sc.id+'-'+i+'" '+(i===ev.length-1?"disabled":"")+'>↓</button><button class="btn outline" data-ev-delete="'+sc.id+'-'+i+'">Удалить</button></div></div>').join("");
 const ch=choicesByScene[sc.id]||[];
 const choiceRows=ch.map(c=>'<div class="story-branch-card"><small>Точка выбора: событие № '+Number(c.conditions?.checkpoint_index??ev.findIndex(x=>x.type==="player_checkpoint"))+'</small>'+(c.effects?._assistant_test?'<small>ТЕСТОВЫЙ ВАРИАНТ</small>':'')+'<b>'+esc(c.label)+'</b><span>Переход: '+esc(scenes.find(x=>x.id===c.next_scene_id)?.title||"Продолжить эту сцену")+'</span><div class="modal-actions"><button class="btn outline" data-choice-edit="'+c.id+'">Изменить</button><button class="btn outline" data-choice-delete="'+c.id+'">Удалить</button></div></div>').join("");
 return '<details class="story-scene-card"><summary>Сцена '+sc.scene_order+' · '+esc(sc.title)+' <small> · '+ev.length+' событий</small></summary><label>Название сцены<input class="field" data-scene-title="'+sc.id+'" value="'+esc(sc.title)+'"></label><label>Начало сцены<textarea class="field" rows="2" data-scene-opening="'+sc.id+'">'+esc(sc.opening_text||"")+'</textarea></label><label>Заметки для игрового движка<textarea class="field" rows="3" data-scene-notes="'+sc.id+'">'+esc(sc.director_notes||"")+'</textarea></label><button class="btn outline" data-scene-save="'+sc.id+'">Сохранить сцену</button><section class="story-editor-section"><h4>Порядок событий</h4><p class="muted">Меняй тип, текст и порядок событий. Выборы привязаны к конкретной точке.</p>'+eventRows+'<button class="btn outline" data-event-add="'+sc.id+'">＋ Добавить событие</button><button class="btn primary" data-event-save="'+sc.id+'">Сохранить события</button></section><section class="story-editor-section"><h4>Выборы и переходы</h4><p class="muted">Варианты могут вести в разные сцены или продолжать текущую; ветки могут сходиться.</p>'+choiceRows+'<button class="btn outline" data-choice-add="'+sc.id+'">＋ Добавить выбор</button></section><div class="story-scene-media"><label>Добавить фото или видео в эту сцену<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime" data-scene-media="'+sc.id+'"></label><input class="field" data-media-caption="'+sc.id+'" placeholder="Подпись (необязательно)"><input class="field" type="number" min="0" data-media-after="'+sc.id+'" placeholder="После события № (0 — в начале)"></div></details>';
}).join("")+
 '</div><button class="btn outline" id="ed-add-scene">＋ Добавить сцену</button></section>'+
 '<section class="story-editor-section"><h3>5. Исходный сценарий</h3><p class="muted">Исходный текст хранится отдельно. Редактирование здесь не меняет уже выделенные сцены, пока ты отдельно их не сохранишь.</p><label>Сценарий<select class="field" id="ed-source-episode">'+episodes.map(e=>'<option value="'+e.id+'" '+(e.id===episode.id?"selected":"")+'>Серия '+e.episode_number+'</option>').join("")+'</select></label><textarea class="field story-source-text" id="ed-source" rows="18">'+esc(episode.content||"")+'</textarea><label class="story-upload-label">Загрузить текстовый файл<input type="file" id="ed-source-file" accept=".txt,.md,text/plain,text/markdown"></label><button class="btn primary" id="ed-save-source">Сохранить исходный текст</button></section>'+
 '<section class="story-editor-section"><h3>6. Логика игрока и романтические ветки</h3><p class="muted">Игрок — главная роль. Псевдоним берётся из профиля, грамматический род — из подтверждённого профиля или устойчивых языковых сигналов. Пока род неизвестен, повествование использует нейтральные формулировки.</p><div class="story-branch-card"><b>Игрок женского пола</b><span>Романтическая ветка: Ной</span></div><div class="story-branch-card"><b>Игрок мужского пола</b><span>Романтическая ветка: Мия (альтернативный NPC)</span></div><p class="muted">Сами ветки и динамические формы обращения будут подключаться к игровому движку отдельно; здесь сохраняются авторские настройки и структура.</p></section>'+
 '<div class="story-editor-footer"><span class="muted">'+(settings.test_copy?'Тестовая копия: публикация заблокирована.':story.status==="published"?'История уже опубликована.':'Перед публикацией проверь структуру сценария.')+'</span><button class="btn primary" id="ed-publish" '+(settings.test_copy||story.status==="published"?'disabled':'')+'>Опубликовать историю</button><button class="btn outline" id="ed-back-list">Вернуться к историям</button></div></div>';

 $("#ed-publish")?.addEventListener("click",async()=>{
  if(settings.test_copy||story.status==="published")return;
  const [ss,cc,chars]=await Promise.all([db.from("story_scenes").select("id,title,is_start,script_events").eq("episode_id",episode.id),db.from("story_scene_choices").select("scene_id,next_scene_id,conditions,is_visible").eq("is_visible",true),db.from("story_characters").select("id").eq("story_id",storyId).eq("is_active",true)]);
  const err=ss.error||cc.error||chars.error;if(err){notify(err.message);return}
  const list=ss.data||[],choices=cc.data||[];
  if(!list.length||!list.some(x=>x.is_start)){notify("Нужна стартовая сцена.");return}
  if(!(chars.data||[]).length){notify("Добавь хотя бы одного активного персонажа.");return}
  for(const sc of list){
   const events=Array.isArray(sc.script_events)?sc.script_events:[];
   if(!events.length){notify("В сцене «"+sc.title+"» нет событий.");return}
   const checkpoints=events.map((x,i)=>x?.type==="player_checkpoint"?i:-1).filter(i=>i>=0);
   if(checkpoints.some(idx=>!choices.some(c=>c.scene_id===sc.id&&Number(c.conditions?.checkpoint_index??checkpoints[0])===idx))){notify("В сцене «"+sc.title+"» есть точка без вариантов ответа.");return}
   if(events.some(x=>x.type==="media_message"&&!x.media_url)){notify("В сцене «"+sc.title+"» у медиа нет ссылки на файл.");return}
  }
  const ep=await db.from("story_episodes").update({status:"published",updated_at:new Date().toISOString()}).eq("id",episode.id);
  if(ep.error){notify(ep.error.message);return}
  const st=await db.from("stories").update({status:"published",updated_at:new Date().toISOString()}).eq("id",storyId).eq("status","draft");
  if(st.error){notify(st.error.message);return}
  notify("История опубликована.");storiesAdmin(o);
 }); $("#story-editor-back").onclick=()=>storiesAdmin(o);$("#ed-back-list").onclick=()=>storiesAdmin(o);
 $("#ed-episode").onchange=e=>storyEditor(o,storyId,e.target.value);
 $("#ed-source-episode").onchange=e=>storyEditor(o,storyId,e.target.value);
 async function uploadInto(inputId,targetId,kind){
  const file=$(inputId).files?.[0];if(!file)return;
  try{const url=await storyUpload(file,storyId,kind);$(targetId).value=url;notify("Файл загружен. Сохрани изменения.");}
  catch(err){notify("Не удалось загрузить файл: "+err.message)}
 }
 $("#ed-cover-file").onchange=()=>uploadInto("#ed-cover-file","#ed-cover-url","cover");
 $("#ed-chat-avatar-file").onchange=()=>uploadInto("#ed-chat-avatar-file","#ed-chat-avatar","chat-avatar");
 $("#ed-chat-background-file").onchange=()=>uploadInto("#ed-chat-background-file","#ed-chat-background","backgrounds");
 $("[data-ev-bg-file]").forEach(input=>input.onchange=async()=>{const file=input.files?.[0];if(!file)return;const id=input.dataset.evBgFile;try{const url=await storyUpload(file,storyId,"backgrounds");$('[data-ev-bg-url="'+id+'"]').value=url;notify("Фон загружен. Нажми «Сохранить события».")}catch(err){notify("Не удалось загрузить фон: "+err.message)}});
 $("#ed-save-main").onclick=async()=>{
  const title=$("#ed-title").value.trim();if(!title){notify("Укажи название истории.");return}
  const genres=$("#ed-genre").value.split(",").map(x=>x.trim()).filter(Boolean);
  const st={...(story.settings||{}),age_rating:$("#ed-age").value,chat_avatar_url:$("#ed-chat-avatar")?.value||settings.chat_avatar_url||"",initial_background_url:$("#ed-chat-background")?.value||settings.initial_background_url||""};
  const up=await db.from("stories").update({title,description:$("#ed-description").value.trim(),genre:genres,duration_minutes:$("#ed-duration").value?Number($("#ed-duration").value):null,completion_status:$("#ed-completion").value,price_amount:Number($("#ed-price").value||0),price_currency:Number($("#ed-price").value||0)>0?"XTR":null,cover_url:$("#ed-cover-url").value.trim()||null,settings:st,updated_at:new Date().toISOString()}).eq("id",storyId);
  if(up.error){notify(up.error.message);return}notify("Основная информация сохранена.");storyEditor(o,storyId,episode.id);
 };
 $("#ed-save-chat").onclick=async()=>{
  let changes;try{changes=JSON.parse($("#ed-background-triggers").value||"[]");if(!Array.isArray(changes))throw Error("Нужен массив JSON");}catch(err){notify("Проверь JSON точек смены фона: "+err.message);return}
  const st={...(story.settings||{}),chat_avatar_url:$("#ed-chat-avatar").value.trim(),initial_background_url:$("#ed-chat-background").value.trim(),background_changes:changes};
  const up=await db.from("stories").update({settings:st,updated_at:new Date().toISOString()}).eq("id",storyId);
  if(up.error){notify(up.error.message);return}notify("Дизайн игрового чата сохранён.");storyEditor(o,storyId,episode.id);
 };
 $("#ed-save-source").onclick=async()=>{
  const eid=$("#ed-source-episode").value;const up=await db.from("story_episodes").update({content:$("#ed-source").value,updated_at:new Date().toISOString()}).eq("id",eid);
  if(up.error){notify(up.error.message);return}notify("Исходный сценарий сохранён.");
 };
 $("#ed-source-file").onchange=async e=>{const f=e.target.files?.[0];if(!f)return;$("#ed-source").value=await f.text();notify("Текст загружен в редактор. Нажми «Сохранить исходный текст» после проверки.")};
 $$("[data-scene-save]").forEach(b=>b.onclick=async()=>{
  const id=b.dataset.sceneSave;const up=await db.from("story_scenes").update({title:$('[data-scene-title="'+id+'"]').value.trim(),opening_text:$('[data-scene-opening="'+id+'"]').value,director_notes:$('[data-scene-notes="'+id+'"]').value,updated_at:new Date().toISOString()}).eq("id",id);
  if(up.error){notify(up.error.message);return}notify("Сцена сохранена.");
 });

 function readEvents(id){
  return $$('[data-event-row^="'+id+'-"]').map(row=>{
   const i=Number(row.dataset.eventRow.slice(37)),original=(scenes.find(x=>x.id===id)?.script_events||[])[i]||{};
   return {...original,type:$('[data-ev-type="'+id+'-'+i+'"]').value,speaker:$('[data-ev-speaker="'+id+'-'+i+'"]').value.trim(),content:$('[data-ev-content="'+id+'-'+i+'"]').value,media_url:$('[data-ev-media-url="'+id+'-'+i+'"]').value.trim(),caption:$('[data-ev-caption="'+id+'-'+i+'"]').value.trim(),background_url_after:$('[data-ev-bg-url="'+id+'-'+i+'"]').value.trim(),pause_after:$('[data-ev-pause="'+id+'-'+i+'"]').checked};
  });
 }
 async function saveEvents(id,events){
  const r=await db.from("story_scenes").update({script_events:events.map((x,i)=>({...x,sequence_index:i})),updated_at:new Date().toISOString()}).eq("id",id);
  if(r.error){notify("Не удалось сохранить события: "+r.error.message);return false}return true;
 }
 $("[data-event-save]").forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.eventSave;if(await saveEvents(id,readEvents(id))){notify("События сохранены.");storyEditor(o,storyId,episode.id)}});
 $("[data-event-add]").forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.eventAdd,events=readEvents(id);events.push({type:"author_narration",speaker:"",content:"",pause_after:false});if(await saveEvents(id,events))storyEditor(o,storyId,episode.id)});
 $("[data-ev-delete]").forEach(btn=>btn.onclick=async()=>{const t=btn.dataset.evDelete,id=t.slice(0,36),i=Number(t.slice(37)),events=readEvents(id);events.splice(i,1);if(await saveEvents(id,events))storyEditor(o,storyId,episode.id)});
 $("[data-ev-up],[data-ev-down]").forEach(btn=>btn.onclick=async()=>{const t=btn.dataset.evUp||btn.dataset.evDown,id=t.slice(0,36),i=Number(t.slice(37)),events=readEvents(id),k=btn.hasAttribute("data-ev-up")?i-1:i+1;if(k<0||k>=events.length)return;[events[i],events[k]]=[events[k],events[i]];if(await saveEvents(id,events))storyEditor(o,storyId,episode.id)});
 function editChoice(sceneId,c){
  c=c||{label:"",next_scene_id:"",conditions:{},effects:{}};
  const sceneEvents=scenes.find(x=>x.id===sceneId)?.script_events||[],checkpoints=sceneEvents.map((x,i)=>x?.type==="player_checkpoint"?i:-1).filter(i=>i>=0);
  const checkpointOptions=checkpoints.map(i=>'<option value="'+i+'" '+(Number(c.conditions?.checkpoint_index??checkpoints[0])===i?"selected":"")+'>'+i+'</option>').join("");
  const targets='<option value="">Продолжить эту сцену</option>'+scenes.filter(x=>x.id!==sceneId).map(x=>'<option value="'+x.id+'" '+(x.id===c.next_scene_id?"selected":"")+'>'+esc(x.title)+'</option>').join("");
  modal('<h2>Выбор игрока</h2><label>Точка выбора — индекс события<select class="field" id="choice-checkpoint">'+checkpointOptions+'</select></label><label>Текст варианта<textarea class="field" id="choice-label">'+esc(c.label)+'</textarea></label><label>Следующая сцена<select class="field" id="choice-target">'+targets+'</select></label><label>Дополнительные условия (JSON)<textarea class="field" id="choice-conditions">'+esc(JSON.stringify(c.conditions||{}))+'</textarea></label><label>Последствия (JSON)<textarea class="field" id="choice-effects">'+esc(JSON.stringify(c.effects||{}))+'</textarea></label><div class="modal-actions"><button class="btn outline" id="choice-cancel">Отмена</button><button class="btn primary" id="choice-save" '+(!checkpoints.length?"disabled":"")+'>Сохранить</button></div>');
  $("#choice-cancel").onclick=close;$("#choice-save").onclick=async()=>{let conditions,effects;try{conditions=JSON.parse($("#choice-conditions").value||"{}");effects=JSON.parse($("#choice-effects").value||"{}")}catch(e){notify("Проверь JSON условий и последствий.");return}const label=$("#choice-label").value.trim();if(!label){notify("Добавь текст выбора.");return}conditions.checkpoint_index=Number($("#choice-checkpoint").value);const payload={scene_id:sceneId,label,next_scene_id:$("#choice-target").value||null,conditions,effects,is_visible:true,choice_order:(choicesByScene[sceneId]||[]).filter(x=>Number(x.conditions?.checkpoint_index??checkpoints[0])===conditions.checkpoint_index).length+1};const r=c.id?await db.from("story_scene_choices").update(payload).eq("id",c.id):await db.from("story_scene_choices").insert(payload);if(r.error){notify("Не удалось сохранить выбор: "+r.error.message);return}close();storyEditor(o,storyId,episode.id)};
 }
 $("[data-choice-add]").forEach(btn=>btn.onclick=()=>editChoice(btn.dataset.choiceAdd,null));
 $("[data-choice-edit]").forEach(btn=>btn.onclick=()=>{const c=allChoices.find(x=>x.id===btn.dataset.choiceEdit);if(c)editChoice(c.scene_id,c)});
 $("[data-choice-delete]").forEach(btn=>btn.onclick=async()=>{const r=await db.from("story_scene_choices").delete().eq("id",btn.dataset.choiceDelete);if(r.error){notify("Не удалось удалить выбор: "+r.error.message);return}storyEditor(o,storyId,episode.id)});
 $("#ed-add-scene").onclick=async()=>{
  const next=(scenes.reduce((m,x)=>Math.max(m,x.scene_order||0),0))+1;
  const up=await db.from("story_scenes").insert({story_id:storyId,episode_id:episode.id,title:"Новая сцена",scene_order:next,opening_text:"",director_notes:"",script_events:[],is_start:false}).select("id").single();
  if(up.error){notify(up.error.message);return}storyEditor(o,storyId,episode.id);
 };
 $$("[data-scene-media]").forEach(input=>input.onchange=async()=>{
  const file=input.files?.[0];if(!file)return;const id=input.dataset.sceneMedia;
  try{
   const url=await storyUpload(file,storyId,"scene-media");
   const row=scenes.find(x=>x.id===id);const events=[...(row.script_events||[])];
   events.push({type:"media_message",media_type:file.type.startsWith("video/")?"video":"image",media_url:url,caption:$('[data-media-caption="'+id+'"]').value.trim(),trigger_after_sequence_index:Number($('[data-media-after="'+id+'"]').value||0),speaker:"media",pause_after:false,sequence_index:events.length});
   const up=await db.from("story_scenes").update({script_events:events,updated_at:new Date().toISOString()}).eq("id",id);
   if(up.error)throw up.error;notify("Медиа добавлено в структуру сцены. Игровая отправка будет подключена к движку.");
  }catch(err){notify("Не удалось добавить медиа: "+err.message)}
 });
 $("#ed-add-character").onclick=()=>{
  modal('<h2>Новый персонаж</h2><label>Имя<input class="field" id="new-char-name"></label><label>Роль в истории<input class="field" id="new-char-role"></label><label>Ветка<select class="field" id="new-char-branch"><option value="all">Все игроки</option><option value="female">Только женская ветка</option><option value="male">Только мужская ветка</option></select></label><label>Внешность<textarea class="field" id="new-char-appearance"></textarea></label><label>Характер<textarea class="field" id="new-char-personality"></textarea></label><label>Манера речи<textarea class="field" id="new-char-speech"></textarea></label><div class="modal-actions"><button class="btn outline" id="new-char-cancel">Отмена</button><button class="btn primary" id="new-char-save">Добавить</button></div>');
  $("#new-char-cancel").onclick=close;$("#new-char-save").onclick=async()=>{
   const name=$("#new-char-name").value.trim();if(!name){notify("Укажи имя персонажа.");return}
   const branch=$("#new-char-branch").value;
   const up=await db.from("story_characters").insert({story_id:storyId,name,role_label:$("#new-char-role").value.trim(),appearance:$("#new-char-appearance").value,personality:$("#new-char-personality").value,speech_style:$("#new-char-speech").value,backstory:"",goals:"",voice_profile:{branch_condition:branch==="all"?"all_players":"player_gender="+branch},sort_order:characters.length+1}).select("id").single();
   if(up.error){notify(up.error.message);return}close();storyEditor(o,storyId,episode.id);
  };
 };
 $$("[data-character-edit]").forEach(b=>b.onclick=()=>{
  const c=characters.find(x=>x.id===b.dataset.characterEdit);if(!c)return;
  const branch=c.voice_profile?.branch_condition||"all_players";
  modal('<h2>Персонаж · '+esc(c.name)+'</h2><label>Имя<input class="field" id="char-name" value="'+esc(c.name)+'"></label><label>Роль<input class="field" id="char-role" value="'+esc(c.role_label||"")+'"></label><label>Внешность<textarea class="field" id="char-appearance">'+esc(c.appearance||"")+'</textarea></label><label>Характер<textarea class="field" id="char-personality">'+esc(c.personality||"")+'</textarea></label><label>Манера речи<textarea class="field" id="char-speech">'+esc(c.speech_style||"")+'</textarea></label><label>Предыстория<textarea class="field" id="char-backstory">'+esc(c.backstory||"")+'</textarea></label><label>Цели<textarea class="field" id="char-goals">'+esc(c.goals||"")+'</textarea></label><label>Ветка<select class="field" id="char-branch"><option value="all_players" '+(branch==="all_players"?"selected":"")+'>Все игроки</option><option value="player_gender=female" '+(branch==="player_gender=female"?"selected":"")+'>Женская ветка</option><option value="player_gender=male" '+(branch==="player_gender=male"?"selected":"")+'>Мужская ветка</option></select></label><div class="modal-actions"><button class="btn outline" id="char-cancel">Отмена</button><button class="btn primary" id="char-save">Сохранить</button></div>');
  $("#char-cancel").onclick=close;$("#char-save").onclick=async()=>{
   const vp={...(c.voice_profile||{}),branch_condition:$("#char-branch").value};
   const up=await db.from("story_characters").update({name:$("#char-name").value.trim(),role_label:$("#char-role").value.trim(),appearance:$("#char-appearance").value,personality:$("#char-personality").value,speech_style:$("#char-speech").value,backstory:$("#char-backstory").value,goals:$("#char-goals").value,voice_profile:vp,updated_at:new Date().toISOString()}).eq("id",c.id);
   if(up.error){notify(up.error.message);return}close();storyEditor(o,storyId,episode.id);
  };
 });
}

async function adminSection(s){if(!staff()){notify("Панель доступна только владельцу и администраторам.");show("profile");return}let o=$("#admin-content");const labels={users:"Пользователи",blocked:"Заблокированные",stories:"Истории",schedule:"Расписание",bookings:"Записи",reviews:"Отзывы",stats:"Статистика",settings:"Настройки приложения"};$("#admin-menu").hidden=true;$("#admin-view").hidden=false;$("#admin-view-heading").textContent=labels[s]||"Раздел панели";$("#admin-back").onclick=()=>{ $("#admin-view").hidden=true;$("#admin-menu").hidden=false;o.innerHTML="";window.scrollTo(0,0)};window.scrollTo(0,0);o.innerHTML="Загружаем…";if(s==="stories"){await storiesAdmin(o);return}if(s==="users"||s==="blocked"){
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
 let r=await db.from("bookings").select("id,status,created_at,episode_id,profiles(pseudonym,telegram_username,telegram_id),stories(title),story_episodes!bookings_episode_id_fkey(episode_number,title),schedule_slots(start_at),story_sessions(id,status,state)").in("status",["pending","confirmed"]).order("created_at",{ascending:false});
 if(r.error){o.textContent=r.error.message;return}
 o.innerHTML=(r.data||[]).map(b=>{
  let tg=b.profiles?.telegram_username?"https://t.me/"+encodeURIComponent(b.profiles.telegram_username):"tg://user?id="+encodeURIComponent(b.profiles?.telegram_id||"");
  const session=Array.isArray(b.story_sessions)?b.story_sessions[0]:b.story_sessions;
  const actions=b.status==="pending"?'<div class="modal-actions"><button class="btn primary" data-yes="'+b.id+'">Подтвердить</button><button class="btn outline" data-no="'+b.id+'">Отклонить</button></div>':(session&&session.status!=="cancelled"?(session.state?.preload_ready?'<p class="muted">'+(session.state?.owner_started?"Чат уже запущен. Повторное открытие не сбросит переписку.":"Чат подготовлен. Можно запускать историю.")+'</p><button class="btn primary" data-owner-open="'+session.id+'" data-story-title="'+esc(b.stories?.title||"История")+'">Открыть чат <span class="btn-arrow">›</span></button>':'<p class="muted">Чат и сценарий подготовятся автоматически за 5 минут до начала.</p>'):'<p class="muted">Игровая сессия ещё создаётся.</p>');
  return '<article class="glass" style="padding:16px;margin:10px 0"><p class="eyebrow">'+(b.status==="pending"?"ЗАЯВКА НА ПРОХОЖДЕНИЕ":"ПОДТВЕРЖДЁННАЯ БРОНЬ")+'</p><b>'+esc(b.stories?.title)+'</b><p>Серия: '+esc(b.story_episodes?.episode_number||"—")+' · '+esc(b.story_episodes?.title||"")+'</p><p>'+esc(b.profiles?.pseudonym)+' · '+(b.schedule_slots?.start_at?new Date(b.schedule_slots.start_at).toLocaleString("ru-RU",{timeZone:S.profile.timezone||zone()}):"")+'</p><a class="btn outline" href="'+tg+'">'+(b.profiles?.telegram_username?"@"+esc(b.profiles.telegram_username):"Telegram")+" · ID: "+esc(b.profiles?.telegram_id||"—")+' ›</a>'+actions+'</article>'
 }).join("")||'<p class="muted">Заявок и подтверждённых броней пока нет.</p>';
 $$("[data-yes]").forEach(b=>b.onclick=()=>decision(b.dataset.yes,"confirmed"));
 $$("[data-no]").forEach(b=>b.onclick=()=>reject(b.dataset.no));
 $$("[data-owner-open]").forEach(b=>b.onclick=()=>openStoryChat(b.dataset.ownerOpen,b.dataset.storyTitle,"owner"));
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
async function decision(id,d){let r=await db.rpc("review_booking_request_with_reason",{p_booking_id:id,p_decision:d,p_reason:null});if(r.error){notify(r.error.message);return}const notice=await db.functions.invoke("booking-notify",{body:{action:"decision",booking_id:id,decision:d}});adminSection("bookings");if(notice.error||notice.data?.error||notice.data?.notified===false)notify("Решение сохранено, но уведомление игроку в Telegram не отправилось.")}
function reject(id){modal('<h2>Причина отклонения</h2><textarea id="reason" class="field" rows="3" placeholder="Напиши причину для игрока"></textarea><div class="modal-actions"><button class="btn outline" id="cancel">Отмена</button><button class="btn primary" id="send">Отклонить</button></div>');$("#cancel").onclick=close;$("#send").onclick=async()=>{let reason=$("#reason").value.trim();let r=await db.rpc("review_booking_request_with_reason",{p_booking_id:id,p_decision:"cancelled",p_reason:reason});if(r.error){notify(r.error.message);return}const notice=await db.functions.invoke("booking-notify",{body:{action:"decision",booking_id:id,decision:"cancelled",reason}});close();adminSection("bookings");if(notice.error||notice.data?.error||notice.data?.notified===false)notify("Заявка отклонена, но уведомление игроку в Telegram не отправилось.")}}
$("#chat-send").onclick=sendStoryChatMessage;$("#chat-input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendStoryChatMessage()}});$$("[data-page]").forEach(b=>b.onclick=()=>show(b.dataset.page));$$(".brand").forEach(b=>b.onclick=()=>show("home"));
boot().catch(e=>{console.error(e);gate("Не удалось войти<br><em>в приложение</em>",e.message)});
})
// Users panel: active and blocked accounts are displayed in separate tabs.
