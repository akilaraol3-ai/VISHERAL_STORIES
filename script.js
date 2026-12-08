document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // 1. SUPABASE
    // =====================================

    const SUPABASE_URL = "https://dmrdicmbqkymxlmyztau.supabase.co";
    const SUPABASE_KEY = "sb_publishable_DYp1cVFq26YDwg0OYJlBZQ_A29DK0mS";

    const supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
    );

    // Автоматический экран профилактики: состояние переключается GitHub Actions.
    const maintenanceOverlay = document.getElementById("maintenance-overlay");
    let maintenanceFirstCheck = true;
    let maintenanceCheckVersion = 0;
    // Основной аккаунт владельца имеет фиксированный профиль; проверяем его ID,
    // даже если роль ещё не успела восстановиться после Telegram-входа.
    const PLATFORM_OWNER_ID = "88c13840-99d6-4f4e-8561-5f12b159cc27";
    function isPlatformOwner() {
        return currentRole === "owner" || currentUser?.id === PLATFORM_OWNER_ID;
    }
    async function refreshMaintenanceMode() {
        if (!maintenanceOverlay) return false;
        const checkVersion = ++maintenanceCheckVersion;
        if (isPlatformOwner()) {
            maintenanceOverlay.hidden = true;
            maintenanceFirstCheck = false;
            return false;
        }
        try {
            const { data, error } = await supabaseClient
                .from("app_runtime_status")
                .select("maintenance_mode")
                .eq("id", 1)
                .maybeSingle();
            if (error) throw error;
            if (checkVersion !== maintenanceCheckVersion) return maintenanceOverlay.hidden === false;
            // Повторно проверяем подтверждённый аккаунт после ответа сервера.
            if (isPlatformOwner()) {
                maintenanceOverlay.hidden = true;
                maintenanceFirstCheck = false;
                return false;
            }
            const active = data?.maintenance_mode === true;
            maintenanceOverlay.hidden = !active;
            maintenanceFirstCheck = false;
            return active;
        } catch (error) {
            if (checkVersion !== maintenanceCheckVersion) return maintenanceOverlay.hidden === false;
            console.warn("Не удалось проверить режим профилактики:", error);
            if (maintenanceFirstCheck) {
                maintenanceOverlay.hidden = true;
                maintenanceFirstCheck = false;
            }
            return false;
        }
    }
    // =====================================
    // 2. СОСТОЯНИЕ ПРИЛОЖЕНИЯ
    // =====================================

    const homePage = document.getElementById("home-page");
    const storyPage = document.getElementById("story-page");
    const profilePage = document.getElementById("profile-page");
    const ownerPanelPage = document.getElementById("owner-panel-page");
    const actorPanelPage = document.getElementById("actor-panel-page");
    const ownerUsersPage = document.getElementById("owner-users-page");
    let ownerUsersCache = [];
    let lastSeenWriteAt = 0;
    const chatsPage = document.getElementById("chats-page");
    const chatRoomsList = document.getElementById("chat-rooms-list");
    const chatListView = document.getElementById("chat-list-view");
    const chatConversationView = document.getElementById("chat-conversation-view");
    const chatMessages = document.getElementById("chat-messages");
    const chatMessageInput = document.getElementById("chat-message-input");
    const authOverlay = document.getElementById("auth-overlay");
    const authForm = document.getElementById("login-form");
    const authMessage = document.getElementById("auth-message");

    let currentStoryId = null;
    let currentStoryRecord = null;
    let currentUser = null;
    let currentProfile = null;
    let currentRole = "user";

    const favoriteStoryIds = new Set((() => {
        try { return JSON.parse(localStorage.getItem("vish_favorite_stories") || "[]"); }
        catch (_) { return []; }
    })());
    function saveFavoriteStories() {
        try { localStorage.setItem("vish_favorite_stories", JSON.stringify([...favoriteStoryIds])); }
        catch (error) { console.warn("Не удалось сохранить избранное на устройстве:", error); }
    }
    function updateFavoriteButton(button, isFavorite) {
        if (!button) return;
        button.classList.toggle("is-favorite", isFavorite);
        button.textContent = isFavorite ? "♥" : "♡";
        button.setAttribute("aria-pressed", isFavorite ? "true" : "false");
        button.setAttribute("aria-label", isFavorite ? "Убрать из избранного" : "Добавить в избранное");
    }
    function formatStoryDuration(minutes) {
        const value = Number(minutes);
        if (!Number.isFinite(value) || value <= 0) return "Уточняется";
        if (value < 60) return "≈ " + value + " мин";
        const hours = value / 60;
        return "≈ " + (Number.isInteger(hours) ? hours : hours.toFixed(1).replace(".", ",")) + " ч";
    }


    let publishedStoriesLoadedAt = 0;
    let publishedStoriesLastStartedAt = 0;
    async function loadPublishedStories(force = false) {
        const list = document.querySelector(".stories-list");
        if (!list) return;
        const now = Date.now();
        if (!force && publishedStoriesLoadedAt && now - publishedStoriesLoadedAt < 60000 && list.children.length) { applyCatalogFilter(); return; }
        if (!force && now - publishedStoriesLastStartedAt < 2500) return;
        publishedStoriesLastStartedAt = now;
        const { data, error } = await supabaseClient.from("stories")
            .select("id,title,description,genre,duration_minutes,cover_url,status,completion_status,sort_order,price_amount,price_currency")
            .eq("status", "published").order("sort_order", { ascending: true });
        if (error) { console.warn("Не удалось загрузить опубликованные истории:", error); return; }
        publishedStoriesLoadedAt = Date.now();
        if (!data?.length) return;
        list.textContent = "";
        data.forEach(story => {
            const card = document.createElement("article");
            card.className = "story-card";
            card.dataset.dbStory = story.id;
            const genres = Array.isArray(story.genre) ? story.genre : [];
            const genreText = genres.join(" ").toLowerCase();
            card.dataset.genre = /хоррор|ужас/.test(genreText) ? "horror" : /детектив/.test(genreText) ? "detective" : /романтик/.test(genreText) ? "romance" : /драм/.test(genreText) ? "drama" : /фэнтези|фентези/.test(genreText) ? "fantasy" : "all";
            if (story.cover_url) {
                const image = document.createElement("img");
                image.src = story.cover_url; image.alt = ""; image.loading = "lazy";
                card.appendChild(image);
            }
            const genre = document.createElement("span");
            genre.className = "story-card-genre";
            genre.textContent = genres.join(" · ") || "ИСТОРИЯ";
            const isCompleted = story.completion_status === "completed";
            const completion = document.createElement("button");
            completion.type = "button";
            completion.className = "story-card-completion" + (isCompleted ? " is-completed" : " is-progress");
            completion.textContent = isCompleted ? "✓ Завершена  ⓘ" : "◷ Не завершена  ⓘ";
            completion.setAttribute("aria-expanded", "false");
            completion.setAttribute("aria-label", isCompleted ? "Статус истории: завершена. Показать пояснение" : "Статус истории: не завершена. Показать пояснение");
            const completionHint = document.createElement("span");
            completionHint.className = "story-card-completion-hint";
            completionHint.hidden = true;
            completionHint.textContent = isCompleted
                ? "Все серии этой истории опубликованы. Приятного прохождения!"
                : "История ещё выходит. Новые серии будут публиковаться по мере готовности.";
            completion.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();
                const willOpen = completionHint.hidden;
                document.querySelectorAll(".story-card-completion-hint").forEach(item => item.hidden = true);
                document.querySelectorAll(".story-card-completion[aria-expanded]").forEach(item => item.setAttribute("aria-expanded", "false"));
                completionHint.hidden = !willOpen;
                completion.setAttribute("aria-expanded", String(willOpen));
            });
            const title = document.createElement("h3");
            title.textContent = story.title;
            const favorite = document.createElement("button");
            favorite.type = "button";
            favorite.className = "story-card-favorite";
            updateFavoriteButton(favorite, favoriteStoryIds.has(story.id));
            favorite.addEventListener("click", event => {
                event.stopPropagation();
                if (favoriteStoryIds.has(story.id)) favoriteStoryIds.delete(story.id);
                else favoriteStoryIds.add(story.id);
                saveFavoriteStories();
                updateFavoriteButton(favorite, favoriteStoryIds.has(story.id));
                if (currentStoryId === story.id) updateFavoriteButton(document.getElementById("detail-favorite-toggle"), favoriteStoryIds.has(story.id));
                applyCatalogFilter();
            });
            card.append(genre, completion, title, favorite, completionHint);
            card.setAttribute("role", "button");
            card.setAttribute("tabindex", "0");
            card.setAttribute("aria-label", "Открыть историю: " + story.title);
            card.addEventListener("keydown", event => {
                if (event.target === card && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); card.click(); }
            });
            card.addEventListener("click", () => {
                currentStoryId = story.id;
                currentStoryRecord = story;
                document.getElementById("detail-title").textContent = story.title;
                document.getElementById("detail-genre").textContent = genres.join(" · ") || "ИСТОРИЯ";
                document.getElementById("detail-description").textContent = story.description || "Описание пока не добавлено.";
                document.getElementById("detail-duration").textContent = formatStoryDuration(story.duration_minutes);
                const completed = story.completion_status === "completed";
                const detailCompletion = document.getElementById("detail-completion");
                detailCompletion.textContent = completed ? "Завершена" : "Не завершена";
                detailCompletion.classList.toggle("is-completed", completed);
                detailCompletion.classList.toggle("is-progress", !completed);
                const completionInfoButton = detailCompletion.closest(".detail-info-chip");
                if (completionInfoButton) {
                    completionInfoButton.classList.toggle("is-completed", completed);
                    completionInfoButton.classList.toggle("is-progress", !completed);
                }
                document.getElementById("detail-completion-tooltip").textContent = completed
                    ? "Все серии этой истории опубликованы. Приятного прохождения!"
                    : "История ещё выходит. Новые серии будут публиковаться по мере готовности.";
                const detailPrice = document.getElementById("detail-price");
                if (detailPrice) detailPrice.textContent = Number(story.price_amount || 0) === 0
                    ? "Бесплатно"
                    : new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(Number(story.price_amount)) + (story.price_currency ? " " + story.price_currency : "");
                const hero = document.getElementById("detail-hero");
                if (hero) hero.style.backgroundImage = story.cover_url
                    ? "linear-gradient(180deg,rgba(10,9,14,.08) 28%,rgba(16,14,22,.38) 60%,#100e12 100%),url('" + story.cover_url.replace(/'/g, "%27") + "')"
                    : "linear-gradient(145deg,#29242e,#100e12)";
                updateFavoriteButton(document.getElementById("detail-favorite-toggle"), favoriteStoryIds.has(story.id));
                document.querySelectorAll(".detail-tooltip").forEach(item => item.hidden = true);
                document.getElementById("story-episodes-list").hidden = false;
                document.getElementById("episode-reader").hidden = true;
                loadStoryEpisodes(story.id);
                showPage(storyPage);
            });
            list.appendChild(card);
        });
        applyCatalogFilter();
        publishedStoriesLoadedAt = Date.now();
    }

        function getWeekBoundsForTimeZone(timeZone) {
        const now = new Date();
        const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
        const part = type => Number(parts.find(item => item.type === type)?.value);
        const localDate = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
        localDate.setUTCDate(localDate.getUTCDate() - ((localDate.getUTCDay() + 6) % 7));
        const toUtc = date => {
            const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
            let guess = target;
            for (let i = 0; i < 4; i++) {
                const p = new Intl.DateTimeFormat("en-CA", { timeZone, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" }).formatToParts(new Date(guess));
                const value = type => Number(p.find(item => item.type === type)?.value);
                const represented = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
                guess += target - represented;
            }
            return new Date(guess);
        };
        const nextMonday = new Date(localDate);
        nextMonday.setUTCDate(nextMonday.getUTCDate() + 7);
        return { start: toUtc(localDate), end: toUtc(nextMonday), localMonday: localDate };
    }

    function getUserTimeZone() {
        return currentProfile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
    }

    function formatAppDateTime(value, options = {}) {
        return new Date(value).toLocaleString("ru-RU", { timeZone: getUserTimeZone(), ...options });
    }

    function zonedDateTimeInputToUtc(value, timeZone) {
        const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
        if (!match) return new Date(NaN);
        const [, y, m, d, h, min] = match.map((item, index) => index ? Number(item) : item);
        const target = Date.UTC(y, m - 1, d, h, min);
        let guess = target;
        for (let i = 0; i < 4; i++) {
            const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" }).formatToParts(new Date(guess));
            const part = type => Number(parts.find(item => item.type === type)?.value);
            const represented = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
            guess += target - represented;
        }
        return new Date(guess);
    }

    let scheduleSlotsLoadedAt = 0;
    let scheduleSlotsLastStartedAt = 0;
    async function loadScheduleSlots(force = false) {
        const list = document.querySelector(".schedule-list");
        if (!list) return;
        const now = Date.now();
        if (!force && scheduleSlotsLoadedAt && now - scheduleSlotsLoadedAt < 20000 && list.children.length) return;
        if (!force && now - scheduleSlotsLastStartedAt < 2500) return;
        scheduleSlotsLastStartedAt = now;
        try {
            const { start: weekStart, end: weekEnd, localMonday } = getWeekBoundsForTimeZone(getUserTimeZone());
            const { data, error } = await supabaseClient.from("schedule_slots")
                .select("id,start_at,capacity,status").gte("start_at", weekStart.toISOString())
                .lt("start_at", weekEnd.toISOString()).eq("status", "open").order("start_at", { ascending: true }).limit(100);
            if (error) throw error;
            const slots = data || [];
            window.vishScheduleSlotsCache = slots;
            const ids = slots.map(x => x.id);
            let bookingRows = [];
            if (ids.length) {
                const result = await supabaseClient.from("bookings").select("slot_id,status").in("slot_id", ids).eq("status", "confirmed");
                if (result.error) console.warn("Не удалось получить количество занятых мест:", result.error);
                else bookingRows = result.data || [];
            }
            const counts = {};
            bookingRows.forEach(x => counts[x.slot_id] = (counts[x.slot_id] || 0) + 1);
            list.textContent = "";
            for (let i = 0; i < 7; i++) {
                const day = new Date(localMonday);
                day.setUTCDate(day.getUTCDate() + i);
                const key = day.toISOString().slice(0, 10);
                const row = document.createElement("div");
                row.className = "schedule-day-row";
                const label = document.createElement("div");
                label.className = "schedule-day-label";
                const weekday = document.createElement("strong");
                weekday.textContent = day.toLocaleDateString("ru-RU", { weekday: "short", timeZone: "UTC" });
                const date = document.createElement("span");
                date.textContent = day.toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
                label.append(weekday, date);
                row.appendChild(label);
                const times = document.createElement("div");
                times.className = "schedule-day-times";
                const daySlots = slots.filter(slot => new Date(slot.start_at).toLocaleDateString("en-CA", { timeZone: getUserTimeZone() }) === key);
                if (!daySlots.length) {
                    const empty = document.createElement("span");
                    empty.className = "schedule-no-times";
                    empty.textContent = "Нет сеансов";
                    times.appendChild(empty);
                }
                daySlots.forEach(slot => {
                    const booked = counts[slot.id] || 0;
                    const free = Math.max(0, slot.capacity - booked);
                    const button = document.createElement("button");
                    button.type = "button";
                    button.className = "schedule-slot-pill " + (free > 0 ? "is-free" : "is-busy");
                    button.dataset.slotId = slot.id;
                    const time = document.createElement("strong");
                    time.textContent = formatAppDateTime(slot.start_at, { hour: "2-digit", minute: "2-digit" });
                    const places = document.createElement("small");
                    places.textContent = free > 0 ? free + " мест свободно" : "Занято";
                    button.append(time, places);
                    button.disabled = free <= 0;
                    times.appendChild(button);
                });
                row.appendChild(times);
                list.appendChild(row);
            }
            scheduleSlotsLoadedAt = Date.now();
        } catch (error) {
            console.error("Не удалось загрузить расписание:", error);
            list.textContent = "";
            const message = document.createElement("p");
            message.className = "schedule-load-error";
            message.textContent = "Не удалось загрузить расписание.";
            const retry = document.createElement("button");
            retry.type = "button";
            retry.className = "secondary-button schedule-retry-button";
            retry.textContent = "Повторить загрузку";
            retry.addEventListener("click", () => loadScheduleSlots(true));
            list.append(message, retry);
        }
    }

    let selectedBookingSlotId = null;

    async function requestBookingForSlot(slotId) {
        if (!currentUser) { showAuth("Сначала войди в игровой аккаунт, чтобы записаться."); return; }
        if (!currentStoryId || !currentStoryRecord) {
            showCatalog();
            alert("Сначала открой историю, а затем нажми «Записаться на историю».");
            return;
        }
        const slot = (window.vishScheduleSlotsCache || []).find(item => item.id === slotId);
        if (!slot) { alert("Это время уже недоступно. Обнови расписание."); await loadScheduleSlots(); return; }
        selectedBookingSlotId = slotId;
        const details = document.getElementById("booking-confirm-details");
        const overlay = document.getElementById("booking-confirm-overlay");
        if (!details || !overlay) return;
        details.textContent = "";
        const rows = [
            ["История", currentStoryRecord.title || "История"],
            ["Дата", formatAppDateTime(slot.start_at,{weekday:"long",day:"numeric",month:"long",year:"numeric"})],
            ["Время", formatAppDateTime(slot.start_at,{hour:"2-digit",minute:"2-digit"})],
            ["Стоимость", Number(currentStoryRecord.price_amount||0)===0?"Бесплатно":new Intl.NumberFormat("ru-RU",{maximumFractionDigits:2}).format(Number(currentStoryRecord.price_amount))+(currentStoryRecord.price_currency?" "+currentStoryRecord.price_currency:"")],
            ["Никнейм", currentProfile?.username || currentProfile?.pseudonym || "Игрок"]
        ];
        rows.forEach(([label,value]) => {
            const row=document.createElement("div");
            const name=document.createElement("span");name.textContent=label;
            const content=document.createElement("strong");content.textContent=value;
            row.append(name,content);details.appendChild(row);
        });
        overlay.hidden = false;
    }

    async function submitBookingRequest() {
        if (!selectedBookingSlotId || !currentStoryId || !currentUser) return;
        const button=document.getElementById("booking-confirm-submit");
        if(button){button.disabled=true;button.textContent="Отправляем…";}
        try {
            const { data, error } = await supabaseClient.rpc("request_booking", {p_story_id:currentStoryId,p_slot_id:selectedBookingSlotId});
            if (error) throw error;
            document.getElementById("booking-confirm-overlay").hidden=true;
            selectedBookingSlotId=null;
            const notify=await supabaseClient.functions.invoke("booking-notify",{body:{action:"request",booking_id:data}});
            if(notify.error) console.warn("Заявка сохранена, но уведомление не отправлено:",notify.error);
            await Promise.all([loadScheduleSlots(),loadMyBookings(),loadPlayerHomeBookingCard()]);
        } catch(error) {
            alert(error.message || "Не удалось отправить заявку. Обнови расписание и попробуй снова.");
            await loadScheduleSlots();
        } finally {
            if(button){button.disabled=false;button.textContent="Отправить заявку";}
        }
    }

    const bookingConfirmCancel=document.getElementById("booking-confirm-cancel");
    if(bookingConfirmCancel) bookingConfirmCancel.addEventListener("click",()=>{document.getElementById("booking-confirm-overlay").hidden=true;selectedBookingSlotId=null;});
    const bookingConfirmOverlay=document.getElementById("booking-confirm-overlay");
    if(bookingConfirmOverlay) bookingConfirmOverlay.addEventListener("click",event=>{if(event.target===bookingConfirmOverlay){bookingConfirmOverlay.hidden=true;selectedBookingSlotId=null;}});
    const bookingConfirmSubmit=document.getElementById("booking-confirm-submit");
    if(bookingConfirmSubmit) bookingConfirmSubmit.addEventListener("click",submitBookingRequest);

    // =====================================
    // ИНФОРМАЦИОННЫЕ РАЗДЕЛЫ ГЛАВНОЙ
    // =====================================
    let infoPagesCache = [];
    let infoPagesLoadedAt = 0;
    let infoPagesLastStartedAt = 0;
    async function loadInfoPages(force = false) {
        const grid = document.getElementById("home-info-grid");
        if (!grid) return;
        const now = Date.now();
        if (!force && infoPagesLoadedAt && now - infoPagesLoadedAt < 60000 && grid.children.length) return;
        if (!force && now - infoPagesLastStartedAt < 2500) return;
        infoPagesLastStartedAt = now;
        try {
            const { data, error } = await supabaseClient.from("info_pages")
                .select("id,slug,title,summary,body,link_url,sort_order,is_published")
                .eq("is_published", true).order("sort_order", { ascending: true });
            if (error) throw error;
            infoPagesCache = data || [];
            grid.textContent = "";
            if (!infoPagesCache.length) {
                grid.textContent = "Информационные разделы скоро появятся.";
                infoPagesLoadedAt = Date.now();
                return;
            }
            const shortTitles = {
                about: "О нас",
                booking: "Как записаться",
                staff: "Стать сотрудником",
                rules: "Правила",
                faq: "Вопросы и ответы",
                contacts: "Связь и контакты"
            };
            infoPagesCache.forEach(page => {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "home-info-tile";
                const title = document.createElement("strong");
                if (page.slug === "staff") {
                    button.classList.add("home-info-tile-staff");
                    title.append("Стать", document.createElement("br"), "сотрудником");
                } else {
                    title.textContent = shortTitles[page.slug] || page.title;
                }
                button.title = page.title;
                button.setAttribute("aria-label", page.title);
                const summary = document.createElement("span");
                summary.textContent = page.summary || "Подробнее";
                button.append(title, summary);
                button.addEventListener("click", () => openInfoPage(page));
                grid.appendChild(button);
            });
            infoPagesLoadedAt = Date.now();
        } catch (error) {
            console.error("Не удалось загрузить информационные разделы:", error);
            grid.textContent = "";
            const message = document.createElement("p");
            message.className = "home-info-loading";
            message.textContent = "Не удалось загрузить разделы.";
            const retry = document.createElement("button");
            retry.type = "button";
            retry.className = "secondary-button";
            retry.textContent = "Повторить загрузку";
            retry.addEventListener("click", () => loadInfoPages(true));
            grid.append(message, retry);
        }
    }

    function openInfoPage(page) {
        const overlay = document.getElementById("info-page-overlay");
        if (!overlay || !page) return;
        document.getElementById("info-page-title").textContent = page.title || "Информация";
        document.getElementById("info-page-summary").textContent = page.summary || "";
        document.getElementById("info-page-body").textContent = page.body || "Информация скоро появится.";
        const link = document.getElementById("info-page-link");
        if (link) {
            const rawUrl = String(page.link_url || "").trim();
            const safeUrl = rawUrl.startsWith("https://") || rawUrl.startsWith("http://") ? rawUrl : "";
            link.href = safeUrl || "#";
            link.hidden = !safeUrl;
        }
        overlay.style.display = "flex";
    }

    function closeInfoPage() {
        const overlay = document.getElementById("info-page-overlay");
        if (overlay) overlay.style.display = "none";
    }

    async function loadOwnerInfoEditor() {
        if (currentRole !== "owner" || !currentUser) return;
        const editor = document.getElementById("owner-info-editor");
        const select = document.getElementById("info-editor-page");
        if (!editor || !select) return;
        editor.style.display = "none";
        const { data, error } = await supabaseClient.from("info_pages")
            .select("id,slug,title,summary,body,link_url,is_published,sort_order")
            .order("sort_order", { ascending: true });
        if (error) {
            document.getElementById("info-editor-status").textContent = "Не удалось загрузить разделы.";
            console.error("Ошибка загрузки информационных страниц:", error);
            return;
        }
        infoPagesCache = data || [];
        select.textContent = "";
        infoPagesCache.forEach(page => {
            const option = document.createElement("option");
            option.value = page.id;
            option.textContent = page.title;
            select.appendChild(option);
        });
        fillInfoEditor();
    }

    function fillInfoEditor() {
        const select = document.getElementById("info-editor-page");
        const page = infoPagesCache.find(item => item.id === select?.value);
        if (!page) return;
        document.getElementById("info-editor-title").value = page.title || "";
        document.getElementById("info-editor-summary").value = page.summary || "";
        document.getElementById("info-editor-body").value = page.body || "";
        document.getElementById("info-editor-link").value = page.link_url || "";
        document.getElementById("info-editor-published").checked = page.is_published === true;
        const status = document.getElementById("info-editor-status");
        if (status) status.textContent = "";
    }

    const infoEditorSelect = document.getElementById("info-editor-page");
    if (infoEditorSelect) infoEditorSelect.addEventListener("change", fillInfoEditor);
    const infoEditorSave = document.getElementById("info-editor-save");
    if (infoEditorSave) infoEditorSave.addEventListener("click", async function () {
        if (currentRole !== "owner" || !currentUser) return;
        const id = document.getElementById("info-editor-page")?.value;
        const title = document.getElementById("info-editor-title")?.value.trim();
        const summary = document.getElementById("info-editor-summary")?.value.trim() || "";
        const body = document.getElementById("info-editor-body")?.value || "";
        const rawLink = document.getElementById("info-editor-link")?.value.trim() || "";
        const link_url = rawLink.startsWith("https://") || rawLink.startsWith("http://") ? rawLink : null;
        const is_published = document.getElementById("info-editor-published")?.checked === true;
        const status = document.getElementById("info-editor-status");
        if (!id || !title) { if (status) status.textContent = "Укажи название раздела."; return; }
        infoEditorSave.disabled = true;
        if (status) status.textContent = "Сохраняем…";
        const { data, error } = await supabaseClient.from("info_pages")
            .update({ title, summary, body, link_url, is_published, updated_at: new Date().toISOString(), updated_by: currentUser.id })
            .eq("id", id).select("id").maybeSingle();
        infoEditorSave.disabled = false;
        if (error || !data) {
            console.error("Не удалось сохранить информационный раздел:", error);
            if (status) status.textContent = error?.message || "Не удалось сохранить изменения.";
            return;
        }
        if (status) status.textContent = "Сохранено.";
        await loadInfoPages();
        await loadOwnerInfoEditor();
        if (status) status.textContent = "Сохранено.";
    });

    const infoPageClose = document.getElementById("info-page-close");
    if (infoPageClose) infoPageClose.addEventListener("click", closeInfoPage);
    const infoPageOverlay = document.getElementById("info-page-overlay");
    if (infoPageOverlay) infoPageOverlay.addEventListener("click", event => {
        if (event.target === infoPageOverlay) closeInfoPage();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeInfoPage();
    });


    // Запускаем проверку после инициализации состояния, но до Telegram-входа.
    refreshMaintenanceMode();
    setInterval(refreshMaintenanceMode, 7000);
    let pendingProfileOpen = false;
    let earlyPseudonymPromptPromise = null;
    let resolveEarlyPseudonymUser = null;
    let telegramAuthInProgress = false;
    let currentChatRoomId = null;
    const storyPlaybackInFlight = new Set();
    let currentChatRoomType = null;
    let currentChatRoom = null;
    let chatRealtimeChannel = null;
    let pendingChatReply = null;
    let chatMessageLoadVersion = 0;
    let isSendingChatMessage = false;
    let messageActionMenu = null;
    let messageLongPressTimer = null;
    let pendingGroupChanges = { title: null, avatarFile: null, wallpaperFile: null, removeAvatar: false, removeWallpaper: false };
    let currentChatMember = null;
    let currentChatPermissions = {
        send_text: true, media_photo_video: true, media_voice: true,
        media_video_note: true, media_music: true, media_files: true,
        pin_messages: true, reactions_enabled: true,
        allowed_reactions: ["❤️", "😂", "😡", "😢", "👍", "🔥"]
    };
    let staffMembersCache = [];
    let adminEditorUserId = null;
    let accountAccessChannel = null;
    let blockedSignOutInProgress = false;

    // Ранний резервный обработчик навигации.
    // Он устанавливается до остальной инициализации и не зависит от нижних обработчиков.
    document.addEventListener("click", function (event) {
        const profileButton = event.target.closest(".profile-button");
        const profileLink = event.target.closest('.bottom-nav a[href="#profile"]');
        const chatsLink = event.target.closest("#chats-nav-button");
        const catalogLink = event.target.closest('.bottom-nav a[href="#catalog"]');
        const homeLink = event.target.closest('.bottom-nav a[href="#"]');

        // Главная обрабатывается на capture-фазе, чтобы другие обработчики
        // и inline-навигация не могли перехватить нажатие.
        if (homeLink) {
            event.preventDefault();
            event.stopImmediatePropagation();
            showHome();
            return;
        }

        if (catalogLink) {
            event.preventDefault();
            event.stopImmediatePropagation();
            showCatalog();
            return;
        }

        if (profileButton || profileLink) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (currentUser) {
                showProfile();
            } else {
                pendingProfileOpen = true;
                showAuth("Подключаем игровой аккаунт…");
                console.warn("Переход в профиль поставлен в очередь до завершения авторизации.");
            }
            return;
        }

        if (chatsLink) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (currentUser && (isPlatformOwner() || ["owner", "admin", "actor"].includes(currentRole))) {
                showChats();
            } else if (!currentUser) {
                showAuth("Не удалось восстановить игровой аккаунт. Обнови приложение через Telegram.");
            } else {
                updateChatNavVisibility();
            }
        }
    }, true);

    // =====================================
    // 3. ИСТОРИИ
    // =====================================

    const stories = {
        christmas: {
            title: "Последнее Рождество",
            genre: "ХОРРОР",
            description: "Праздник, который должен был стать самым счастливым, превращается в кошмар. Друзья собираются вместе, чтобы встретить Рождество, но постепенно начинают происходить необъяснимые события. Кажется, кто-то знает о них гораздо больше, чем должен.",
            duration: "Уточняется",
            rating: "Пока нет оценок"
        },

        mystery: {
            title: "Тайна без ответа",
            genre: "ДЕТЕКТИВ",
            description: "Каждая улика приближает тебя к правде. Но можно ли ей доверять? Расследование постепенно открывает секреты, которые кто-то очень хочет сохранить.",
            duration: "Уточняется",
            rating: "Пока нет оценок"
        },

        between: {
            title: "Между нами",
            genre: "РОМАНТИКА",
            description: "Одна встреча может изменить всё. Новые знакомства, неожиданные чувства и решения, которые определят развитие отношений.",
            duration: "Уточняется",
            rating: "Пока нет оценок"
        },

        secrets: {
            title: "Чужие секреты",
            genre: "ДРАМА",
            description: "У каждого есть прошлое. Но не каждый готов рассказать правду. За обычными разговорами скрываются истории, способные изменить отношения между людьми.",
            duration: "Уточняется",
            rating: "Пока нет оценок"
        },

        worlds: {
            title: "За гранью миров",
            genre: "ФЭНТЕЗИ",
            description: "Необычное путешествие начинается с одного загадочного выбора. Тебя ждёт мир, в котором привычные правила больше не работают.",
            duration: "Уточняется",
            rating: "Пока нет оценок"
        }
    };

    // =====================================
    // 4. СТРАНИЦЫ
    // =====================================

    function setChatTopbarHidden(hidden) {
        const topbar = document.getElementById("app-topbar");
        if (topbar) {
            if (hidden) topbar.style.setProperty("display", "none", "important");
            else topbar.style.removeProperty("display");
        }
    }

    function showPage(page) {
        if (!page) return;

        if (page !== chatsPage) {
            stopChatRealtime();
            document.body.classList.remove("chat-conversation-active");
            setChatTopbarHidden(false);
        }

        [homePage, storyPage, profilePage, ownerPanelPage, actorPanelPage, ownerUsersPage, chatsPage].forEach(function (item) {
            if (item) item.style.display = "none";
        });

        const mainContainer = document.querySelector("main");
        const pageIsInsideMain = page === homePage || page === storyPage;
        const infoNav = document.getElementById("home-info-nav");
        if (infoNav) infoNav.style.display = page === homePage && !homePage.classList.contains("catalog-only") ? "" : "none";
        if (mainContainer) {
            mainContainer.style.display = pageIsInsideMain ? "block" : "none";
        }

        page.style.display = "block";
        document.body.classList.toggle("profile-view", page === profilePage);
        document.body.classList.toggle("story-detail-view", page === storyPage);
        if (typeof updateFloatingBackButton === "function") {
            updateFloatingBackButton(page === storyPage);
        }
        window.scrollTo(0, 0);
    }

    function setBottomNavActive(section) {
        document.querySelectorAll(".bottom-nav a").forEach(function (link) {
            const active = section === "chats"
                ? link.id === "chats-nav-button"
                : section === "profile"
                    ? link.getAttribute("href") === "#profile"
                    : section === "games"
                        ? link.getAttribute("href") === "#games"
                        : section === "home"
                            ? link.getAttribute("href") === "#"
                            : section === "catalog"
                                ? link.getAttribute("href") === "#catalog"
                                : false;
            link.classList.toggle("active", active);
            if (active) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        });
    }

    let playerHomeBookingLoadedAt = 0;
    let playerHomeBookingLastStartedAt = 0;
    async function loadPlayerHomeBookingCard(force = false) {
        const content=document.querySelector(".featured-content");
        if(!content) return;
        const now = Date.now();
        if (!force && playerHomeBookingLoadedAt && now - playerHomeBookingLoadedAt < 20000) return;
        if (!force && now - playerHomeBookingLastStartedAt < 2500) return;
        playerHomeBookingLastStartedAt = now;
        const chooseButton=content.querySelector(".main-button");
        if(!currentUser || currentRole!=="user") {
            content.querySelector(".tag")?.remove();
            content.querySelector("h2") && (content.querySelector("h2").textContent="Твоя история скоро начнётся");
            content.querySelector("p") && (content.querySelector("p").textContent="Выбери историю, чтобы найти своё приключение.");
            if(chooseButton) chooseButton.textContent="Выбрать историю";
            return;
        }
        const {data,error}=await supabaseClient.from("bookings")
            .select("id,status,stories(title,cover_url),schedule_slots(start_at,end_at)")
            .eq("user_id",currentUser.id)
            .in("status",["pending","confirmed"])
            .order("created_at",{ascending:false})
            .limit(1)
            .maybeSingle();
        if(error) { console.warn("Не удалось загрузить карточку записи:",error); return; }
        playerHomeBookingLoadedAt = Date.now();
        content.textContent="";
        const tag=document.createElement("span");
        tag.className="tag";
        const title=document.createElement("h2");
        const description=document.createElement("p");
        if(!data) {
            tag.textContent="СКОРО";
            title.textContent="Твоя история скоро начнётся";
            description.textContent="Выбери историю, чтобы найти своё приключение.";
            content.append(tag,title,description);
            if(chooseButton) { chooseButton.textContent="Выбрать историю"; content.appendChild(chooseButton); }
            return;
        }
        playerHomeBookingLoadedAt = Date.now();
        const storyTitle=data.stories?.title || "Твоя история";
        const start=data.schedule_slots?.start_at;
        const coverUrl=data.stories?.cover_url;
        if(coverUrl) {
            const cover=document.createElement("img");
            cover.className="home-booking-cover";
            cover.src=coverUrl;
            cover.alt="";
            cover.loading="lazy";
            content.appendChild(cover);
        } else {
            const storyMark=document.createElement("span");
            storyMark.className="home-booking-mark";
            storyMark.textContent="✦";
            storyMark.setAttribute("aria-hidden","true");
            content.appendChild(storyMark);
        }
        if(data.status==="pending") {
            tag.textContent="ЗАЯВКА ОТПРАВЛЕНА";
            title.textContent=storyTitle;
            description.textContent="Твоя заявка отправлена. Ожидай подтверждения записи.";
            if(start) {
                const when=document.createElement("small");
                when.className="home-booking-details";
                when.textContent=formatAppDateTime(start,{weekday:"long",day:"numeric",month:"long"})+" · "+formatAppDateTime(start,{hour:"2-digit",minute:"2-digit"});
                content.append(tag,title,description,when);
            } else content.append(tag,title,description);
            return;
        }
        tag.textContent="ЗАПИСЬ ПОДТВЕРЖДЕНА";
        title.textContent=storyTitle;
        description.textContent="Твоя история скоро начнётся";
        const details=document.createElement("div");
        details.className="home-booking-details";
        if(start) {
            const date=document.createElement("span");
            date.textContent=formatAppDateTime(start,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
            const time=document.createElement("strong");
            time.textContent=formatAppDateTime(start,{hour:"2-digit",minute:"2-digit"});
            details.append(date,time);
        } else details.textContent="Дата и время уточняются";
        content.append(tag,title,description,details);
    }

    function showHome() {
        setBottomNavActive("home");
        homePage?.classList.remove("catalog-only");
        showPage(homePage);
        loadInfoPages();
        loadPublishedStories();
        loadScheduleSlots();
        loadPlayerHomeBookingCard();
    }

    function showCatalog() {
        if (!homePage) return;
        homePage.classList.add("catalog-only");
        setBottomNavActive("catalog");
        showPage(homePage);
        loadPublishedStories();
        window.scrollTo({top:0,behavior:"smooth"});
    }

    function showProfile() {
        setBottomNavActive("profile");
        if (!currentUser) {
            // Запоминаем нажатие, если авторизация ещё завершается.
            // После получения профиля сразу откроем заполненную страницу.
            pendingProfileOpen = true;
            return;
        }
        if (!profilePage) return;
        if (currentProfile) updateProfileDisplay(currentProfile);
        pendingProfileOpen = false;
        showPage(profilePage);
        profilePage.style.display = "block";
    }

    function showOwnerSectionsHome() {
        const panel = document.getElementById("owner-panel-page");
        const menu = document.getElementById("owner-section-menu");
        if (!panel) return;
        panel.classList.remove("owner-section-open");
        ["owner-stats-card", "owner-stories-manager", "owner-schedule-manager", "owner-info-editor"].forEach(id => {
            const section = document.getElementById(id);
            if (section) section.style.display = "none";
        });
        if (menu) menu.style.display = "";
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function openOwnerSection(sectionId) {
        if (!currentUser || !["owner", "admin", "author"].includes(currentRole)) return;
        const panel = document.getElementById("owner-panel-page");
        const menu = document.getElementById("owner-section-menu");
        const section = document.getElementById(sectionId);
        if (!panel || !section) return;
        if (sectionId === "owner-stats-card" && currentRole !== "owner") return;
        if (sectionId === "owner-info-editor" && currentRole !== "owner") return;
        showOwnerSectionsHome();
        panel.classList.add("owner-section-open");
        if (menu) menu.style.display = "none";
        section.style.display = "";
        if (!section.querySelector(".owner-section-back")) {
            const back = document.createElement("button");
            back.type = "button";
            back.className = "owner-section-back";
            back.textContent = "← Ко всем разделам";
            back.addEventListener("click", showOwnerSectionsHome);
            section.insertBefore(back, section.firstChild);
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    const ownerSectionMenu = document.getElementById("owner-section-menu");
    if (ownerSectionMenu) ownerSectionMenu.addEventListener("click", event => {
        const button = event.target.closest("[data-owner-section]");
        if (!button) return;
        openOwnerSection(button.dataset.ownerSection);
    });

    async function showOwnerPanel() {
        if (!currentUser || !["owner", "admin", "author"].includes(currentRole)) return;
        showPage(ownerPanelPage);
        showOwnerSectionsHome();
        const title = document.getElementById("owner-panel-title");
        const description = document.getElementById("owner-panel-description");
        const note = document.getElementById("owner-panel-note");
        const settingsCard = document.getElementById("owner-settings-card");
        const statsCard = document.getElementById("owner-stats-card");
        const isOwner = currentRole === "owner";
        const isAuthor = currentRole === "author";
        if (statsCard) statsCard.style.display = "none";
        if (title) title.textContent = isAuthor ? "Авторская студия" : isOwner ? "Панель владельца" : "Панель администратора";
        if (description) description.textContent = isAuthor ? "Создавай персонажей, сцены и публикуй собственные истории" : isOwner
            ? "Управление платформой и её участниками"
            : "Управление VISHERAL STORIES — без доступа к настройкам приложения";
        if (note) note.textContent = isAuthor ? "Доступ только к собственным историям." : isOwner
            ? "Полный доступ владельца платформы."
            : "Панель администратора: доступны все основные разделы, кроме настроек приложения.";
        if (settingsCard) settingsCard.style.display = isOwner ? "" : "none";
        const sectionMenu = document.getElementById("owner-section-menu");
        if (sectionMenu) sectionMenu.querySelectorAll("[data-owner-section]").forEach(button => { button.hidden = isAuthor && button.dataset.ownerSection !== "owner-stories-manager"; });
        if (isAuthor) { if (title) title.textContent = "Авторская студия"; if (description) description.textContent = "Создавай персонажей, сцены и публикуй свои истории"; if (note) note.textContent = "Доступ только к собственным историям."; if (sectionMenu) sectionMenu.style.display = "none"; const manager=document.getElementById("owner-stories-manager"); if(manager) manager.style.display=""; }
        if (isOwner) {
            const maintenanceButton = document.getElementById("owner-maintenance-toggle");
            const maintenanceState = document.getElementById("owner-maintenance-state");
            if (maintenanceButton) {
                maintenanceButton.disabled = true;
                maintenanceButton.textContent = "Проверяем…";
            }
            const { data: maintenanceData, error: maintenanceError } = await supabaseClient
                .from("app_runtime_status")
                .select("maintenance_mode")
                .eq("id", 1)
                .maybeSingle();
            if (maintenanceButton) {
                maintenanceButton.disabled = !!maintenanceError;
                maintenanceButton.dataset.active = maintenanceData?.maintenance_mode === true ? "true" : "false";
                maintenanceButton.textContent = maintenanceData?.maintenance_mode === true
                    ? "Завершить профилактические работы"
                    : "Начать профилактические работы";
            }
            if (maintenanceState) maintenanceState.textContent = maintenanceError
                ? "Не удалось проверить состояние. Попробуй обновить панель."
                : maintenanceData?.maintenance_mode === true
                    ? "Приложение сейчас закрыто на профилактику."
                    : "Приложение доступно пользователям.";
        }
        const { count, error } = await supabaseClient.from("profiles").select("id", { count: "exact", head: true }).eq("is_active", true);
        if (!error) {
            const countElement = document.getElementById("owner-users-count");
            if (countElement) countElement.textContent = "(" + Number(count || 0) + ")";
        }
        if (isOwner) {
            loadOwnerDashboardStats();
            loadOwnerInfoEditor();
        }
        loadOwnerOperations();
    }


    let ownerStoriesCache = [];
    let ownerActorsCache = [];
    async function loadOwnerOperations() {
        if (!currentUser || !["owner","admin","author"].includes(currentRole)) return;
        await loadOwnerStories();
        await loadOwnerEpisodes();
        await loadStoryBuilderData();
        if (currentRole === "author") return;
        if (currentRole === "owner") await loadOwnerActors();
        await Promise.all([loadOwnerSlots(), loadOwnerBookings()]);
    }

    async function loadOwnerStories() {
        const select = document.getElementById("owner-story-select");
        if (!select) return;
        const { data, error } = await supabaseClient.from("stories")
            .select("id,title,description,genre,duration_minutes,cover_url,status,completion_status,sort_order,author_id,director_prompt,ai_mode,price_amount,price_currency")
            .order("sort_order", {ascending:true});
        if (error) {
            console.error("Не удалось загрузить истории для управления:", error);
            document.getElementById("owner-story-status-message").textContent = "Не удалось загрузить истории.";
            return;
        }
        ownerStoriesCache = data || [];
        select.textContent = "";
        const createOption = document.createElement("option");
        createOption.value = ""; createOption.textContent = "＋ Новая история"; select.appendChild(createOption);
        ownerStoriesCache.forEach(story => {
            const option = document.createElement("option");
            const statusLabel = story.status === "published" ? "Опубликована" : story.status === "archived" ? "На паузе" : "Черновик";
            option.value = story.id; option.textContent = story.title + " · " + statusLabel; select.appendChild(option);
        });
        fillOwnerStoryEditor();
    }

    function fillOwnerStoryEditor() {
        const id = document.getElementById("owner-story-select")?.value;
        const story = ownerStoriesCache.find(item => item.id === id);
        document.getElementById("owner-story-title").value = story?.title || "";
        document.getElementById("owner-story-description").value = story?.description || "";
        document.getElementById("owner-story-genre").value = Array.isArray(story?.genre) ? story.genre.join(", ") : "";
        document.getElementById("owner-story-duration").value = story?.duration_minutes || "";
        document.getElementById("owner-story-cover").value = story?.cover_url || "";
        const priceInput=document.getElementById("owner-story-price");if(priceInput)priceInput.value=Number(story?.price_amount||0);
        document.getElementById("owner-story-status").value = story?.status || "draft";
        const completion=document.getElementById("owner-story-completion");if(completion)completion.value=story?.completion_status||"in_progress";
        const dp=document.getElementById("owner-story-director-prompt");if(dp)dp.value=story?.director_prompt||"";
        const am=document.getElementById("owner-story-ai-mode");if(am)am.value=story?.ai_mode||"scripted";
        document.getElementById("owner-story-status-message").textContent = "";
    }

    const ownerStorySelect = document.getElementById("owner-story-select");
    if (ownerStorySelect) ownerStorySelect.addEventListener("change", async function() {
        fillOwnerStoryEditor();
        await loadOwnerEpisodes();
        await loadStoryBuilderData();
    });
    const ownerStorySave = document.getElementById("owner-story-save");
    if (ownerStorySave) ownerStorySave.addEventListener("click", async function() {
        if (!currentUser || !["owner","admin","author"].includes(currentRole)) return;
        const id = ownerStorySelect?.value || null;
        const title = document.getElementById("owner-story-title").value.trim();
        const description = document.getElementById("owner-story-description").value.trim();
        const genre = document.getElementById("owner-story-genre").value.split(",").map(x=>x.trim()).filter(Boolean);
        const duration = Number(document.getElementById("owner-story-duration").value) || null;
        const rawCover = document.getElementById("owner-story-cover").value.trim();
        const cover_url = rawCover.startsWith("https://") || rawCover.startsWith("http://") ? rawCover : null;
        const status = document.getElementById("owner-story-status").value;
        const completion_status = document.getElementById("owner-story-completion")?.value || "in_progress";
        const message = document.getElementById("owner-story-status-message");
        if (!title) { message.textContent = "Укажи название истории."; return; }
        if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 1440)) { message.textContent = "Проверь продолжительность."; return; }
        ownerStorySave.disabled = true; message.textContent = "Сохраняем…";
        const priceAmount=Number(document.getElementById("owner-story-price")?.value||0);
        if(!Number.isFinite(priceAmount)||priceAmount<0||priceAmount>99999999){message.textContent="Укажи корректную стоимость (0 — бесплатно).";return;}
        const payload = {title,description,genre,duration_minutes:duration,cover_url,status,completion_status,price_amount:priceAmount,price_currency:null,updated_at:new Date().toISOString(),director_prompt:document.getElementById("owner-story-director-prompt")?.value.trim()||"",ai_mode:document.getElementById("owner-story-ai-mode")?.value||"scripted"};
        if(!id && currentRole==="author")payload.author_id=currentUser.id;
        const result = id
            ? await supabaseClient.from("stories").update(payload).eq("id",id).select("id").maybeSingle()
            : await supabaseClient.from("stories").insert({...payload,sort_order:ownerStoriesCache.length+1}).select("id").single();
        ownerStorySave.disabled = false;
        if (result.error || !result.data) { console.error("Ошибка сохранения истории:",result.error); message.textContent = result.error?.message || "Не удалось сохранить."; return; }
        message.textContent = status === "published" ? "История сохранена и опубликована в каталоге." : status === "archived" ? "История сохранена и поставлена на паузу. В каталоге её не видно." : "Черновик сохранён. В каталоге его не видно.";
        await loadOwnerStories();
        ownerStorySelect.value = result.data.id;
        fillOwnerStoryEditor();
        await loadOwnerEpisodes();
        await loadStoryBuilderData();
        await loadPublishedStories(true);
    });

    let ownerEpisodesCache = [];
    async function loadOwnerEpisodes() {
        const select = document.getElementById("owner-episode-select");
        const storyId = ownerStorySelect?.value;
        if (!select) return;
        ownerEpisodesCache = [];
        select.textContent = "";
        const createOption = document.createElement("option");
        createOption.value = ""; createOption.textContent = "＋ Новая серия";
        select.appendChild(createOption);
        if (!storyId) {
            ["owner-episode-number","owner-episode-title","owner-episode-summary","owner-episode-content"].forEach(id => {
                const el = document.getElementById(id); if (el) el.value = "";
            });
            document.getElementById("owner-episode-number").value = "1";
            document.getElementById("owner-episode-status-message").textContent = "Сначала сохрани историю.";
            return;
        }
        const {data,error} = await supabaseClient.from("story_episodes")
            .select("id,story_id,episode_number,title,summary,content,status")
            .eq("story_id",storyId).order("episode_number",{ascending:true});
        if (error) {
            document.getElementById("owner-episode-status-message").textContent = "Не удалось загрузить серии: " + error.message;
            return;
        }
        ownerEpisodesCache = data || [];
        ownerEpisodesCache.forEach(episode => {
            const option = document.createElement("option");
            option.value = episode.id;
            option.textContent = "Серия " + episode.episode_number + " — " + episode.title;
            select.appendChild(option);
        });
        fillOwnerEpisodeEditor();
    }

    function fillOwnerEpisodeEditor() {
        const id = document.getElementById("owner-episode-select")?.value;
        const episode = ownerEpisodesCache.find(item => item.id === id);
        document.getElementById("owner-episode-number").value = episode?.episode_number || (ownerEpisodesCache.length + 1);
        document.getElementById("owner-episode-title").value = episode?.title || "";
        document.getElementById("owner-episode-summary").value = episode?.summary || "";
        document.getElementById("owner-episode-content").value = episode?.content || "";
        document.getElementById("owner-episode-status").value = episode?.status || "draft";
        document.getElementById("owner-episode-status-message").textContent = "";
    }

    const ownerEpisodeSelect = document.getElementById("owner-episode-select");
    if (ownerEpisodeSelect) ownerEpisodeSelect.addEventListener("change", fillOwnerEpisodeEditor);
    const ownerEpisodeSave = document.getElementById("owner-episode-save");
    if (ownerEpisodeSave) ownerEpisodeSave.addEventListener("click", async function() {
        if (!currentUser || !["owner","admin","author"].includes(currentRole)) return;
        const storyId = ownerStorySelect?.value;
        const id = ownerEpisodeSelect?.value || null;
        const number = Number(document.getElementById("owner-episode-number").value);
        const title = document.getElementById("owner-episode-title").value.trim();
        const summary = document.getElementById("owner-episode-summary").value.trim();
        const content = document.getElementById("owner-episode-content").value.trim();
        const status = document.getElementById("owner-episode-status").value;
        const message = document.getElementById("owner-episode-status-message");
        if (!storyId) { message.textContent = "Сначала сохрани историю."; return; }
        if (!Number.isInteger(number) || number < 1 || !title) { message.textContent = "Укажи корректный номер и название серии."; return; }
        if (status === "published" && !content) { message.textContent = "Добавь текст серии перед публикацией."; return; }
        ownerEpisodeSave.disabled = true; message.textContent = "Сохраняем серию…";
        const payload = {story_id:storyId,episode_number:number,title,summary,content,status,updated_at:new Date().toISOString()};
        const result = id
            ? await supabaseClient.from("story_episodes").update(payload).eq("id",id).select("id").maybeSingle()
            : await supabaseClient.from("story_episodes").insert(payload).select("id").single();
        ownerEpisodeSave.disabled = false;
        if (result.error || !result.data) {
            console.error("Ошибка сохранения серии:",result.error);
            message.textContent = result.error?.message || "Не удалось сохранить серию.";
            return;
        }
        message.textContent = status === "published" ? "Серия сохранена и опубликована." : "Черновик серии сохранён.";
        await loadOwnerEpisodes();
        ownerEpisodeSelect.value = result.data.id;
        fillOwnerEpisodeEditor();
        message.textContent = status === "published" ? "Серия сохранена и опубликована." : "Черновик серии сохранён.";
    });

    let ownerCharactersCache=[], ownerScenesCache=[];
    async function loadStoryBuilderData(){
      const storyId=ownerStorySelect?.value, cs=document.getElementById("owner-character-select"), ss=document.getElementById("owner-scene-select"), es=document.getElementById("owner-scene-episode"), ns=document.getElementById("owner-scene-next");
      if(!storyId){ownerCharactersCache=[];ownerScenesCache=[];fillOwnerCharacterEditor();fillOwnerSceneEditor();return;}
      const [cr,sr,er,qr]=await Promise.all([supabaseClient.from("story_characters").select("*").eq("story_id",storyId).order("sort_order"),supabaseClient.from("story_scenes").select("*").eq("story_id",storyId).order("scene_order"),supabaseClient.from("story_episodes").select("id,episode_number,title").eq("story_id",storyId).order("episode_number"),supabaseClient.from("story_scene_choices").select("*").order("choice_order")]);
      if(cr.error||sr.error||er.error){console.error(cr.error||sr.error||er.error);return;}
      ownerCharactersCache=cr.data||[];ownerScenesCache=sr.data||[];window.ownerSceneChoicesCache=qr.data||[];
      if(ownerCharactersCache.length){
        const privateResult=await supabaseClient.from("story_character_private").select("character_id,secrets,boundaries,behavior_rules").in("character_id",ownerCharactersCache.map(x=>x.id));
        if(privateResult.error){console.warn("Private character notes unavailable:",privateResult.error);}
        const privateMap=new Map((privateResult.data||[]).map(x=>[x.character_id,x]));
        ownerCharactersCache=ownerCharactersCache.map(x=>({...x,...(privateMap.get(x.id)||{})}));
      }
      if(cs){cs.innerHTML='<option value="">＋ Новый персонаж</option>';ownerCharactersCache.forEach(x=>{let o=document.createElement("option");o.value=x.id;o.textContent=x.name;cs.appendChild(o);});}
      if(ss){ss.innerHTML='<option value="">＋ Новая сцена</option>';ownerScenesCache.forEach(x=>{let o=document.createElement("option");o.value=x.id;o.textContent=x.scene_order+". "+x.title;ss.appendChild(o);});}
      if(ns){ns.innerHTML='<option value="">Без следующей сцены</option>';ownerScenesCache.forEach(x=>{let o=document.createElement("option");o.value=x.id;o.textContent=x.scene_order+". "+x.title;ns.appendChild(o);});}
      if(es){es.innerHTML='<option value="">Без привязки к серии</option>';(er.data||[]).forEach(x=>{let o=document.createElement("option");o.value=x.id;o.textContent="Серия "+x.episode_number+" · "+x.title;es.appendChild(o);});}
      fillOwnerCharacterEditor();fillOwnerSceneEditor();
    }
    function fillOwnerCharacterEditor(){
      const x=ownerCharactersCache.find(v=>v.id===document.getElementById("owner-character-select")?.value);
      const fields={"owner-character-name":"name","owner-character-role":"role_label","owner-character-appearance":"appearance","owner-character-personality":"personality","owner-character-speech":"speech_style","owner-character-backstory":"backstory","owner-character-goals":"goals","owner-character-secrets":"secrets","owner-character-boundaries":"boundaries","owner-character-rules":"behavior_rules","owner-character-sample":"sample_dialogue","owner-character-avatar":"avatar_url"};
      Object.entries(fields).forEach(([id,key])=>{let el=document.getElementById(id);if(el)el.value=x?.[key]||"";});
      const a=document.getElementById("owner-character-active");if(a)a.checked=x?.is_active!==false;
      const s=document.getElementById("owner-character-status");if(s)s.textContent="";
    }
    function fillOwnerSceneEditor(){
      const x=ownerScenesCache.find(v=>v.id===document.getElementById("owner-scene-select")?.value);
      const fields={"owner-scene-title":x?.title||"","owner-scene-order":x?.scene_order||ownerScenesCache.length+1,"owner-scene-opening":x?.opening_text||"","owner-scene-notes":x?.director_notes||"","owner-scene-entry":JSON.stringify(x?.entry_conditions||{},null,2),"owner-scene-completion":JSON.stringify(x?.completion_conditions||{},null,2),"owner-scene-choices":JSON.stringify((window.ownerSceneChoicesCache||[]).filter(v=>v.scene_id===x?.id).map(v=>({id:v.id,label:v.label,conditions:v.conditions,effects:v.effects,next_scene_id:v.next_scene_id,is_visible:v.is_visible})),null,2)};
      Object.entries(fields).forEach(([id,value])=>{let el=document.getElementById(id);if(el)el.value=value;});
      const e=document.getElementById("owner-scene-episode");if(e)e.value=x?.episode_id||"";
      const n=document.getElementById("owner-scene-next");if(n)n.value=x?.next_scene_id||"";
      const st=document.getElementById("owner-scene-start");if(st)st.checked=x?.is_start===true;
      const s=document.getElementById("owner-scene-status");if(s)s.textContent="";
    }
    document.getElementById("owner-character-select")?.addEventListener("change",fillOwnerCharacterEditor);
    document.getElementById("owner-scene-select")?.addEventListener("change",fillOwnerSceneEditor);
    document.getElementById("owner-character-save")?.addEventListener("click",async()=>{
      const storyId=ownerStorySelect?.value,id=document.getElementById("owner-character-select")?.value||null,status=document.getElementById("owner-character-status"),name=document.getElementById("owner-character-name").value.trim();
      if(!storyId){status.textContent="Сначала сохрани историю.";return;}if(!name){status.textContent="Укажи имя персонажа.";return;}
      const payload={story_id:storyId,name,role_label:document.getElementById("owner-character-role").value.trim(),appearance:document.getElementById("owner-character-appearance").value.trim(),personality:document.getElementById("owner-character-personality").value.trim(),speech_style:document.getElementById("owner-character-speech").value.trim(),backstory:document.getElementById("owner-character-backstory").value.trim(),goals:document.getElementById("owner-character-goals").value.trim(),sample_dialogue:document.getElementById("owner-character-sample").value.trim(),avatar_url:document.getElementById("owner-character-avatar").value.trim()||null,is_active:document.getElementById("owner-character-active").checked,sort_order:ownerCharactersCache.length,updated_at:new Date().toISOString()};
      const r=id?await supabaseClient.from("story_characters").update(payload).eq("id",id).select("id").maybeSingle():await supabaseClient.from("story_characters").insert(payload).select("id").single();
      if(r.error||!r.data){status.textContent=r.error?.message||"Не удалось сохранить.";return;}
      const privateResult=await supabaseClient.from("story_character_private").upsert({character_id:r.data.id,secrets:document.getElementById("owner-character-secrets").value.trim(),boundaries:document.getElementById("owner-character-boundaries").value.trim(),behavior_rules:document.getElementById("owner-character-rules").value.trim(),updated_at:new Date().toISOString()},{onConflict:"character_id"});
      if(privateResult.error){status.textContent="Персонаж сохранён, но закрытые правила не сохранились: "+privateResult.error.message;return;}
      await loadStoryBuilderData();document.getElementById("owner-character-select").value=r.data.id;fillOwnerCharacterEditor();status.textContent="Персонаж и его закрытые правила сохранены.";
    });
    document.getElementById("owner-scene-save")?.addEventListener("click",async()=>{
      const storyId=ownerStorySelect?.value,id=document.getElementById("owner-scene-select")?.value||null,status=document.getElementById("owner-scene-status"),title=document.getElementById("owner-scene-title").value.trim();
      if(!storyId){status.textContent="Сначала сохрани историю.";return;}if(!title){status.textContent="Укажи название сцены.";return;}
      let entry,completion,choices;try{entry=JSON.parse(document.getElementById("owner-scene-entry").value||"{}");completion=JSON.parse(document.getElementById("owner-scene-completion").value||"{}");choices=JSON.parse(document.getElementById("owner-scene-choices")?.value||"[]");if(!Array.isArray(choices))throw new Error("choices");}catch(_){status.textContent="Условия и варианты должны быть корректным JSON; варианты — массивом.";return;}if(choices.some(v=>!v||typeof v.label!=="string"||!v.label.trim()||typeof v.conditions!=="object"||typeof v.effects!=="object")){status.textContent="У каждого варианта должны быть label, conditions и effects.";return;}
      const order=Number(document.getElementById("owner-scene-order").value);if(!Number.isInteger(order)||order<1){status.textContent="Укажи корректный порядок.";return;}
      const payload={story_id:storyId,episode_id:document.getElementById("owner-scene-episode").value||null,title,scene_order:order,opening_text:document.getElementById("owner-scene-opening").value.trim(),director_notes:document.getElementById("owner-scene-notes").value.trim(),entry_conditions:entry,completion_conditions:completion,next_scene_id:document.getElementById("owner-scene-next").value||null,is_start:document.getElementById("owner-scene-start").checked,updated_at:new Date().toISOString()};
      const r=id?await supabaseClient.from("story_scenes").update(payload).eq("id",id).select("id").maybeSingle():await supabaseClient.from("story_scenes").insert(payload).select("id").single();
      if(r.error||!r.data){status.textContent=r.error?.message||"Не удалось сохранить.";return;}const sceneId=r.data.id;const oldChoices=(window.ownerSceneChoicesCache||[]).filter(v=>v.scene_id===sceneId);const choiceRows=choices.map((v,i)=>({...(v.id?{id:v.id}:{}),scene_id:sceneId,label:v.label.trim(),choice_order:i,conditions:v.conditions||{},effects:v.effects||{},next_scene_id:v.next_scene_id||null,is_visible:v.is_visible!==false}));if(choiceRows.length){const saved=await supabaseClient.from("story_scene_choices").upsert(choiceRows).select("id");if(saved.error){status.textContent="Сцена сохранена, но варианты не обновились: "+saved.error.message;return;}const keep=new Set((saved.data||[]).map(v=>v.id));for(const old of oldChoices){if(!keep.has(old.id)){const removed=await supabaseClient.from("story_scene_choices").delete().eq("id",old.id);if(removed.error){status.textContent="Варианты сохранены частично: "+removed.error.message;return;}}}}else{for(const old of oldChoices){const removed=await supabaseClient.from("story_scene_choices").delete().eq("id",old.id);if(removed.error){status.textContent="Сцена сохранена, но старые варианты не удалились: "+removed.error.message;return;}}}await loadStoryBuilderData();document.getElementById("owner-scene-select").value=sceneId;fillOwnerSceneEditor();status.textContent="Сцена и варианты переходов сохранены.";
    });
    function personalizeEpisodeText(rawText) {
        const nickname = String(currentProfile?.username || currentProfile?.pseudonym || "игрок").trim() || "игрок";
        const replaceName = (value, word) => value.replace(
            new RegExp("(^|[^\\p{L}])" + word + "(?=$|[^\\p{L}])", "giu"),
            (_, prefix) => prefix + nickname
        );
        return String(rawText || "").split("\n").map(line => {
            if (/^\s*Автор\s*:/i.test(line)) return line;
            if (/^\s*(Мия|Хелен)\s*\(гг\)/i.test(line)) return "";
            let result = line;
            for (const word of ["Мией","Мию","Мии","Мие","Мия","Хелен"]) result = replaceName(result, word);
            return result;
        }).filter(Boolean).join("\n");
    }

    async function loadStoryEpisodes(storyId) {
        const list = document.getElementById("story-episodes-list");
        const reader = document.getElementById("episode-reader");
        if (!list || !reader) return;
        list.hidden = false; reader.hidden = true; list.textContent = "Загружаем серии…";
        const {data,error} = await supabaseClient.from("story_episodes")
            .select("id,episode_number,title,summary,content,status")
            .eq("story_id",storyId).eq("status","published").order("episode_number",{ascending:true});
        if (error) { list.textContent = "Не удалось загрузить серии."; console.warn(error); return; }
        list.textContent = "";
        if (!data?.length) {
            const empty = document.createElement("p"); empty.className = "welcome-text";
            empty.textContent = "Серии пока не опубликованы.";
            list.appendChild(empty); return;
        }
        data.forEach(episode => {
            const button = document.createElement("button");
            button.type = "button"; button.className = "story-episode-button";
            const number = document.createElement("strong"); number.textContent = "Серия " + episode.episode_number;
            const summary = document.createElement("small"); summary.textContent = episode.summary || "Открыть серию";
            button.append(number,summary);
            button.addEventListener("click", () => {
                document.getElementById("episode-reader-number").textContent = "СЕРИЯ " + episode.episode_number;
                document.getElementById("episode-reader-title").textContent = "";
                document.getElementById("episode-reader-summary").textContent = episode.summary || "";
                document.getElementById("episode-reader-content").textContent = personalizeEpisodeText(episode.content || "");
                list.hidden = true; reader.hidden = false;
                reader.scrollIntoView({behavior:"smooth",block:"start"});
            });
            list.appendChild(button);
        });
    }

    const episodeReaderBack = document.getElementById("episode-reader-back");
    if (episodeReaderBack) episodeReaderBack.addEventListener("click", () => {
        document.getElementById("episode-reader").hidden = true;
        document.getElementById("story-episodes-list").hidden = false;
    });

    async function loadOwnerActors() {
        if (currentRole !== "owner") return;
        const {data:roles,error:roleError}=await supabaseClient.from("user_roles").select("user_id").eq("role","actor");
        if(roleError){console.warn("Не удалось получить список актёров:",roleError);ownerActorsCache=[];return;}
        const ids=(roles||[]).map(row=>row.user_id);
        if(!ids.length){ownerActorsCache=[];return;}
        const {data:profiles,error}=await supabaseClient.from("profiles").select("id,username").in("id",ids).eq("is_active",true);
        if(error){console.warn("Не удалось загрузить профили актёров:",error);ownerActorsCache=[];return;}
        const {data:availability}=await supabaseClient.from("actor_availability").select("actor_id,start_at,end_at").gte("end_at",new Date().toISOString());
        ownerActorsCache=(profiles||[]).map(actor=>({...actor,availability:(availability||[]).filter(item=>item.actor_id===actor.id)}));
    }

    async function assignActorToBooking(bookingId, assignmentId, actorId, characterName) {
        if(currentRole!=="owner" || !actorId) return;
        const payload={booking_id:bookingId,actor_id:actorId,character_name:characterName||null};
        const result=assignmentId
            ? await supabaseClient.from("session_actor_assignments").update({actor_id:actorId,character_name:characterName||null}).eq("id",assignmentId)
            : await supabaseClient.from("session_actor_assignments").insert(payload);
        if(result.error){alert(result.error.message||"Не удалось назначить актёра.");return;}
        await loadOwnerBookings();
        alert("Актёр назначен на игровую сессию.");
    }

    async function loadOwnerSlots() {
        const list=document.getElementById("owner-slots-list");if(!list)return;
        const {start:weekStart,end:weekEnd,localMonday}=getWeekBoundsForTimeZone("Europe/Moscow");
        const {data,error}=await supabaseClient.from("schedule_slots")
            .select("id,start_at,capacity,status").gte("start_at",weekStart.toISOString())
            .lt("start_at",weekEnd.toISOString()).order("start_at",{ascending:true}).limit(200);
        list.textContent="";
        if(error){list.textContent="Не удалось загрузить расписание.";console.error(error);return;}
        const slots=data||[],ids=slots.map(x=>x.id);let bookingRows=[];
        if(ids.length){const result=await supabaseClient.from("bookings").select("slot_id,status").in("slot_id",ids).eq("status","confirmed");if(!result.error)bookingRows=result.data||[];}
        const counts={};bookingRows.filter(x=>x.status==="confirmed").forEach(x=>counts[x.slot_id]=(counts[x.slot_id]||0)+1);
        for(let i=0;i<7;i++){
            const day=new Date(localMonday);day.setUTCDate(day.getUTCDate()+i);
            const row=document.createElement("section");row.className="owner-calendar-day";
            const head=document.createElement("div");head.className="owner-calendar-day-head";
            const title=document.createElement("strong");title.textContent=day.toLocaleDateString("ru-RU",{weekday:"short",day:"numeric",month:"long",timeZone:"UTC"});
            const deleteDay=document.createElement("button");deleteDay.type="button";deleteDay.className="schedule-delete-day";deleteDay.textContent="Удалить день";
            deleteDay.addEventListener("click",async()=>{
                const daySlots=slots.filter(s=>new Date(s.start_at).toLocaleDateString("en-CA",{timeZone:"Europe/Moscow"})===day.toLocaleDateString("en-CA",{timeZone:"UTC"}));
                if(!daySlots.length)return;
                if(!confirm("Убрать все сеансы этого дня? Сеансы с заявками будут закрыты, а пустые удалены."))return;
                for(const slot of daySlots){
                    if((counts[slot.id]||0)>0){
                        const r=await supabaseClient.from("schedule_slots").update({status:"closed"}).eq("id",slot.id);
                        if(r.error){alert(r.error.message);return;}
                    }else{
                        const r=await supabaseClient.from("schedule_slots").delete().eq("id",slot.id);
                        if(r.error){alert(r.error.message);return;}
                    }
                }
                await loadOwnerSlots();await loadScheduleSlots();
            });
            head.append(title,deleteDay);row.appendChild(head);
            const times=document.createElement("div");times.className="owner-calendar-times";
            const daySlots=slots.filter(s=>new Date(s.start_at).toDateString()===day.toDateString());
            if(!daySlots.length){const empty=document.createElement("small");empty.className="schedule-no-times";empty.textContent="Времени пока нет";times.appendChild(empty);}
            daySlots.forEach(slot=>{
                const booked=counts[slot.id]||0,free=Math.max(0,slot.capacity-booked);
                const chip=document.createElement("div");chip.className="owner-calendar-slot "+(slot.status==="open"&&free>0?"is-free":"is-busy");
                const time=document.createElement("strong");time.textContent=new Date(slot.start_at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Moscow"});
                const places=document.createElement("small");places.textContent=slot.status!=="open"?"Закрыто":free>0?free+" из "+slot.capacity+" мест":"Занято";
                const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.title="Удалить это время";
                remove.addEventListener("click",async()=>{
                    if(!confirm("Убрать это время из расписания? Если к нему есть заявки, оно будет закрыто."))return;
                    const result=(counts[slot.id]||0)>0
                        ? await supabaseClient.from("schedule_slots").update({status:"closed"}).eq("id",slot.id)
                        : await supabaseClient.from("schedule_slots").delete().eq("id",slot.id);
                    if(result.error){alert(result.error.message);return;}
                    await loadOwnerSlots();await loadScheduleSlots();
                });
                chip.append(time,places,remove);times.appendChild(chip);
            });
            row.appendChild(times);list.appendChild(row);
        }
    }

    async function loadOwnerBookings() {
        const list = document.getElementById("owner-bookings-list");
        if (!list) return;
        const {data,error} = await supabaseClient.from("bookings")
            .select("id,user_id,status,created_at,stories(title),schedule_slots(start_at,end_at),session_actor_assignments(id,actor_id,character_name)")
            .in("status",["pending","confirmed"]).order("created_at",{ascending:false}).limit(80);
        list.textContent = "";
        if (error) { list.textContent = "Не удалось загрузить заявки."; console.error(error); return; }
        if (!data?.length) { list.textContent = "Новых заявок пока нет."; return; }
        const profileIds=[...new Set(data.map(booking=>booking.user_id).filter(Boolean))];
        const profileResult=profileIds.length?await supabaseClient.from("profiles").select("id,username,pseudonym,avatar_url").in("id",profileIds):{data:[]};
        const profileMap=new Map((profileResult.data||[]).map(profile=>[profile.id,profile]));
        data.forEach(booking=>{
            const item=document.createElement("article"); item.className="actor-data-item";
            const player=profileMap.get(booking.user_id);
            const playerName=player?.username||player?.pseudonym||"Игрок";
            const title=document.createElement("strong"); title.textContent=booking.stories?.title || "История";
            const detail=document.createElement("small");
            const slot=booking.schedule_slots;
            detail.textContent=playerName+" · "+(slot?.start_at?new Date(slot.start_at).toLocaleString("ru-RU",{dateStyle:"long",timeStyle:"short",timeZone:"Europe/Moscow"}):"Дата уточняется")+" · "+(booking.status==="pending"?"Ожидает подтверждения":"Подтверждена");
            item.append(title,detail);
            const assignment = Array.isArray(booking.session_actor_assignments) ? booking.session_actor_assignments[0] : null;
            if(currentRole==="owner" && ownerActorsCache.length){
                const assignmentRow=document.createElement("div"); assignmentRow.className="actor-assignment-controls";
                const actorSelect=document.createElement("select"); actorSelect.className="owner-users-search";
                const emptyActor=document.createElement("option"); emptyActor.value=""; emptyActor.textContent="Выбрать актёра"; actorSelect.appendChild(emptyActor);
                const slotStart=booking.schedule_slots?.start_at?new Date(booking.schedule_slots.start_at):null;
                const slotEnd=booking.schedule_slots?.end_at?new Date(booking.schedule_slots.end_at):slotStart;
                const availableActors=ownerActorsCache.filter(actor=>actor.id===assignment?.actor_id || (slotStart && actor.availability.some(interval=>new Date(interval.start_at)<=slotStart && new Date(interval.end_at)>=slotEnd)));
                availableActors.forEach(actor=>{const option=document.createElement("option");option.value=actor.id;option.textContent=(actor.username||"Актёр")+(actor.id===assignment?.actor_id?" · назначен":" · свободен");if(actor.id===assignment?.actor_id)option.selected=true;actorSelect.appendChild(option);});
                if(!availableActors.length){const noAvailability=document.createElement("option");noAvailability.value="";noAvailability.textContent="Нет актёров со свободным временем";actorSelect.appendChild(noAvailability);}
                const characterInput=document.createElement("input");characterInput.className="owner-users-search";characterInput.placeholder="Имя персонажа (необязательно)";characterInput.value=assignment?.character_name||"";
                const assignButton=document.createElement("button");assignButton.type="button";assignButton.textContent=assignment?"Обновить актёра":"Назначить актёра";
                assignButton.addEventListener("click",()=>assignActorToBooking(booking.id,assignment?.id,actorSelect.value,characterInput.value.trim()));
                assignmentRow.append(actorSelect,characterInput,assignButton);item.appendChild(assignmentRow);
            } else if(currentRole==="owner") {
                const noActors=document.createElement("small");noActors.textContent="Пока нет назначенных актёров.";item.appendChild(noActors);
            }
            if(booking.status==="pending"){
                const confirm=document.createElement("button"); confirm.type="button"; confirm.textContent="Подтвердить";
                confirm.addEventListener("click",()=>updateBookingStatus(booking.id,"confirmed",true));
                const reject=document.createElement("button"); reject.type="button"; reject.textContent="Отклонить";
                reject.addEventListener("click",()=>updateBookingStatus(booking.id,"cancelled",true));
                item.append(confirm,reject);
            } else {
                const complete=document.createElement("button"); complete.type="button"; complete.textContent="Отметить завершённой";
                complete.addEventListener("click",()=>updateBookingStatus(booking.id,"completed"));
                const cancel=document.createElement("button"); cancel.type="button"; cancel.textContent="Отменить запись";
                cancel.addEventListener("click",()=>updateBookingStatus(booking.id,"cancelled",false));
                item.append(complete,cancel);
            }
            list.appendChild(item);
        });
    }

    async function updateBookingStatus(bookingId,status,isPendingDecision=false) {
        let error=null;
        if(isPendingDecision) {
            const result=await supabaseClient.rpc("review_booking_request",{p_booking_id:bookingId,p_decision:status});
            error=result.error;
        } else {
            const result=await supabaseClient.from("bookings").update({status}).eq("id",bookingId);
            error=result.error;
        }
        if(error){alert(error.message || "Не удалось обновить запись.");return;}
        if(isPendingDecision){
            const notify=await supabaseClient.functions.invoke("booking-notify",{body:{action:"decision",booking_id:bookingId,decision:status}});
            if(notify.error) console.warn("Решение сохранено, но уведомление игроку не отправлено:",notify.error);
        }
        await Promise.all([loadOwnerBookings(),loadOwnerSlots(),loadScheduleSlots(),currentRole==="owner"?loadOwnerDashboardStats():Promise.resolve()]);
    }

    const ownerSlotForm = document.getElementById("owner-slot-form");
    if(ownerSlotForm) ownerSlotForm.addEventListener("submit",async function(event){
        event.preventDefault();
        if(!currentUser || !["owner","admin"].includes(currentRole)) return;
        const startValue=document.getElementById("owner-slot-start").value;
        const endValue=document.getElementById("owner-slot-end").value;
        const capacity=Number(document.getElementById("owner-slot-capacity").value);
        const startAt=zonedDateTimeInputToUtc(startValue,"Europe/Moscow"),endAt=zonedDateTimeInputToUtc(endValue,"Europe/Moscow");
        if(!Number.isFinite(startAt.getTime())||!Number.isFinite(endAt.getTime())||startAt<=new Date()||endAt<=startAt||!Number.isInteger(capacity)||capacity<1||capacity>50){
            alert("Проверь дату, время и количество мест.");return;
        }
        const button=ownerSlotForm.querySelector("button[type='submit']"); button.disabled=true;
        const {error}=await supabaseClient.from("schedule_slots").insert({start_at:startAt.toISOString(),end_at:endAt.toISOString(),capacity,status:"open"});
        button.disabled=false;
        if(error){alert(error.message || "Не удалось добавить сеанс.");return;}
        ownerSlotForm.reset(); document.getElementById("owner-slot-capacity").value="1";
        await Promise.all([loadOwnerSlots(),loadScheduleSlots()]);
    });

    async function loadOwnerDashboardStats() {
        const updated = document.getElementById("owner-stats-updated");
        const refresh = document.getElementById("owner-stats-refresh");
        if (!currentUser || currentRole !== "owner") return;
        if (refresh) refresh.disabled = true;
        if (updated) updated.textContent = "Обновляем показатели…";
        const { data, error } = await supabaseClient.rpc("get_owner_dashboard_stats");
        if (refresh) refresh.disabled = false;
        if (error || !data) {
            console.error("Не удалось загрузить статистику владельца:", error);
            if (updated) updated.textContent = "Не удалось загрузить статистику. Нажми «Обновить».";
            return;
        }
        const values = {
            "owner-stat-registered": data.registered_total,
            "owner-stat-active": data.active_users,
            "owner-stat-daily": data.active_24h,
            "owner-stat-daily-percent": Number(data.active_24h_percent || 0).toLocaleString("ru-RU") + "%",
            "owner-stat-weekly": data.active_7d,
            "owner-stat-new-week": data.new_users_7d,
            "owner-stat-new-month": data.new_users_30d,
            "owner-stat-bookings": data.bookings_total,
            "owner-stat-bookings-today": data.bookings_today,
            "owner-stat-pending": data.bookings_pending,
            "owner-stat-confirmed": data.bookings_confirmed,
            "owner-stat-completed": data.bookings_completed,
            "owner-stat-cancelled": data.bookings_cancelled,
            "owner-stat-upcoming": data.upcoming_sessions,
            "owner-stat-stories": data.stories_published,
            "owner-stat-actors": data.actors_active,
            "owner-stat-reviews": data.reviews_total,
            "owner-stat-rating": Number(data.reviews_average || 0).toLocaleString("ru-RU", {minimumFractionDigits:1, maximumFractionDigits:1})
        };
        Object.entries(values).forEach(([id, value]) => {
            const node = document.getElementById(id);
            if (node) node.textContent = String(value ?? 0);
        });
        if (updated) updated.textContent = "Обновлено: " + new Date().toLocaleTimeString("ru-RU", {hour:"2-digit", minute:"2-digit"});
    }

    function showActorPanel() {
        if (!currentUser || currentRole !== "actor" || !actorPanelPage) return;
        showPage(actorPanelPage);
        loadActorPanelData();
    }

    function getLastSeenLabel(value) {
        if (!value) return "Активность начнёт записываться после обновления";
        const time = new Date(value).getTime();
        if (!Number.isFinite(time)) return "Нет данных";
        const diff = Date.now() - time;
        const day = 24 * 60 * 60 * 1000;
        if (diff < day && new Date(value).toDateString() === new Date().toDateString()) return "Заходил сегодня";
        if (diff < 2 * day) return "Заходил вчера";
        if (diff < 7 * day) return "Заходил на этой неделе";
        if (diff < 30 * day) return "Не заходил " + Math.floor(diff / day) + " дн.";
        return "Последний вход: " + new Date(value).toLocaleDateString("ru-RU");
    }

    async function loadOwnerUsers() {
        if (!currentUser || !["owner", "admin"].includes(currentRole)) return;
        const list = document.getElementById("owner-users-list");
        const search = document.getElementById("owner-users-search");
        if (list) list.innerHTML = '<p class="chat-empty-state">Загружаем пользователей…</p>';

        const { data, error } = await supabaseClient.rpc("list_platform_users");
        if (error) {
            console.error("Не удалось загрузить список пользователей:", error);
            if (list) list.innerHTML = '<p class="chat-empty-state">Нет доступа к списку пользователей или не удалось загрузить данные.</p>';
            return;
        }

        ownerUsersCache = (data || []).map(user => ({
            ...user,
            effective_role: user.effective_role || "user",
            is_blocked: user.is_blocked === true
        }));
        const total = ownerUsersCache.length;
        const countText = "(" + total + ")";
        const count = document.getElementById("owner-users-count");
        const pageCount = document.getElementById("owner-users-page-count");
        if (count) count.textContent = countText;
        if (pageCount) pageCount.textContent = countText;
        renderOwnerUsers(search ? search.value : "");
    }

    function renderOwnerUsers(query) {
        const list = document.getElementById("owner-users-list");
        const resultCount = document.getElementById("owner-users-result-count");
        if (!list) return;
        const normalizeSearch = value => String(value ?? "").trim().toLocaleLowerCase("ru-RU").replace(/^@+/, "").replace(/\\s+/g, "");
        const normalized = normalizeSearch(query);
        const filtered = ownerUsersCache.filter(user => {
            const values = [user.username, user.pseudonym, user.telegram_username, user.telegram_id, user.id]
                .filter(value => value !== null && value !== undefined && String(value).trim() !== "")
                .map(normalizeSearch);
            return !normalized || values.some(value => value.includes(normalized));
        });
        if (resultCount) resultCount.textContent = "Найдено: " + filtered.length + " из " + ownerUsersCache.length;
        list.textContent = "";
        if (!filtered.length) {
            const empty = document.createElement("p");
            empty.className = "chat-empty-state";
            empty.textContent = normalized ? "Ничего не найдено." : "Пока нет зарегистрированных пользователей.";
            list.appendChild(empty);
            return;
        }
        const roleNames = { owner: "Владелец", admin: "Администратор", actor: "Актёр", author: "Автор", user: "Игрок" };
        filtered.forEach(user => {
            const card = document.createElement("article");
            card.className = "owner-user-card";
            const avatar = document.createElement("span");
            avatar.className = "owner-user-avatar";
            avatar.textContent = (user.username || user.pseudonym || "У").trim().charAt(0).toUpperCase();
            const info = document.createElement("span");
            info.className = "owner-user-info";
            const name = document.createElement("strong");
            name.textContent = user.username || user.pseudonym || "Без ника";
            const telegram = document.createElement("small");
            telegram.textContent = user.telegram_username ? "@" + user.telegram_username : "Telegram ID: " + (user.telegram_id || "не указан");
            const activity = document.createElement("small");
            activity.className = "owner-user-activity";
            activity.textContent = getLastSeenLabel(user.last_seen_at);
            const role = document.createElement("span");
            role.className = "owner-user-role";
            role.textContent = roleNames[user.effective_role] || "Игрок";
            info.append(name, telegram, activity);
            card.append(avatar, info, role);
            card.addEventListener("click", () => showOwnerUserDetails(user));
            list.appendChild(card);
        });
    }

    async function showOwnerUserDetails(user) {
        const roleNames = { owner: "Владелец", admin: "Администратор", actor: "Актёр", author: "Автор", user: "Игрок" };
        const modal = document.getElementById("owner-user-profile-modal");
        const avatar = document.getElementById("owner-user-profile-avatar");
        const name = document.getElementById("owner-user-profile-name");
        const role = document.getElementById("owner-user-profile-role");
        const details = document.getElementById("owner-user-profile-details");
        const telegramLink = document.getElementById("owner-user-telegram-link");
        const telegramNote = document.getElementById("owner-user-telegram-note");
        const accessButton = document.getElementById("owner-user-access-toggle");
        const assignAdminButton = document.getElementById("owner-user-assign-admin");
        const assignActorButton = document.getElementById("owner-user-assign-actor");
        const assignAuthorButton = document.getElementById("owner-user-assign-author");
        if (!modal || !avatar || !name || !role || !details || !telegramLink || !telegramNote) return;
        modal.dataset.userId = user.id;

        const displayName = user.username || user.pseudonym || "Без игрового ника";
        avatar.textContent = displayName.trim().charAt(0).toUpperCase() || "У";
        avatar.style.backgroundImage = user.avatar_url ? "url('" + String(user.avatar_url).replace(/['()\\\\]/g, "") + "')" : "";
        avatar.classList.toggle("has-photo", Boolean(user.avatar_url));
        if (user.avatar_url) avatar.textContent = "";
        name.textContent = displayName;
        role.textContent = roleNames[user.effective_role] || "Игрок";
        if (accessButton) {
            accessButton.style.display = currentRole === "owner" && user.effective_role !== "owner" ? "block" : "none";
            accessButton.textContent = user.is_blocked ? "Разблокировать пользователя" : "Заблокировать пользователя";
            accessButton.onclick = async function () {
                if (currentRole !== "owner" || user.effective_role === "owner") return;
                const nextBlocked = !user.is_blocked;
                const question = nextBlocked
                    ? "Заблокировать пользователя? Он не сможет снова войти в приложение."
                    : "Разблокировать пользователя и вернуть возможность входа?";
                if (!window.confirm(question)) return;
                accessButton.disabled = true;
                const { data, error } = await supabaseClient.functions.invoke("manage-user-access", {
                    body: { userId: user.id, blocked: nextBlocked }
                });
                accessButton.disabled = false;
                if (error || data?.error) {
                    console.error("Не удалось изменить доступ пользователя:", error || data?.error);
                    alert(data?.error || "Не удалось изменить доступ пользователя.");
                    return;
                }
                user.is_blocked = nextBlocked;
                const cached = ownerUsersCache.find(item => item.id === user.id);
                if (cached) cached.is_blocked = nextBlocked;
                showOwnerUserDetails(user);
                renderOwnerUsers(document.getElementById("owner-users-search")?.value || "");
            };
        }

        const rows = [
            ["Telegram username", user.telegram_username ? "@" + String(user.telegram_username).replace(/^@/, "") : "Не указан"],
            ["Telegram ID", user.telegram_id || "Не указан"],
            ["Регистрация", user.created_at ? new Date(user.created_at).toLocaleString("ru-RU") : "Нет данных"],
            ["Последняя активность", user.last_seen_at ? new Date(user.last_seen_at).toLocaleString("ru-RU") : "Пока нет данных"],
            ["ID аккаунта", user.id]
        ];
        details.textContent = "";
        rows.forEach(([label, value]) => {
            const row = document.createElement("div");
            row.className = "owner-user-profile-detail-row";
            const key = document.createElement("span");
            key.textContent = label;
            const val = document.createElement("strong");
            val.textContent = String(value);
            row.append(key, val);
            details.appendChild(row);
        });

        const telegramUsername = String(user.telegram_username || "").trim().replace(/^@/, "");
        if (telegramUsername) {
            telegramLink.href = "https://t.me/" + encodeURIComponent(telegramUsername);
            telegramLink.textContent = "Открыть @" + telegramUsername + " в Telegram";
            telegramLink.style.display = "flex";
            telegramNote.textContent = "Откроется Telegram-профиль по username.";
        } else if (user.telegram_id) {
            telegramLink.href = "tg://user?id=" + encodeURIComponent(String(user.telegram_id));
            telegramLink.textContent = "Попробовать открыть профиль по Telegram ID";
            telegramLink.style.display = "flex";
            telegramNote.textContent = "У пользователя нет публичного username. Ссылка по ID может открыться не во всех клиентах Telegram и зависит от доступности профиля.";
        } else {
            telegramLink.removeAttribute("href");
            telegramLink.style.display = "none";
            telegramNote.textContent = "Telegram-данные для перехода не найдены.";
        }
        const canAssignRoles = currentRole === "owner" && user.effective_role !== "owner" && !user.is_blocked;
        if (assignAdminButton) assignAdminButton.style.display = canAssignRoles ? "block" : "none";
        if (assignActorButton) assignActorButton.style.display = canAssignRoles ? "block" : "none";
        if (assignAuthorButton) assignAuthorButton.style.display = canAssignRoles && ["user","author"].includes(user.effective_role) ? "block" : "none";

        if (assignAuthorButton) {
            assignAuthorButton.disabled = user.effective_role === "author";
            assignAuthorButton.textContent = user.effective_role === "author" ? "Уже автор" : "Назначить автором";
            assignAuthorButton.onclick = async () => {
                if (currentRole !== "owner" || user.effective_role === "owner") return;
                assignAuthorButton.disabled = true;
                const { data, error } = await supabaseClient.functions.invoke("manage-user-access", { body: { userId: user.id, role: "author" } });
                if (error || data?.error) { assignAuthorButton.disabled = false; alert(data?.error || "Не удалось назначить автора."); return; }
                const cached = ownerUsersCache.find(item => item.id === user.id);
                if (cached) cached.effective_role = "author";
                user.effective_role = "author";
                showOwnerUserDetails(user);
                renderOwnerUsers(document.getElementById("owner-users-search")?.value || "");
            };
        }
        if (canAssignRoles) {
            const staffRoomId = "f9d94dcf-9741-43bb-b991-d9dbf8e8ef06";
            const actorRoomId = "f97f4388-9a22-43b6-b973-0bd813cb3daa";
            const { data: memberships, error: membershipError } = await supabaseClient
                .from("chat_members")
                .select("room_id,member_role")
                .eq("user_id", user.id)
                .eq("is_active", true)
                .in("room_id", [staffRoomId, actorRoomId]);
            if (membershipError) console.warn("Не удалось проверить членство пользователя в группах:", membershipError);
            const activeRooms = new Set((memberships || []).map(item => item.room_id));
            if (assignAdminButton) {
                assignAdminButton.disabled = activeRooms.has(staffRoomId);
                assignAdminButton.textContent = activeRooms.has(staffRoomId) ? "Уже в администрации" : "Назначить администратором";
            }
            if (assignActorButton) {
                assignActorButton.disabled = activeRooms.has(actorRoomId);
                assignActorButton.textContent = activeRooms.has(actorRoomId) ? "Уже в актёрском составе" : "Назначить актёром";
            }
        }

        modal.style.display = "flex";
    }

    function closeOwnerUserDetails() {
        const modal = document.getElementById("owner-user-profile-modal");
        if (modal) modal.style.display = "none";
    }

    async function markCurrentUserActive() {
        if (!currentUser || Date.now() - lastSeenWriteAt < 120000) return;
        lastSeenWriteAt = Date.now();
        const { error } = await supabaseClient.from("profiles")
            .update({ last_seen_at: new Date().toISOString() })
            .eq("id", currentUser.id);
        if (error) console.warn("Не удалось обновить время последней активности:", error.message);
    }

    // =====================================
    // ЧАТЫ
    // =====================================

    function stopChatRealtime() {
        if (chatRealtimeChannel) {
            supabaseClient.removeChannel(chatRealtimeChannel);
            chatRealtimeChannel = null;
        }
    }

    async function canUseChats() {
        // Обновляем роль из базы перед проверкой доступа: после повторного входа
        // локальное состояние интерфейса может ещё содержать старую роль.
        if (!currentUser) return false;
        const checkedUserId = currentUser.id;
        const { data: roleRecord, error } = await supabaseClient
            .from("user_roles")
            .select("role")
            .eq("user_id", checkedUserId)
            .maybeSingle();
        if (currentUser?.id !== checkedUserId) return false;
        if (!error && roleRecord?.role) currentRole = roleRecord.role;
        // Чаты доступны только владельцу, администраторам и актёрам.
        const allowed = ["owner", "admin", "actor"].includes(currentRole);
        const nav = document.getElementById("chats-nav-button");
        if (nav) nav.hidden = !allowed;
        return allowed;
    }

    function updateChatNavVisibility() {
        const chatsNavButton = document.getElementById("chats-nav-button");
        if (!chatsNavButton) return;

        // Основной владелец определяется по стабильному ID, а остальные
        // сотрудники — по подтверждённой роли. Игрокам чаты не показываем.
        const effectiveRole = currentUser?.id === PLATFORM_OWNER_ID
            ? "owner"
            : (["owner", "admin", "actor"].includes(currentRole)
                ? currentRole
                : (["admin", "actor"].includes(currentProfile?.role) ? currentProfile.role : "user"));
        chatsNavButton.hidden = !(currentUser && ["owner", "admin", "actor"].includes(effectiveRole));
        chatsNavButton.setAttribute("aria-hidden", chatsNavButton.hidden ? "true" : "false");
    }

    async function showChats() {
        setBottomNavActive("chats");
        // Роль уже проверена при входе и при нажатии на пункт меню.
        // Не делаем второй такой же запрос подряд.
        if (!currentUser || !chatsPage) {
            updateChatNavVisibility();
            console.warn("Нет активного доступа к чатам.");
            return;
        }

        stopChatRealtime();
        currentChatRoomId = null;
        document.body.classList.remove("chat-conversation-active");

        showPage(chatsPage);
        chatsPage.style.display = "block";

        if (chatListView) chatListView.style.display = "block";
        if (chatConversationView) chatConversationView.style.display = "none";

        await loadChatRooms();
    }

    async function loadChatRooms() {
        if (!chatRoomsList) return;
        const archiveOpenButton = document.getElementById("story-archive-open");
        const archivePanel = document.getElementById("story-archive-panel");
        if (archiveOpenButton) archiveOpenButton.style.display = currentRole === "owner" && archivePanel?.style.display !== "block" ? "flex" : "none";
        chatRoomsList.textContent = "";
        const loading = document.createElement("p");
        loading.className = "chat-empty-state";
        loading.textContent = "Загружаем чаты...";
        chatRoomsList.appendChild(loading);

        const controller = new AbortController();
        let timedOut = false;
        const timeoutId = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, 10000);

        try {
            const { data, error } = await supabaseClient
                .from("chat_rooms")
                .select("id, room_type, title, avatar_path, wallpaper_path, created_at")
                .eq("is_archived", false)
                .order("created_at", { ascending: true })
                .abortSignal(controller.signal);

            if (error) throw error;
            if (!chatRoomsList.isConnected) return;

            chatRoomsList.textContent = "";
            if (!data || !data.length) {
                const empty = document.createElement("p");
                empty.className = "chat-empty-state";
                empty.textContent = "Пока нет доступных чатов. Они появятся, когда тебя добавят в комнату.";
                chatRoomsList.appendChild(empty);
                return;
            }

            const roomOrder = { staff_admin: 0, actors: 1, session: 2 };
            const sortedRooms = [...data].sort((a, b) =>
                (roomOrder[a.room_type] ?? 3) - (roomOrder[b.room_type] ?? 3)
                || new Date(a.created_at) - new Date(b.created_at)
            );

            sortedRooms.forEach(function (room) {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "chat-room-card";

                const icon = document.createElement("span");
                icon.className = "chat-room-icon";
                const cachedRoomAvatar = getCachedChatMediaUrl(room.avatar_path);
                icon.textContent = cachedRoomAvatar ? "" : room.room_type === "actors" ? "✦" : room.room_type === "session" ? "◷" : "◎";
                if (cachedRoomAvatar) { icon.style.backgroundImage = "url('" + cachedRoomAvatar + "')"; icon.classList.add("has-image"); }

                const content = document.createElement("span");
                content.className = "chat-room-card-content";

                const title = document.createElement("strong");
                title.textContent = room.title;

                const subtitle = document.createElement("small");
                subtitle.textContent = room.room_type === "session"
                    ? "Чат игровой сессии"
                    : room.room_type === "actors"
                        ? "Постоянный чат актёрского состава"
                        : "Закрытый чат команды";

                content.appendChild(title);
                content.appendChild(subtitle);

                const arrow = document.createElement("span");
                arrow.className = "chat-room-arrow";
                arrow.textContent = "›";

                button.appendChild(icon);
                button.appendChild(content);
                button.appendChild(arrow);
                button.addEventListener("click", function () {
                    openChatRoom(room);
                });
                chatRoomsList.appendChild(button);

                if (room.avatar_path) {
                    getChatMediaUrl(room.avatar_path).then(function (url) {
                        if (!url || !button.isConnected) return;
                        icon.textContent = "";
                        icon.style.backgroundImage = "url('" + url + "')";
                        icon.classList.add("has-image");
                    }).catch(function (imageError) {
                        console.warn("Не удалось загрузить фото комнаты:", imageError);
                    });
                }
            });
        } catch (error) {
            console.error("Ошибка загрузки чатов:", error);
            if (!chatRoomsList.isConnected) return;
            chatRoomsList.textContent = "";
            const message = document.createElement("p");
            message.className = "chat-empty-state";
            message.textContent = timedOut
                ? "Чаты загружаются слишком долго. Проверь подключение и нажми «Чаты» ещё раз."
                : "Не удалось загрузить чаты: " + (error.message || "неизвестная ошибка");
            chatRoomsList.appendChild(message);
        } finally {
            clearTimeout(timeoutId);
        }
    }

    async function loadStoryArchiveWeeks() {
        const container = document.getElementById("story-archive-weeks");
        if (!container || currentRole !== "owner") return;
        container.replaceChildren();
        const loading=document.createElement("p");loading.className="chat-empty-state";loading.textContent="Загружаем архив...";
        container.appendChild(loading);

        const {data:rooms,error}=await supabaseClient.from("chat_rooms")
            .select("id,room_type,title,avatar_path,created_at,slot_id,booking_id,is_archived")
            .eq("room_type","session").eq("is_archived",true).order("created_at",{ascending:false}).limit(300);
        if(error){console.error("Story archive:",error);container.textContent="Не удалось загрузить архив.";return;}
        container.replaceChildren();
        if(!rooms?.length){const empty=document.createElement("p");empty.className="chat-empty-state";empty.textContent="Пока нет завершённых игровых сессий.";container.appendChild(empty);return;}

        const slotIds=[...new Set(rooms.map(r=>r.slot_id).filter(Boolean))];
        const bookingIds=[...new Set(rooms.map(r=>r.booking_id).filter(Boolean))];
        const [slotsResult,bookingsResult]=await Promise.all([
            slotIds.length?supabaseClient.from("schedule_slots").select("id,start_at").in("id",slotIds):Promise.resolve({data:[]}),
            bookingIds.length?supabaseClient.from("bookings").select("id,user_id,story_id").in("id",bookingIds):Promise.resolve({data:[]})
        ]);
        const slots=new Map((slotsResult.data||[]).map(x=>[x.id,x]));
        const bookings=new Map((bookingsResult.data||[]).map(x=>[x.id,x]));
        const storyIds=[...new Set((bookingsResult.data||[]).map(x=>x.story_id).filter(Boolean))];
        const userIds=[...new Set((bookingsResult.data||[]).map(x=>x.user_id).filter(Boolean))];
        const [storiesResult,profilesResult]=await Promise.all([
            storyIds.length?supabaseClient.from("stories").select("id,title").in("id",storyIds):Promise.resolve({data:[]}),
            userIds.length?supabaseClient.from("profiles").select("id,username,pseudonym").in("id",userIds):Promise.resolve({data:[]})
        ]);
        const stories=new Map((storiesResult.data||[]).map(x=>[x.id,x.title]));
        const profiles=new Map((profilesResult.data||[]).map(x=>[x.id,x.username||x.pseudonym||"Игрок"]));
        const weeks=new Map();
        for(const room of rooms){
            const slot=slots.get(room.slot_id);
            const booking=bookings.get(room.booking_id);
            const sessionDate=new Date(slot?.start_at||room.created_at);
            const utcDay=sessionDate.getUTCDay();
            const monday=new Date(Date.UTC(sessionDate.getUTCFullYear(),sessionDate.getUTCMonth(),sessionDate.getUTCDate()-((utcDay+6)%7)));
            const weekStart=monday.toISOString().slice(0,10);
            if(!weeks.has(weekStart))weeks.set(weekStart,[]);
            weeks.get(weekStart).push({
                ...room,
                storyTitle:stories.get(booking?.story_id)||room.title||"Игровая история",
                playerName:profiles.get(booking?.user_id)||"Игрок",
                sessionDate
            });
        }

        const fmtDate=(date)=>new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",timeZone:"UTC"}).format(date);
        for(const [weekStart,items] of weeks){
            const monday=new Date(weekStart+"T00:00:00Z");
            const sunday=new Date(monday);sunday.setUTCDate(sunday.getUTCDate()+6);
            const section=document.createElement("section");section.className="story-archive-week";
            const heading=document.createElement("div");heading.className="story-archive-week-heading";
            const title=document.createElement("strong");title.textContent="Неделя "+fmtDate(monday)+" — "+fmtDate(sunday);
            const deleteWeek=document.createElement("button");deleteWeek.type="button";deleteWeek.className="story-archive-delete-week";deleteWeek.textContent="Удалить неделю";
            deleteWeek.addEventListener("click",()=>deleteStoryArchiveWeek(weekStart));
            heading.append(title,deleteWeek);section.appendChild(heading);
            const count=document.createElement("small");count.className="story-archive-week-count";count.textContent=items.length+" сессий";section.appendChild(count);
            for(const room of items){
                const item=document.createElement("article");item.className="story-archive-item";
                const details=document.createElement("div");details.className="story-archive-item-details";
                const story=document.createElement("strong");story.textContent=room.storyTitle;
                const meta=document.createElement("small");meta.textContent=room.playerName+" · "+room.sessionDate.toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
                details.append(story,meta);
                const actions=document.createElement("div");actions.className="story-archive-item-actions";
                const open=document.createElement("button");open.type="button";open.textContent="Открыть";
                open.addEventListener("click",()=>openChatRoom({...room,is_archived:true}));
                const remove=document.createElement("button");remove.type="button";remove.className="story-archive-delete";remove.textContent="Удалить";
                remove.addEventListener("click",()=>deleteStoryArchiveRoom(room.id));
                actions.append(open,remove);item.append(details,actions);section.appendChild(item);
            }
            container.appendChild(section);
        }
    }

    async function deleteStoryArchiveRoom(roomId) {
        if(!window.confirm("Удалить архив этой игровой сессии? История переписки исчезнет, но игровая память персонажей останется."))return;
        const {data,error}=await supabaseClient.rpc("delete_story_archive",{p_room_id:roomId,p_week_start:null});
        if(error){alert("Не удалось удалить архив: "+error.message);return;}
        await loadStoryArchiveWeeks();await loadChatRooms();
    }

    async function deleteStoryArchiveWeek(weekStart) {
        if(!window.confirm("Удалить все архивные чаты за эту неделю? Игровая память персонажей останется."))return;
        const {data,error}=await supabaseClient.rpc("delete_story_archive",{p_room_id:null,p_week_start:weekStart});
        if(error){alert("Не удалось удалить архив недели: "+error.message);return;}
        await loadStoryArchiveWeeks();await loadChatRooms();
    }

    async function openChatRoom(room) {
        if (!room || !currentUser) return;
        stopChatRealtime();
        currentChatRoomId = room.id;
        currentChatRoomType = room.room_type;
        currentChatRoom = room;
        const ownerObserver = room.room_type === "session" && currentRole === "owner";
        if (chatComposeForm) chatComposeForm.style.display = room.is_archived === true || ownerObserver ? "none" : "";
        if (chatMessageInput && room.is_archived !== true && !ownerObserver) chatMessageInput.disabled = false;
        await loadCurrentChatMembership(room.id);
        const finishButton = document.getElementById("finish-session-chat-button");
        if (finishButton) {
            finishButton.style.display =
                room.room_type === "session" && !room.is_archived && ["owner", "admin"].includes(currentRole)
                    ? "flex"
                    : "none";
        }
        const infoTitle = document.getElementById("chat-group-info-title");
        if (infoTitle) infoTitle.textContent = room.title;
        if (chatListView) chatListView.style.display = "none";
        if (chatConversationView) chatConversationView.style.display = "flex";
        document.getElementById("chat-room-title").textContent = room.title;
        document.getElementById("chat-room-subtitle").textContent = "Загружаем участников…";
        updateChatRoomMemberCount(room.id);
        showPage(chatsPage);
        document.body.classList.add("chat-conversation-active");
        setChatTopbarHidden(true);
        applyChatRoomAppearance(room);
        await loadChatMessages(room.id);
        subscribeToChat(room.id);
    }

    function closeMessageActionMenu() {
        if (messageActionMenu) {
            messageActionMenu.remove();
            messageActionMenu = null;
        }
    }

    function setChatReply(item, senderName) {
        pendingChatReply = item;
        let preview = document.getElementById("chat-reply-preview");
        if (!preview) {
            preview = document.createElement("div");
            preview.id = "chat-reply-preview";
            preview.className = "chat-reply-preview";
            const form = document.getElementById("chat-compose-form");
            if (form) form.parentNode.insertBefore(preview, form);
        }
        preview.textContent = "";
        const details = document.createElement("div");
        details.className = "chat-reply-preview-details";
        const title = document.createElement("strong");
        title.textContent = "Ответ для " + senderName;
        const snippet = document.createElement("span");
        snippet.textContent = item.deleted_at ? "Сообщение удалено" : getChatMessagePreview(item.body);
        details.append(title, snippet);
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "chat-reply-cancel";
        cancel.setAttribute("aria-label", "Отменить ответ");
        cancel.textContent = "×";
        cancel.addEventListener("click", clearChatReply);
        preview.append(details, cancel);
        preview.style.display = "flex";
        chatMessageInput?.focus();
    }

    function clearChatReply() {
        pendingChatReply = null;
        const preview = document.getElementById("chat-reply-preview");
        if (preview) {
            preview.style.display = "none";
            preview.textContent = "";
        }
    }

    async function copyChatMessage(item) {
        if (item.deleted_at) return;
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(item.body);
            } else {
                const helper = document.createElement("textarea");
                helper.value = item.body;
                helper.style.position = "fixed";
                helper.style.opacity = "0";
                document.body.appendChild(helper);
                helper.select();
                document.execCommand("copy");
                helper.remove();
            }
            closeMessageActionMenu();
        } catch (error) {
            console.error("Не удалось скопировать сообщение:", error);
            alert("Не удалось скопировать сообщение.");
        }
    }

    function openMessageActionMenu(item, senderName) {
        closeMessageActionMenu();
        if (item.deleted_at || (currentChatRoomType === "session" && currentRole === "owner")) return;

        const overlay = document.createElement("div");
        overlay.className = "chat-message-menu-overlay";
        const menu = document.createElement("div");
        menu.className = "chat-message-menu";
        const reactionPicker = document.createElement("div");
        reactionPicker.className = "chat-menu-reactions";
        const availableReactions = isStaffAdminRoom()
            ? (currentChatPermissions.allowed_reactions || [])
            : ["❤️","😂","😡","😢","👍","🔥","🥰","👏"];
        if (availableReactions.length) {
            availableReactions.forEach(emoji => {
                const reactionButton = document.createElement("button");
                reactionButton.type = "button";
                reactionButton.className = "chat-menu-reaction";
                reactionButton.textContent = emoji;
                reactionButton.disabled = !canReactInStaffRoom();
                reactionButton.addEventListener("click", async function () {
                    const { data: existing } = await supabaseClient.from("chat_message_reactions")
                        .select("id").eq("message_id",item.id).eq("user_id",currentUser.id).eq("emoji",emoji).maybeSingle();
                    const result = existing
                        ? await supabaseClient.from("chat_message_reactions").delete().eq("id",existing.id)
                        : await supabaseClient.from("chat_message_reactions").insert({message_id:item.id,user_id:currentUser.id,emoji});
                    if (result.error) { console.warn("Не удалось изменить реакцию:",result.error); return; }
                    closeMessageActionMenu();
                    await loadChatMessages(currentChatRoomId);
                });
                reactionPicker.appendChild(reactionButton);
            });
            menu.appendChild(reactionPicker);
        }
        const heading = document.createElement("div");
        heading.className = "chat-message-menu-heading";
        heading.textContent = "Действия с сообщением";
        menu.appendChild(heading);

        const addAction = function (label, handler, icon) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "chat-message-menu-item";
            const symbol = document.createElement("span");
            symbol.className = "chat-message-menu-icon";
            symbol.textContent = icon;
            const text = document.createElement("span");
            text.textContent = label;
            button.append(symbol, text);
            button.addEventListener("click", async function () {
                closeMessageActionMenu();
                await handler();
            });
            menu.appendChild(button);
        };

        addAction("Ответить", function () {
            setChatReply(item, senderName);
        }, "↩");
        addAction("Скопировать", function () {
            return copyChatMessage(item);
        }, "▢");
        if (canPinInStaffRoom()) {
            addAction(item.pinned_at ? "Открепить сообщение" : "Закрепить сообщение", async function () {
                const { error } = await supabaseClient.rpc("toggle_staff_chat_pin",{p_message_id:item.id});
                if (error) { console.error(error); alert("Не удалось изменить закрепление сообщения."); return; }
                await loadChatMessages(currentChatRoomId);
            }, "⌖");
        }

        if (item.sender_id === currentUser.id) {
            addAction("Изменить", async function () {
                const revised = window.prompt("Изменить сообщение:", item.body);
                if (revised === null) return;
                const nextBody = revised.trim();
                if (!nextBody || nextBody === item.body) return;
                const { error } = await supabaseClient
                    .from("chat_messages")
                    .update({ body: nextBody, edited_at: new Date().toISOString() })
                    .eq("id", item.id);
                if (error) {
                    console.error("Ошибка изменения сообщения:", error);
                    alert("Не удалось изменить сообщение.");
                    return;
                }
                await loadChatMessages(currentChatRoomId);
            }, "✎");
        }

        if (item.sender_id === currentUser.id || ["owner", "admin"].includes(currentRole)) {
            addAction("Удалить", async function () {
                if (!window.confirm("Удалить это сообщение у всех участников?")) return;
                const { error } = await supabaseClient
                    .from("chat_messages")
                    .delete()
                    .eq("id", item.id);
                if (error) {
                    console.error("Ошибка удаления сообщения:", error);
                    alert("Не удалось удалить сообщение.");
                    return;
                }
                await loadChatMessages(currentChatRoomId);
            }, "⌫");
        }

        overlay.appendChild(menu);
        overlay.addEventListener("click", function (event) {
            if (event.target === overlay) closeMessageActionMenu();
        });
        messageActionMenu = overlay;
        document.body.appendChild(overlay);
    }

    async function loadChatMessages(roomId) {
        if (!chatMessages || !roomId) return;
        const requestVersion = ++chatMessageLoadVersion;
        const isLatestRequest = () => requestVersion === chatMessageLoadVersion && currentChatRoomId === roomId;
        const { data, error } = await supabaseClient.from("chat_messages")
            .select("id, room_id, sender_id, body, reply_to, created_at, edited_at, deleted_at, pinned_at")
            .eq("room_id",roomId).is("deleted_at",null).order("created_at",{ascending:true}).limit(100);
        if (!isLatestRequest()) return;
        if (error) {
            console.error("Ошибка загрузки сообщений:",error);
            const message = document.createElement("p"); message.className = "chat-empty-state"; message.textContent = "Не удалось загрузить сообщения."; chatMessages.replaceChildren(message); return;
        }
        if (!data || !data.length) {
            const empty = document.createElement("p"); empty.className = "chat-empty-state"; empty.textContent = "Здесь пока тихо. Напиши первое сообщение."; chatMessages.replaceChildren(empty);
            await appendStorySessionEvents(roomId);
            chatMessages.scrollTop = chatMessages.scrollHeight;
            return;
        }
        const senderIds = [...new Set(data.map(item => item.sender_id))];
        const [profilesResult,membersResult,reactionsResult] = await Promise.all([
            supabaseClient.from("profiles").select("id, username, pseudonym").in("id",senderIds),
            supabaseClient.from("chat_members").select("user_id, member_role, custom_tag").eq("room_id",roomId).eq("is_active",true),
            supabaseClient.from("chat_message_reactions").select("id, message_id, user_id, emoji").in("message_id",data.map(item => item.id))
        ]);
        if (profilesResult.error) console.warn(profilesResult.error);
        if (membersResult.error) console.warn(membersResult.error);
        if (reactionsResult.error) console.warn(reactionsResult.error);
        if (!isLatestRequest()) return;
        let pinnedBanner = document.getElementById("chat-pinned-banner");
        if (!pinnedBanner) {
            pinnedBanner = document.createElement("button");
            pinnedBanner.id = "chat-pinned-banner";
            pinnedBanner.type = "button";
            pinnedBanner.className = "chat-pinned-banner";
            chatMessages.parentNode.insertBefore(pinnedBanner,chatMessages);
        }
        const { data: pinnedRows, error: pinnedError } = await supabaseClient.from("chat_messages")
            .select("id,body,sender_id").eq("room_id",roomId).is("deleted_at",null)
            .not("pinned_at","is",null).order("pinned_at",{ascending:false}).limit(1);
        if (!isLatestRequest()) return;
        if (pinnedError) console.warn("Не удалось загрузить закреплённое сообщение:",pinnedError);
        const topPinned = pinnedRows && pinnedRows[0];
        if (topPinned) {
            pinnedBanner.style.display = "flex";
            pinnedBanner.textContent = "";
            const mark = document.createElement("span"); mark.textContent = "📌";
            const details = document.createElement("span"); details.className = "chat-pinned-banner-details";
            const title = document.createElement("strong"); title.textContent = "Закреплённое сообщение";
            const snippet = document.createElement("small"); snippet.textContent = getChatMessagePreview(topPinned.body) || "Медиа-сообщение";
            details.append(title,snippet); pinnedBanner.append(mark,details);
            pinnedBanner.onclick = function() {
                const target = chatMessages.querySelector('[data-message-id="' + topPinned.id + '"]');
                if (target) {
                    target.scrollIntoView({behavior:"smooth",block:"center"});
                    target.classList.add("chat-message-highlight");
                    setTimeout(() => target.classList.remove("chat-message-highlight"),1400);
                }
            };
        } else {
            pinnedBanner.style.display = "none";
            pinnedBanner.onclick = null;
        }
        const names = new Map((profilesResult.data || []).map(profile => [profile.id,profile.username || profile.pseudonym || "Участник"]));
        const memberMap = new Map((membersResult.data || []).map(member => [member.user_id,member]));
        const messagesById = new Map(data.map(item => [item.id,item]));
        const reactions = reactionsResult.data || [];
        if (!isLatestRequest()) return;
        chatMessages.replaceChildren();
        data.forEach(item => {
            const own = item.sender_id === currentUser.id;
            const senderName = names.get(item.sender_id) || (own ? "Вы" : "Участник");
            const member = memberMap.get(item.sender_id);
            const wrapper = document.createElement("div"); wrapper.className = "chat-message-row" + (own ? " own" : "");
            const bubble = document.createElement("div"); bubble.className = "chat-message-bubble";
            if (!item.deleted_at) bubble.classList.add("chat-message-longpress");
            const senderLine = document.createElement("div"); senderLine.className = "chat-message-sender-line";
            const sender = document.createElement("strong"); sender.className = "chat-message-sender"; sender.textContent = senderName; senderLine.appendChild(sender);
            if (isStaffAdminRoom() && member) {
                const isOwner = member.member_role === "owner"; const isAdmin = member.member_role === "admin";
                const badgeText = member.custom_tag || (isOwner ? "Владелец" : isAdmin ? "Администратор" : "");
                if (badgeText) {
                    const badge = document.createElement("span"); badge.className = "chat-message-role-badge " + (isOwner ? "owner" : isAdmin ? "admin" : "");
                    badge.textContent = badgeText; senderLine.appendChild(badge);
                }
            }
            // Own messages are self-evident; show author identity only to other participants.
            if (!own) bubble.appendChild(senderLine);
            if (item.pinned_at) {
                const pinned = document.createElement("div"); pinned.className = "chat-message-pinned"; pinned.textContent = "⌖ Закреплённое сообщение"; bubble.appendChild(pinned);
            }
            if (item.reply_to) {
                const replied = messagesById.get(item.reply_to);
                const quote = document.createElement("div"); quote.className = "chat-message-quote";
                const quoteName = document.createElement("strong"); quoteName.textContent = replied ? (names.get(replied.sender_id) || "Участник") : "Ответ на сообщение";
                const quoteText = document.createElement("span"); quoteText.textContent = !replied || replied.deleted_at ? "Сообщение удалено" : getChatMessagePreview(replied.body);
                quote.append(quoteName,quoteText);
                if (replied) quote.addEventListener("click",function () {
                    const target = chatMessages.querySelector('[data-message-id="' + item.reply_to + '"]');
                    if (target) { target.scrollIntoView({behavior:"smooth",block:"center"}); target.classList.add("chat-message-highlight"); setTimeout(() => target.classList.remove("chat-message-highlight"),1200); }
                });
                bubble.appendChild(quote);
            }
            if (!renderChatMediaMessage(item.body,bubble)) {
                const body = document.createElement("p"); body.textContent = item.body; bubble.appendChild(body);
            }
            const footer = document.createElement("div"); footer.className = "chat-message-footer";
            const messageReactions = reactions.filter(reaction => reaction.message_id === item.id);
            if (messageReactions.length) {
                const bar = document.createElement("div"); bar.className = "chat-message-reactions";
                const counts = new Map();
                messageReactions.forEach(reaction => {
                    const value = counts.get(reaction.emoji) || {count:0,mine:false}; value.count += 1;
                    if (reaction.user_id === currentUser.id) value.mine = true; counts.set(reaction.emoji,value);
                });
                counts.forEach((value,emoji) => {
                    const chip = document.createElement("button"); chip.type = "button";
                    chip.className = "chat-message-reaction" + (value.mine ? " mine" : "");
                    chip.textContent = emoji + " " + value.count; chip.disabled = (currentChatRoomType === "session" && currentRole === "owner") || !canReactInStaffRoom();
                    chip.addEventListener("click",async function () {
                        const mine = messageReactions.find(reaction => reaction.emoji === emoji && reaction.user_id === currentUser.id);
                        const result = mine
                            ? await supabaseClient.from("chat_message_reactions").delete().eq("id",mine.id)
                            : await supabaseClient.from("chat_message_reactions").insert({message_id:item.id,user_id:currentUser.id,emoji});
                        if (result.error) { console.warn("Не удалось изменить реакцию:",result.error); return; }
                        loadChatMessages(roomId);
                    });
                    bar.appendChild(chip);
                });
                footer.appendChild(bar);
            }
            const time = document.createElement("time"); time.className = "chat-message-time";
            time.textContent = new Date(item.created_at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
            if (item.edited_at && !item.deleted_at) time.textContent += " · изменено";
            footer.appendChild(time);
            bubble.appendChild(footer);
            wrapper.dataset.messageId = item.id;
            wrapper.dataset.createdAt = item.created_at;
            if (!item.deleted_at) {
                let touchStartX = null, touchStartY = null, swipeHandled = false;
                bubble.addEventListener("pointerdown",function(event) {
                    if (event.pointerType === "mouse" && event.button !== 0) return;
                    touchStartX = event.clientX; touchStartY = event.clientY; swipeHandled = false;
                });
                bubble.addEventListener("pointerup",function(event) {
                    if (touchStartX === null) return;
                    const dx = event.clientX - touchStartX, dy = event.clientY - touchStartY;
                    if (dx < -55 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                        swipeHandled = true; setChatReply(item,senderName);
                        bubble.classList.add("chat-message-swipe-reply");
                        setTimeout(() => bubble.classList.remove("chat-message-swipe-reply"),220);
                    }
                    touchStartX = null; touchStartY = null;
                });
                bubble.addEventListener("pointercancel",function(){ touchStartX = null; touchStartY = null; });
                bubble.addEventListener("click",function(event) {
                    if (swipeHandled) { event.preventDefault(); event.stopPropagation(); swipeHandled = false; return; }
                    openMessageActionMenu(item,senderName);
                });
            }
            wrapper.appendChild(bubble); chatMessages.appendChild(wrapper);
        });
        await appendStorySessionEvents(roomId);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    async function appendStorySessionEvents(roomId) {
        if (!chatMessages || currentChatRoomId !== roomId || currentChatRoomType !== "session") return;
        const { data: session } = await supabaseClient.from("story_sessions").select("id").eq("room_id",roomId).maybeSingle();
        if (!session?.id) return;
        let delivered = 0;
        if (currentChatRoom?.is_archived !== true && !storyPlaybackInFlight.has(roomId)) {
            storyPlaybackInFlight.add(roomId);
            try {
                const result = await supabaseClient.functions.invoke("story-engine",{body:{action:"start",session_id:session.id}});
                if (result.error || result.data?.error) console.warn("Story playback:",result.data?.error || result.error);
                delivered = Number(result.data?.delivered || 0);
            } finally { storyPlaybackInFlight.delete(roomId); }
        }
        const { data: events, error } = await supabaseClient.from("story_session_events")
            .select("id,event_type,content,metadata,created_at")
            .eq("session_id",session.id).in("event_type",["character_message","author_narration","story_started"])
            .order("created_at",{ascending:true}).order("id",{ascending:true}).limit(180);
        if (error || currentChatRoomId !== roomId) return;
        if (events && events.length) chatMessages.querySelectorAll(".chat-empty-state").forEach(node=>node.remove());
        chatMessages.querySelectorAll(".story-character-message,.story-author-message,.story-start-divider").forEach(node=>node.remove());
        (events||[]).forEach((item,index)=>{
            if (item.event_type === "story_started") {
                const divider=document.createElement("div"); divider.className="story-start-divider";
                const label=document.createElement("span"); label.textContent="Твоя история начинается";
                divider.appendChild(label); divider.dataset.createdAt=item.created_at; chatMessages.appendChild(divider); return;
            }
            const author=item.event_type==="author_narration";
            const row=document.createElement("div");
            row.className="chat-message-row "+(author?"story-author-message":"story-character-message");
            row.dataset.messageId="story-event-"+item.id; row.dataset.createdAt=item.created_at;
            row.style.animationDelay=Math.max(0,Math.min((new Date(item.created_at).getTime()-Date.now())/1000,8))+"s";
            if(!author) {
                const avatarUrl=String(item.metadata?.character_avatar_url||"");
                if(avatarUrl.startsWith("https://") || avatarUrl.startsWith("http://")) {
                    const avatar=document.createElement("img"); avatar.className="story-character-avatar"; avatar.src=avatarUrl; avatar.alt=""; avatar.loading="lazy"; row.appendChild(avatar);
                } else {
                    const avatar=document.createElement("span"); avatar.className="story-character-avatar story-character-avatar-fallback";
                    avatar.textContent=String(item.metadata?.character_name||"•").trim().slice(0,1).toUpperCase(); row.appendChild(avatar);
                }
            }
            const bubble=document.createElement("div"); bubble.className=author?"story-author-panel":"chat-message-bubble";
            if(!author) {
                const head=document.createElement("div"); head.className="chat-message-sender-line";
                const name=document.createElement("strong"); name.className="chat-message-sender"; name.textContent=item.metadata?.character_name||"Персонаж";
                head.appendChild(name); bubble.appendChild(head);
            }
            if(item.content) { const p=document.createElement("p"); p.textContent=item.content; bubble.appendChild(p); }
            const footer=document.createElement("div"); footer.className="story-event-footer";
            const voice=document.createElement("button"); voice.type="button"; voice.className="story-voice-button"; voice.textContent="◖ Озвучить сообщение"; voice.disabled=true;
            voice.title="Озвучивание с индивидуальными голосами подключается отдельным этапом";
            footer.appendChild(voice);
            const time=document.createElement("time"); time.className="chat-message-time";
            time.textContent=new Date(item.created_at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
            footer.appendChild(time); bubble.appendChild(footer); row.appendChild(bubble); chatMessages.appendChild(row);
        });
        const rows=[...chatMessages.querySelectorAll(".chat-message-row[data-created-at],.story-start-divider[data-created-at]")].sort((a,b)=>new Date(a.dataset.createdAt)-new Date(b.dataset.createdAt));
        rows.forEach(row=>chatMessages.appendChild(row));
        chatMessages.scrollTop=chatMessages.scrollHeight;
        if(delivered>0) {
            const sendButton=document.querySelector("#chat-compose-form button[type=submit]");
            if(chatMessageInput) chatMessageInput.disabled=true;
            if(sendButton) sendButton.disabled=true;
            await new Promise(resolve=>setTimeout(resolve,Math.min(900+delivered*420,14000)));
            if(currentChatRoomId===roomId) { if(chatMessageInput) chatMessageInput.disabled=false; if(sendButton) sendButton.disabled=false; }
        }
    }

        function subscribeToChat(roomId) {
        stopChatRealtime();
        chatRealtimeChannel = supabaseClient
            .channel("chat-" + roomId)
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "chat_messages",
                filter: "room_id=eq." + roomId
            }, function () {
                if (currentChatRoomId === roomId) loadChatMessages(roomId);
            })
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "chat_message_reactions"
            }, function () {
                if (currentChatRoomId === roomId) loadChatMessages(roomId);
            })
            .on("postgres_changes", {
                event: "INSERT",
                schema: "public",
                table: "story_session_events"
            }, function () {
                if (currentChatRoomId === roomId && currentChatRoomType === "session") loadChatMessages(roomId);
            })
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "chat_members",
                filter: "room_id=eq." + roomId
            }, async function () {
                if (currentChatRoomId !== roomId) return;
                await loadCurrentChatMembership(roomId);
                loadChatMessages(roomId);
                updateChatRoomMemberCount(roomId);
                const groupModal = document.getElementById("chat-group-info-modal");
                if (groupModal && groupModal.style.display === "flex") loadChatMembers();
            })
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "chat_room_permissions",
                filter: "room_id=eq." + roomId
            }, async function () {
                if (currentChatRoomId !== roomId) return;
                await loadCurrentChatMembership(roomId);
                loadChatMessages(roomId);
            })
            .on("postgres_changes", {
                event: "UPDATE",
                schema: "public",
                table: "chat_rooms",
                filter: "id=eq." + roomId
            }, async function () {
                if (currentChatRoomId !== roomId) return;
                const { data: updatedRoom, error } = await supabaseClient
                    .from("chat_rooms")
                    .select("id, room_type, title, avatar_path, wallpaper_path")
                    .eq("id", roomId)
                    .maybeSingle();
                if (!error && updatedRoom) {
                    currentChatRoom = updatedRoom;
                    await applyChatRoomAppearance(updatedRoom);
                }
            })
            .subscribe();
    }

    const chatMediaUrlCache = new Map();

    function getCachedChatMediaUrl(path) {
        if (!path) return null;
        try {
            const cached = JSON.parse(localStorage.getItem("vish_chat_media:" + path) || "null");
            if (cached?.url && cached.expiresAt > Date.now() + 60000) return cached.url;
        } catch (_) {}
        return null;
    }

    async function getChatMediaUrl(path) {
        if (!path) return null;
        const cachedUrl = getCachedChatMediaUrl(path);
        if (cachedUrl) {
            chatMediaUrlCache.set(path, Promise.resolve(cachedUrl));
            return cachedUrl;
        }
        if (chatMediaUrlCache.has(path)) return chatMediaUrlCache.get(path);
        const expiresAt = Date.now() + 23 * 60 * 60 * 1000;
        const request = supabaseClient.storage.from("chat-media")
            .createSignedUrl(path, 24 * 60 * 60)
            .then(({data,error}) => {
                if (error) throw error;
                const url = data?.signedUrl || null;
                if (url) { try { localStorage.setItem("vish_chat_media:" + path, JSON.stringify({url,expiresAt})); } catch (_) {} }
                return url;
            });
        chatMediaUrlCache.set(path, request);
        try {
            const url = await request;
            if (!url) chatMediaUrlCache.delete(path);
            return url;
        } catch (error) {
            chatMediaUrlCache.delete(path);
            console.warn("Не удалось открыть фото чата:", error.message);
            return null;
        }
    }

    async function preloadChatRoomAvatars() {
        try {
            const { data: rooms, error } = await supabaseClient
                .from("chat_rooms")
                .select("avatar_path")
                .eq("is_archived", false);
            if (error) throw error;
            const paths = [...new Set((rooms || []).map(room => room.avatar_path).filter(Boolean))];
            await Promise.all(paths.map(async path => {
                const url = await getChatMediaUrl(path);
                if (!url) return;
                try {
                    const image = new Image();
                    image.src = url;
                    if (image.decode) await image.decode();
                    else await new Promise(resolve => { image.onload = resolve; image.onerror = resolve; });
                } catch (_) {}
            }));
        } catch (error) {
            console.warn("Не удалось заранее подготовить аватары чатов:", error);
        }
    }

    async function applyChatRoomAppearance(room) {
        const avatar = document.getElementById("chat-room-avatar");
        const messages = document.getElementById("chat-messages");
        const cachedAvatar = getCachedChatMediaUrl(room.avatar_path);
        const cachedWallpaper = getCachedChatMediaUrl(room.wallpaper_path);
        if (avatar) {
            avatar.textContent = cachedAvatar ? "" : (room.room_type === "actors" ? "✦" : "◎");
            avatar.style.backgroundImage = cachedAvatar ? "url('" + cachedAvatar + "')" : "";
            avatar.classList.toggle("has-image", Boolean(cachedAvatar));
        }
        if (messages && cachedWallpaper) messages.style.backgroundImage = "linear-gradient(rgba(16,14,18,.14), rgba(16,14,18,.14)), url('" + cachedWallpaper + "')";
        const [avatarUrl,wallpaperUrl] = await Promise.all([getChatMediaUrl(room.avatar_path),getChatMediaUrl(room.wallpaper_path)]);
        if (avatar && avatarUrl) {
            avatar.textContent = "";
            avatar.style.backgroundImage = "url('" + avatarUrl + "')";
            avatar.classList.add("has-image");
        }
        if (messages) messages.style.backgroundImage = wallpaperUrl ? "linear-gradient(rgba(16,14,18,.14), rgba(16,14,18,.14)), url('" + wallpaperUrl + "')" : "";
    }

    function hasPendingGroupChanges() {
        return pendingGroupChanges.title !== null ||
            pendingGroupChanges.avatarFile !== null ||
            pendingGroupChanges.wallpaperFile !== null ||
            pendingGroupChanges.removeAvatar ||
            pendingGroupChanges.removeWallpaper;
    }

    function refreshGroupPendingUI() {
        const actions = document.getElementById("chat-group-edit-actions");
        const note = document.getElementById("chat-group-pending-note");
        const dirty = hasPendingGroupChanges();
        if (actions) actions.style.display = dirty ? "flex" : "none";
        if (note) note.classList.toggle("is-visible", dirty);
    }

    function resetPendingGroupChanges() {
        pendingGroupChanges = { title: null, avatarFile: null, wallpaperFile: null, removeAvatar: false, removeWallpaper: false };
        const input = document.getElementById("chat-room-rename-input");
        if (input && currentChatRoom) input.value = currentChatRoom.title || "";
        const avatarInput = document.getElementById("chat-avatar-file");
        const wallpaperInput = document.getElementById("chat-wallpaper-file");
        if (avatarInput) avatarInput.value = "";
        if (wallpaperInput) wallpaperInput.value = "";
        refreshGroupPendingUI();
    }

    function stageChatRoomImage(kind, file) {
        if (!currentChatRoom || !currentChatRoomId || !["owner", "admin"].includes(currentRole) || !file) return;
        if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
            alert("Подойдут изображения JPG, PNG, WEBP или GIF.");
            return;
        }
        if (file.size > 8 * 1024 * 1024) {
            alert("Размер изображения не должен превышать 8 МБ.");
            return;
        }
        if (kind === "avatar") {
            pendingGroupChanges.avatarFile = file;
            pendingGroupChanges.removeAvatar = false;
        } else {
            pendingGroupChanges.wallpaperFile = file;
            pendingGroupChanges.removeWallpaper = false;
        }
        refreshGroupPendingUI();
    }

    async function savePendingGroupChanges() {
        if (!currentChatRoom || !currentChatRoomId || !canEditStaffGroupProfile()) return;
        const saveButton = document.getElementById("chat-group-save-changes");
        const cancelButton = document.getElementById("chat-group-cancel-changes");
        if (saveButton) { saveButton.disabled = true; saveButton.textContent = "Сохраняем…"; }
        if (cancelButton) cancelButton.disabled = true;

        const oldPaths = [];
        const uploadedPaths = [];
        const updates = {};
        const newTitle = pendingGroupChanges.title;
        if (newTitle !== null) updates.title = newTitle;

        try {
            for (const kind of ["avatar", "wallpaper"]) {
                const file = kind === "avatar" ? pendingGroupChanges.avatarFile : pendingGroupChanges.wallpaperFile;
                const remove = kind === "avatar" ? pendingGroupChanges.removeAvatar : pendingGroupChanges.removeWallpaper;
                const column = kind === "avatar" ? "avatar_path" : "wallpaper_path";
                if (file) {
                    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
                    const path = currentChatRoomId + "/" + kind + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + extension;
                    const { error } = await supabaseClient.storage.from("chat-media").upload(path, file, { contentType: file.type, upsert: false });
                    if (error) throw error;
                    uploadedPaths.push(path);
                    updates[column] = path;
                    if (currentChatRoom[column]) oldPaths.push(currentChatRoom[column]);
                } else if (remove) {
                    updates[column] = null;
                    if (currentChatRoom[column]) oldPaths.push(currentChatRoom[column]);
                }
            }

            if (Object.keys(updates).length) {
                const { data: updated, error } = await supabaseClient
                    .from("chat_rooms")
                    .update(updates)
                    .eq("id", currentChatRoomId)
                    .select("id, title, avatar_path, wallpaper_path")
                    .maybeSingle();
                if (error || !updated) throw error || new Error("Изменения не были сохранены.");
                Object.assign(currentChatRoom, updated);
            }

            await applyChatRoomAppearance(currentChatRoom);
            const removeAvatar = document.getElementById("chat-remove-avatar");
            const removeWallpaper = document.getElementById("chat-remove-wallpaper");
            if (removeAvatar) removeAvatar.style.display = currentChatRoom.avatar_path ? "block" : "none";
            if (removeWallpaper) removeWallpaper.style.display = !ownerSessionView && currentChatRoom.wallpaper_path ? "block" : "none";
            const headerTitle = document.getElementById("chat-room-title");
            const infoTitle = document.getElementById("chat-group-info-title");
            if (headerTitle) headerTitle.textContent = currentChatRoom.title || "Чат";
            if (infoTitle) infoTitle.textContent = currentChatRoom.title || "Информация о группе";

            if (oldPaths.length) {
                const { error: cleanupError } = await supabaseClient.storage.from("chat-media").remove(oldPaths);
                if (cleanupError) console.warn("Не удалось удалить старые файлы оформления:", cleanupError);
            }
            await loadChatRooms();
            resetPendingGroupChanges();
            const modal = document.getElementById("chat-group-info-modal");
            if (modal) modal.style.display = "none";
        } catch (error) {
            console.error("Не удалось сохранить изменения группы:", error);
            if (uploadedPaths.length) await supabaseClient.storage.from("chat-media").remove(uploadedPaths);
            alert("Не удалось сохранить изменения. Проверь подключение и попробуй ещё раз.");
        } finally {
            if (saveButton) { saveButton.disabled = false; saveButton.textContent = "Сохранить"; }
            if (cancelButton) cancelButton.disabled = false;
        }
    }

    async function updateChatRoomMemberCount(roomId) {
        const subtitle = document.getElementById("chat-room-subtitle");
        const heading = document.getElementById("chat-group-members-heading");
        if (currentChatRoomType === "session") {
            if (subtitle) subtitle.textContent = "";
            if (heading) heading.textContent = "Участники";
            return;
        }
        if (!canSeeChatMembers()) {
            if (subtitle) subtitle.textContent = "Групповой чат";
            if (heading) heading.textContent = "Участники";
            return;
        }
        const { count, error } = await supabaseClient
            .from("chat_members")
            .select("id", { count: "exact", head: true })
            .eq("room_id", roomId)
            .eq("is_active", true);
        if (error) {
            console.warn("Не удалось получить количество участников:", error);
            if (subtitle) subtitle.textContent = "Групповой чат";
            return;
        }
        const total = Number(count || 0);
        if (subtitle) subtitle.textContent = total + " " + (total === 1 ? "участник" : total >= 2 && total <= 4 ? "участника" : "участников");
        if (heading) heading.textContent = "Участники (" + total + ")";
    }

    function isStaffAdminRoom() {
        return currentChatRoomType === "staff_admin" || currentChatRoom?.room_type === "staff_admin";
    }
    function isStaffOwner() { return isStaffAdminRoom() && Boolean(currentChatMember && currentChatMember.member_role === "owner"); }
    function isStaffAdmin() { return Boolean(currentChatMember && currentChatMember.member_role === "admin"); }
    function staffHasProtection() {
        return isStaffOwner() || (isStaffAdmin() && currentChatMember.admin_protection === true);
    }
    function canManageStaffPermission(permission) {
        if (!isStaffAdminRoom()) return ["owner", "admin"].includes(currentRole);
        if (isStaffOwner()) return true;
        return isStaffAdmin() && Boolean(currentChatMember.admin_permissions?.[permission]);
    }
    function canEditStaffGroupProfile() {
        return Boolean(currentUser && ["owner", "admin"].includes(currentRole));
    }
    function canSeeChatMembers() {
        if (["owner", "admin"].includes(currentRole)) return true;
        return currentRole === "actor" && currentChatRoomType === "actors";
    }
    function canAddStaffMembers() {
        if (currentChatRoomType === "actors" || currentChatRoom?.room_type === "actors") {
            return currentRole === "owner";
        }
        return isStaffAdminRoom() && canManageStaffPermission("add_members");
    }
    function canRemoveStaffMembers() {
        return isStaffAdminRoom() && canManageStaffPermission("remove_members");
    }
    function canSendStaffText() {
        return !isStaffAdminRoom() || staffHasProtection() || currentChatPermissions.send_text !== false;
    }
    function canReactInStaffRoom() {
        return !isStaffAdminRoom() || staffHasProtection() || currentChatPermissions.reactions_enabled !== false;
    }
    function canPinInStaffRoom() {
        return !isStaffAdminRoom() || staffHasProtection() || currentChatPermissions.pin_messages !== false;
    }

    async function loadCurrentChatMembership(roomId) {
        currentChatMember = null;
        currentChatPermissions = {
            send_text: true, media_photo_video: true, media_voice: true,
            media_video_note: true, media_music: true, media_files: true,
            pin_messages: true, reactions_enabled: true,
            allowed_reactions: ["❤️", "😂", "😡", "😢", "👍", "🔥"]
        };
        if (!currentUser || !roomId) return;
        const { data: member, error: memberError } = await supabaseClient
            .from("chat_members")
            .select("user_id, member_role, custom_tag, admin_permissions, admin_protection")
            .eq("room_id", roomId).eq("user_id", currentUser.id).eq("is_active", true).maybeSingle();
        if (memberError) console.warn("Не удалось загрузить права участника чата:", memberError);
        currentChatMember = member || null;
        if (currentChatRoomType === "staff_admin") {
            const { data: permissions, error } = await supabaseClient
                .from("chat_room_permissions")
                .select("send_text, media_photo_video, media_voice, media_video_note, media_music, media_files, pin_messages, reactions_enabled, allowed_reactions")
                .eq("room_id", roomId).maybeSingle();
            if (error && error.code !== "PGRST116") console.warn("Не удалось загрузить разрешения группы:", error);
            if (permissions) currentChatPermissions = { ...currentChatPermissions, ...permissions };
        }
    }

    function showChatGroupSubview(title, description, contentHtml) {
        const main = document.getElementById("chat-group-main-content");
        const subview = document.getElementById("chat-group-subview");
        const content = document.getElementById("chat-subview-content");
        if (!main || !subview || !content) return;
        main.style.display = "none";
        subview.style.display = "block";
        content.innerHTML = (title ? '<h2 class="chat-subview-title">' + title + '</h2>' : '') +
            (description ? '<p class="chat-subview-description">' + description + '</p>' : '') + (contentHtml || "");
    }
    function returnToChatGroupMain() {
        const main = document.getElementById("chat-group-main-content");
        const subview = document.getElementById("chat-group-subview");
        if (main) main.style.display = "block";
        if (subview) subview.style.display = "none";
        const content = document.getElementById("chat-subview-content");
        if (content) content.textContent = "";
        loadChatMembers();
    }
    function appendSettingsToggle(container, label, key, value, onChange) {
        const row = document.createElement("div");
        row.className = "chat-settings-row";
        const text = document.createElement("label");
        text.textContent = label;
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = Boolean(value);
        input.addEventListener("change", function () { onChange(key, input.checked); });
        row.append(text, input);
        container.appendChild(row);
        return input;
    }

    async function renderParticipantPermissions() {
        if (!isStaffOwner()) return;
        const defaults = { ...currentChatPermissions };
        const contentHtml = '<div class="chat-settings-card" id="staff-permissions-card">' +
            '<div id="staff-permission-toggles"></div><div class="chat-settings-divider"></div>' +
            '<button type="button" class="chat-accordion-trigger" id="staff-media-accordion"><span>Отправка медиа</span><span id="staff-media-chevron">⌄</span></button>' +
            '<div class="chat-media-permissions" id="staff-media-permissions"></div><div class="chat-settings-divider"></div>' +
            '<div id="staff-pin-toggle"></div><div class="chat-settings-divider"></div><div id="staff-reactions-toggle"></div>' +
            '<div class="chat-settings-section-label">Доступные реакции</div><div class="chat-reaction-choices" id="staff-reaction-choices"></div></div>' +
            '<button type="button" class="chat-primary-action" id="staff-save-permissions">Сохранить разрешения</button>';
        showChatGroupSubview("Разрешения участников", "Правила действуют на всех участников, включая администраторов. Владелец всегда имеет иммунитет.", contentHtml);
        const values = { ...defaults, allowed_reactions: [...(defaults.allowed_reactions || [])] };
        appendSettingsToggle(document.getElementById("staff-permission-toggles"), "Отправка текстовых сообщений", "send_text", values.send_text, (key, val) => values[key] = val);
        const media = document.getElementById("staff-media-permissions");
        [["Фото и видео","media_photo_video"],["Аудиосообщения","media_voice"],["Видеосообщения","media_video_note"],["Музыка","media_music"],["Файлы","media_files"]]
            .forEach(([label,key]) => appendSettingsToggle(media, label, key, values[key], (name,val) => values[name] = val));
        document.getElementById("staff-media-accordion").addEventListener("click", function () {
            media.classList.toggle("open");
            document.getElementById("staff-media-chevron").textContent = media.classList.contains("open") ? "⌃" : "⌄";
        });
        appendSettingsToggle(document.getElementById("staff-pin-toggle"), "Закрепление сообщений", "pin_messages", values.pin_messages, (key,val) => values[key] = val);
        appendSettingsToggle(document.getElementById("staff-reactions-toggle"), "Реакции на сообщения", "reactions_enabled", values.reactions_enabled, (key,val) => values[key] = val);
        const choices = document.getElementById("staff-reaction-choices");
        ["❤️","😂","😡","😢","👍","🔥"].forEach(emoji => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "chat-reaction-choice" + (values.allowed_reactions.includes(emoji) ? " selected" : "");
            button.textContent = emoji;
            button.addEventListener("click", function () {
                if (values.allowed_reactions.includes(emoji)) {
                    values.allowed_reactions = values.allowed_reactions.filter(item => item !== emoji);
                    button.classList.remove("selected");
                } else {
                    values.allowed_reactions.push(emoji);
                    button.classList.add("selected");
                }
            });
            choices.appendChild(button);
        });
        document.getElementById("staff-save-permissions").addEventListener("click", async function () {
            const button = this;
            button.disabled = true; button.textContent = "Сохраняем…";
            const { error } = await supabaseClient.rpc("save_staff_chat_permissions", { p_room_id: currentChatRoomId, p_settings: values });
            button.disabled = false; button.textContent = "Сохранить разрешения";
            if (error) { console.error(error); alert("Не удалось сохранить разрешения. Попробуй ещё раз."); return; }
            currentChatPermissions = { ...values };
            alert("Разрешения группы сохранены.");
            returnToChatGroupMain();
        });
    }

    async function loadStaffRoster() {
        const { data: members, error } = await supabaseClient.from("chat_members")
            .select("user_id, member_role, joined_at, custom_tag, admin_permissions, admin_protection")
            .eq("room_id", currentChatRoomId).eq("is_active", true).order("joined_at", { ascending: true });
        if (error) throw error;
        const ids = (members || []).map(item => item.user_id);
        let profiles = [];
        if (ids.length) {
            const result = await supabaseClient.from("profiles")
                .select("id, username, pseudonym, avatar_url").in("id", ids);
            if (result.error) throw result.error;
            profiles = result.data || [];
        }
        const byId = new Map(profiles.map(profile => [profile.id, profile]));
        staffMembersCache = (members || []).map(member => ({ ...member, profile: byId.get(member.user_id) || { id: member.user_id, username: "Участник" } }));
        return staffMembersCache;
    }
    function createStaffPersonButton(member, badgeText, badgeClass, handler) {
        const button = document.createElement("button");
        button.type = "button"; button.className = "chat-admin-person";
        const avatar = document.createElement("span"); avatar.className = "chat-member-avatar";
        if (member.profile?.avatar_url) avatar.style.backgroundImage = "url('" + member.profile.avatar_url + "')";
        else avatar.textContent = (member.profile?.username || "У").slice(0,1).toUpperCase();
        const details = document.createElement("span"); details.className = "chat-admin-person-details";
        const name = document.createElement("strong"); name.textContent = member.profile?.username || member.profile?.pseudonym || "Участник";
        const badge = document.createElement("span"); badge.className = "chat-role-tag " + (badgeClass || ""); badge.textContent = badgeText;
        details.append(name,badge);
        const arrow = document.createElement("span"); arrow.textContent = "›";
        button.append(avatar,details,arrow);
        if (handler) button.addEventListener("click",handler);
        return button;
    }

    async function renderAdministration() {
        if (!currentChatRoomId || !isStaffAdminRoom()) return;
        await loadCurrentChatMembership(currentChatRoomId);
        if (!isStaffOwner()) return;
        showChatGroupSubview("Администрация", "Управление администраторами и их индивидуальными полномочиями.", '<div id="staff-admin-list"></div><button type="button" class="chat-primary-action" id="staff-add-admin">＋ Добавить администратора</button>');
        const list = document.getElementById("staff-admin-list");
        list.innerHTML = '<p class="chat-empty-note">Загружаем администрацию…</p>';
        try {
            const members = await loadStaffRoster();
            list.textContent = "";
            const owner = members.find(item => item.member_role === "owner") || (currentChatMember?.member_role === "owner" ? {
                user_id: currentChatMember.user_id,
                member_role: "owner",
                custom_tag: currentChatMember.custom_tag || null,
                profile: { username: currentUser?.user_metadata?.username || currentUser?.username || "Мой аккаунт" }
            } : null);
            const admins = members.filter(item => item.member_role === "admin");
            if (owner) list.appendChild(createStaffPersonButton(owner,owner.custom_tag || "Владелец","owner",() => renderMemberProfile(owner.user_id)));
            if (!admins.length) {
                const note = document.createElement("p"); note.className = "chat-empty-note"; note.textContent = "Администраторов пока нет."; list.appendChild(note);
            }
            admins.forEach(admin => list.appendChild(createStaffPersonButton(admin,admin.custom_tag || "Администратор","admin",() => renderAdminEditor(admin.user_id,false))));
            document.getElementById("staff-add-admin").addEventListener("click",renderAdminPicker);
        } catch (error) {
            console.error(error); list.innerHTML = '<p class="chat-empty-note">Не удалось загрузить список администрации.</p>';
        }
    }

    async function renderAdminPicker() {
        if (!currentChatRoomId || !isStaffAdminRoom()) return;
        await loadCurrentChatMembership(currentChatRoomId);
        if (!isStaffOwner()) return;
        showChatGroupSubview("Добавить администратора", "Выбери только из тех, кто уже состоит в этой группе.", '<div id="staff-admin-picker"></div>');
        const picker = document.getElementById("staff-admin-picker");
        picker.innerHTML = '<p class="chat-empty-note">Загружаем участников…</p>';
        try {
            const members = await loadStaffRoster();
            const candidates = members.filter(item => item.member_role === "player");
            picker.textContent = "";
            if (!candidates.length) { picker.innerHTML = '<p class="chat-empty-note">Сначала добавь человека в группу через «Добавить участников».</p>'; return; }
            candidates.forEach(member => picker.appendChild(createStaffPersonButton(member,"Участник","",() => renderAdminEditor(member.user_id,true))));
        } catch (error) { console.error(error); picker.innerHTML = '<p class="chat-empty-note">Не удалось загрузить участников.</p>'; }
    }

    async function renderAdminEditor(userId, isNew) {
        if (!isStaffOwner()) return;
        const roster = staffMembersCache.length ? staffMembersCache : await loadStaffRoster();
        const member = roster.find(item => item.user_id === userId);
        if (!member) return;
        adminEditorUserId = userId;
        const permissions = isNew ? {} : { ...(member.admin_permissions || {}) };
        const keys = [
            ["Изменение профиля группы","manage_group_profile"],["Добавление участников","add_members"],
            ["Удаление участников","remove_members"],["Выдача поощрений","give_rewards"],["Выдача наказаний","give_punishments"]
        ];
        const html = '<div class="chat-settings-card"><h4>Полномочия только в этой группе</h4><div id="staff-admin-permission-toggles"></div><div class="chat-settings-divider"></div><div id="staff-admin-protection-toggle"></div><div class="chat-settings-divider"></div><label class="chat-settings-section-label" for="staff-admin-tag">Подпись в чате администрации</label><input id="staff-admin-tag" class="chat-form-input" maxlength="32" placeholder="Например, Старший админ"></div>' +
            '<button type="button" class="chat-primary-action" id="staff-admin-save">' + (isNew ? "Назначить администратора" : "Сохранить изменения") + '</button>' +
            (isNew ? "" : '<button type="button" class="chat-danger-action" id="staff-admin-demote" style="margin-top:10px;">Снять с должности администратора</button>');
        showChatGroupSubview(isNew ? "Назначение администратора" : "Внутренние права в чате", "Назначение здесь выдаёт человеку роль администратора во всём приложении. Подпись и переключатели ниже действуют только внутри группы «Владелец и администрация» и не меняют доступ к разделам приложения.", html);
        keys.forEach(([label,key]) => appendSettingsToggle(document.getElementById("staff-admin-permission-toggles"),label,key,Boolean(permissions[key]),(name,value) => permissions[name] = value));
        let protectionValue = isNew ? false : Boolean(member.admin_protection);
        appendSettingsToggle(document.getElementById("staff-admin-protection-toggle"),"Защита от разрешений участников","admin_protection",protectionValue,(name,value) => protectionValue = value);
        document.getElementById("staff-admin-tag").value = isNew ? "" : (member.custom_tag || "");
        document.getElementById("staff-admin-save").addEventListener("click",async function () {
            const button = this; button.disabled = true; button.textContent = "Сохраняем…";
            const { error } = await supabaseClient.rpc("manage_staff_chat_member",{
                p_room_id:currentChatRoomId,p_user_id:userId,p_action:isNew ? "promote_admin" : "update_admin",
                p_tag:document.getElementById("staff-admin-tag").value.trim(),p_admin_permissions:permissions,p_admin_protection:protectionValue
            });
            button.disabled = false; button.textContent = isNew ? "Назначить администратора" : "Сохранить изменения";
            if (error) { console.error(error); alert("Не удалось сохранить настройки администратора."); return; }
            await loadStaffRoster(); alert(isNew ? "Администратор назначен." : "Настройки администратора сохранены."); renderAdministration();
        });
        const demote = document.getElementById("staff-admin-demote");
        if (demote) demote.addEventListener("click",async function () {
            if (!window.confirm("Снять этого человека с должности администратора?")) return;
            const { error } = await supabaseClient.rpc("manage_staff_chat_member",{p_room_id:currentChatRoomId,p_user_id:userId,p_action:"demote_admin"});
            if (error) { console.error(error); alert("Не удалось снять администратора."); return; }
            await loadStaffRoster(); renderAdministration();
        });
    }

    async function renderAddMembers() {
        if (!canAddStaffMembers()) return;
        if (currentChatRoomType === "actors" || currentChatRoom?.room_type === "actors") {
            return renderAddActorMembers();
        }
        showChatGroupSubview("Добавить участников","Здесь все зарегистрированные пользователи VISHERAL STORIES, которых ещё нет в этой группе.",'<input id="staff-member-search" class="chat-form-input" placeholder="Поиск по нику"><div id="staff-member-picker" style="margin-top:12px;"></div>');
        const picker = document.getElementById("staff-member-picker");
        picker.innerHTML = '<p class="chat-empty-note">Загружаем пользователей…</p>';
        try {
            const members = await loadStaffRoster();
            const existing = new Set(members.map(item => item.user_id));
            const { data: profiles, error } = await supabaseClient.rpc("list_staff_chat_member_candidates", {
                p_room_id: currentChatRoomId
            });
            if (error) throw error;
            const candidates = (profiles || []).filter(profile => !existing.has(profile.id));
            const search = document.getElementById("staff-member-search");
            const draw = function () {
                picker.textContent = "";
                const query = (search.value || "").trim().toLowerCase();
                const filtered = candidates.filter(profile => (profile.username || profile.pseudonym || "").toLowerCase().includes(query));
                if (!filtered.length) { picker.innerHTML = '<p class="chat-empty-note">Подходящих пользователей не найдено.</p>'; return; }
                filtered.forEach(profile => {
                    const row = document.createElement("div"); row.className = "chat-picker-person";
                    const avatar = document.createElement("span"); avatar.className = "chat-member-avatar";
                    if (profile.avatar_url) avatar.style.backgroundImage = "url('" + profile.avatar_url + "')";
                    else avatar.textContent = (profile.username || "У").slice(0,1).toUpperCase();
                    const name = document.createElement("strong"); name.style.flex = "1"; name.style.fontSize = "12px"; name.textContent = profile.username || profile.pseudonym || "Участник";
                    const add = document.createElement("button"); add.type = "button"; add.className = "chat-secondary-action"; add.style.width = "auto"; add.style.padding = "8px 11px"; add.textContent = "Добавить";
                    add.addEventListener("click",async function () {
                        add.disabled = true;
                        const { error: addError } = await supabaseClient.rpc("manage_staff_chat_member",{p_room_id:currentChatRoomId,p_user_id:profile.id,p_action:"add_member"});
                        if (addError) { console.error(addError); add.disabled = false; alert("Не удалось добавить участника."); return; }
                        existing.add(profile.id); draw();
                    });
                    row.append(avatar,name,add); picker.appendChild(row);
                });
            };
            search.addEventListener("input",draw); draw();
        } catch (error) { console.error(error); picker.innerHTML = '<p class="chat-empty-note">Не удалось загрузить пользователей.</p>'; }
    }

    async function renderAddActorMembers() {
        showChatGroupSubview("Добавить актёров","Выбери зарегистрированных пользователей, которых нужно добавить в актёрский состав.",'<input id="actor-member-search" class="chat-form-input" placeholder="Поиск по нику"><div id="actor-member-picker" style="margin-top:12px;"></div>');
        const picker = document.getElementById("actor-member-picker");
        picker.innerHTML = '<p class="chat-empty-note">Загружаем пользователей…</p>';
        try {
            const { data: profiles, error } = await supabaseClient.rpc("list_actor_chat_member_candidates",{p_room_id:currentChatRoomId});
            if (error) throw error;
            const search = document.getElementById("actor-member-search");
            const draw = function () {
                picker.textContent = "";
                const query = (search.value || "").trim().toLowerCase();
                const filtered = (profiles || []).filter(profile => (profile.username || profile.pseudonym || "").toLowerCase().includes(query));
                if (!filtered.length) { picker.innerHTML = '<p class="chat-empty-note">Подходящих пользователей не найдено.</p>'; return; }
                filtered.forEach(profile => {
                    const row = document.createElement("div"); row.className = "chat-picker-person";
                    const avatar = document.createElement("span"); avatar.className = "chat-member-avatar";
                    if (profile.avatar_url) avatar.style.backgroundImage = "url('" + profile.avatar_url + "')";
                    else avatar.textContent = (profile.username || profile.pseudonym || "У").slice(0,1).toUpperCase();
                    const name = document.createElement("strong"); name.style.flex = "1"; name.style.fontSize = "12px"; name.textContent = profile.username || profile.pseudonym || "Участник";
                    const add = document.createElement("button"); add.type = "button"; add.className = "chat-secondary-action"; add.style.width = "auto"; add.style.padding = "8px 11px"; add.textContent = "Добавить";
                    add.addEventListener("click",async function () {
                        add.disabled = true;
                        const { error: addError } = await supabaseClient.rpc("manage_actor_chat_member",{p_room_id:currentChatRoomId,p_user_id:profile.id,p_action:"add"});
                        if (addError) { console.error(addError); add.disabled = false; alert("Не удалось добавить актёра."); return; }
                        const index = profiles.findIndex(item => item.id === profile.id);
                        if (index >= 0) profiles.splice(index,1);
                        draw();
                    });
                    row.append(avatar,name,add); picker.appendChild(row);
                });
            };
            search.addEventListener("input",draw); draw();
        } catch (error) { console.error(error); picker.innerHTML = '<p class="chat-empty-note">Не удалось загрузить список пользователей.</p>'; }
    }

    function escapeChatHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char];
        });
    }

    async function renderMemberProfile(userId) {
        const members = await loadStaffRoster();
        const member = members.find(item => item.user_id === userId);
        if (!member) return;
        const profile = member.profile || {};
        const isOwner = member.member_role === "owner";
        const isAdmin = member.member_role === "admin";
        const tag = member.custom_tag || "";
        const displayRole = isOwner ? (tag || "Владелец") : isAdmin ? (tag || "Администратор") : (tag || "Игрок");
        const canEditTag = isStaffOwner() && (member.member_role === "player" || (isOwner && userId === currentUser?.id));
        const safeTag = escapeChatHtml(tag);
        const safeName = escapeChatHtml(profile.username || profile.pseudonym || "Участник");
        const safeRole = escapeChatHtml(displayRole);
        const canSeeStaffRole = ["owner", "admin", "actor"].includes(currentRole) || userId === currentUser?.id;
        const roleBadge = canSeeStaffRole ? '<span class="chat-role-tag ' + (isOwner ? "owner" : isAdmin ? "admin" : "") + '">' + safeRole + '</span>' : "";
        const html = '<div class="chat-settings-card"><strong>' + safeName + '</strong>' + roleBadge +
            (canEditTag ? '<label class="chat-settings-section-label" for="staff-member-tag">' + (isOwner ? "Твоя подпись в чате" : "Тег участника") + '</label><input id="staff-member-tag" class="chat-form-input" maxlength="32" placeholder="' + (isOwner ? "Например, Создатель" : "Например, Постоянный игрок") + '" value="' + safeTag + '"><p class="chat-subview-description">' + (isOwner ? "Это только отображаемая подпись. Роль и все права владельца останутся неизменными." : "Подпись будет отображаться рядом с именем в чате.") + '</p><button type="button" class="chat-primary-action" id="staff-member-tag-save">Сохранить тег</button>' :
            isAdmin ? '<p class="chat-subview-description">Тег администратора можно изменить только в разделе «Администрация».</p>' : '<p class="chat-subview-description">Тег участника может изменять только владелец группы.</p>') +
            (canRemoveStaffMembers() && !isOwner && (isStaffOwner() || member.member_role === "player") ? '<button type="button" class="chat-danger-action" id="staff-member-remove">Удалить из группы</button>' : '') + '</div>';
        showChatGroupSubview("Профиль участника","Информация об участнике группы.",html);
        const save = document.getElementById("staff-member-tag-save");
        if (save) save.addEventListener("click",async function () {
            const { error } = await supabaseClient.rpc("manage_staff_chat_member",{p_room_id:currentChatRoomId,p_user_id:userId,p_action:isOwner ? "update_owner_tag" : "update_member_tag",p_tag:document.getElementById("staff-member-tag").value.trim()});
            if (error) { console.error(error); alert("Не удалось сохранить подпись. Попробуй ещё раз."); return; }
            renderMemberProfile(userId);
        });
        const remove = document.getElementById("staff-member-remove");
        if (remove) remove.addEventListener("click",async function () {
            if (!window.confirm("Удалить участника из группы?")) return;
            const { error } = await supabaseClient.rpc("manage_staff_chat_member",{p_room_id:currentChatRoomId,p_user_id:userId,p_action:"remove_member"});
            if (error) { console.error(error); alert("Не удалось удалить участника."); return; }
            returnToChatGroupMain();
        });
    }

    async function loadChatMembers() {
        if (!currentChatRoomId || !currentChatRoom) return;
        const list = document.getElementById("chat-members-list");
        if (!list) return;
        list.textContent = "Загружаем участников…";
        try {
            const { data: members, error } = await supabaseClient.from("chat_members")
                .select("user_id, member_role, joined_at, custom_tag, admin_permissions, admin_protection")
                .eq("room_id",currentChatRoomId).eq("is_active",true).order("joined_at",{ascending:true});
            if (error) throw error;
            if (!members?.length) { list.textContent = "В группе пока нет участников."; return; }
            const ids = members.map(member => member.user_id);
            const { data: profiles, error: profileError } = await supabaseClient.from("profiles")
                .select("id, username, pseudonym, avatar_url").in("id",ids);
            if (profileError) throw profileError;
            const profileMap = new Map((profiles || []).map(profile => [profile.id,profile]));
            staffMembersCache = members.map(member => ({...member,profile:profileMap.get(member.user_id)||{}}));
            list.textContent = "";
            members.forEach(member => {
                const profile = profileMap.get(member.user_id) || {};
                const row = document.createElement("button"); row.type = "button"; row.className = "chat-member-row";
                const avatar = document.createElement("span"); avatar.className = "chat-member-avatar";
                if (profile.avatar_url) avatar.style.backgroundImage = "url('" + profile.avatar_url + "')";
                else avatar.textContent = (profile.username || profile.pseudonym || "У").slice(0,1).toUpperCase();
                const main = document.createElement("span"); main.className = "chat-member-main";
                const name = document.createElement("strong"); name.className = "chat-member-name"; name.textContent = profile.username || profile.pseudonym || "Участник";
                const badge = document.createElement("span");
                const owner = member.member_role === "owner"; const admin = member.member_role === "admin";
                badge.className = "chat-role-tag " + (owner ? "owner" : admin ? "admin" : "");
                badge.textContent = owner ? (member.custom_tag || "Владелец") : admin ? (member.custom_tag || "Администратор") : member.member_role === "actor" ? (member.custom_tag || "Актёр") : (member.custom_tag || "Участник");
                main.append(name,badge);
                const arrow = document.createElement("span"); arrow.textContent = "›";
                row.append(avatar,main,arrow);
                if (isStaffAdminRoom()) row.addEventListener("click",() => renderMemberProfile(member.user_id));
                else if ((currentChatRoomType === "actors" || currentChatRoom?.room_type === "actors") && currentRole === "owner" && ["actor", "admin"].includes(member.member_role)) {
                    row.addEventListener("click",async () => {
                        const keepsAdmin = member.member_role === "admin";
                        const question = keepsAdmin
                            ? "Убрать администратора из чата актёров? Его роль администратора сохранится."
                            : "Убрать этого человека из актёрского состава? Его роль станет «Игрок».";
                        if (!window.confirm(question)) return;
                        const { error: removeError } = await supabaseClient.rpc("manage_actor_chat_member",{p_room_id:currentChatRoomId,p_user_id:member.user_id,p_action:"remove"});
                        if (removeError) { console.error(removeError); alert("Не удалось удалить участника."); return; }
                        await loadChatMembers();
                        updateChatRoomMemberCount(currentChatRoomId);
                    });
                }
                list.appendChild(row);
            });
        } catch (error) { console.error("Ошибка загрузки участников:",error); list.textContent = "Не удалось загрузить список участников."; }
    }

    const subviewBackButton = document.getElementById("chat-subview-back");
    if (subviewBackButton) subviewBackButton.addEventListener("click",returnToChatGroupMain);
    const permissionsOpenButton = document.getElementById("chat-permissions-open");
    if (permissionsOpenButton) permissionsOpenButton.addEventListener("click",renderParticipantPermissions);
    const adminsOpenButton = document.getElementById("chat-admins-open");
    if (adminsOpenButton) adminsOpenButton.addEventListener("click",renderAdministration);
    const addParticipantButton = document.getElementById("chat-add-participant");
    if (addParticipantButton) addParticipantButton.addEventListener("click",renderAddMembers);

    const groupInfoTrigger = document.getElementById("chat-group-info-trigger");
    if (groupInfoTrigger) {
        const openGroupInfo = async function () {
            if (!currentChatRoom) return;
            const modal = document.getElementById("chat-group-info-modal");
            const ownerSessionView = currentChatRoom?.room_type === "session" && currentRole === "owner";
            const canManage = currentChatRoom?.is_archived !== true && canEditStaffGroupProfile();
            const canSeeMembers = ownerSessionView ? false : canSeeChatMembers();
            const editPanel = document.getElementById("chat-group-edit-panel");
            const renameInput = document.getElementById("chat-room-rename-input");
            const membersSection = document.getElementById("chat-group-members-section");
            if (editPanel) editPanel.style.display = canManage ? "block" : "none";
            const addMemberButton = document.getElementById("chat-add-participant");
            if (addMemberButton) addMemberButton.style.display = canAddStaffMembers() ? "flex" : "none";
            const permissionsButton = document.getElementById("chat-permissions-open");
            if (permissionsButton) permissionsButton.style.display = !ownerSessionView && isStaffAdminRoom() && isStaffOwner() ? "flex" : "none";
            const adminsButton = document.getElementById("chat-admins-open");
            if (adminsButton) adminsButton.style.display = !ownerSessionView && isStaffAdminRoom() && isStaffOwner() ? "flex" : "none";
            const changeWallpaperButton = document.getElementById("chat-change-wallpaper");
            if (changeWallpaperButton) changeWallpaperButton.style.display = ownerSessionView ? "none" : "flex";
            const removeWallpaperButton = document.getElementById("chat-remove-wallpaper");
            if (removeWallpaperButton) removeWallpaperButton.style.display = !ownerSessionView && currentChatRoom.wallpaper_path ? "block" : "none";
            const renameLabel = document.querySelector("#chat-group-rename-toggle span");
            if (renameLabel) renameLabel.textContent = ownerSessionView ? "Изменить название истории" : "Изменить название группы";
            const avatarLabel = document.querySelector("#chat-change-avatar span");
            if (avatarLabel) avatarLabel.textContent = ownerSessionView ? "Изменить обложку истории" : "Изменить фото группы";
            const mainContent = document.getElementById("chat-group-main-content");
            const subview = document.getElementById("chat-group-subview");
            if (mainContent) mainContent.style.display = "block";
            if (subview) subview.style.display = "none";
            resetPendingGroupChanges();
            if (renameInput) renameInput.style.display = "none";
            if (renameInput) renameInput.value = currentChatRoom.title || "";
            const removeAvatar = document.getElementById("chat-remove-avatar");
            const removeWallpaper = document.getElementById("chat-remove-wallpaper");
            const infoTitle = document.getElementById("chat-group-info-title");
            if (infoTitle) infoTitle.textContent = currentChatRoom.title || "Информация о группе";
            const hero = document.getElementById("chat-group-hero");
            if (hero) {
                const heroUrl = await getChatMediaUrl(currentChatRoom.avatar_path);
                hero.style.backgroundImage = heroUrl
                    ? "linear-gradient(180deg, rgba(10,12,17,.12), rgba(10,12,17,.38)), url('" + heroUrl + "')"
                    : "linear-gradient(180deg, #303846 0%, #252b36 100%)";
            }
            updateChatRoomMemberCount(currentChatRoomId);
            if (editPanel) editPanel.style.display = canManage ? "block" : "none";
            if (membersSection) membersSection.style.display = canSeeMembers ? "block" : "none";
            if (removeAvatar) removeAvatar.style.display = currentChatRoom.avatar_path ? "block" : "none";
            if (removeWallpaper) removeWallpaper.style.display = currentChatRoom.wallpaper_path ? "block" : "none";
            if (modal) modal.style.display = "flex";
            if (canSeeMembers) loadChatMembers();
        };
        groupInfoTrigger.addEventListener("click", openGroupInfo);
        groupInfoTrigger.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openGroupInfo();
            }
        });
    }
    const closeGroupInfo = document.getElementById("chat-group-info-close");
    if (closeGroupInfo) closeGroupInfo.addEventListener("click", function () {
        resetPendingGroupChanges();
        document.getElementById("chat-group-info-modal").style.display = "none";
    });


    const renameToggle = document.getElementById("chat-group-rename-toggle");
    const renameInput = document.getElementById("chat-room-rename-input");
    if (renameToggle) renameToggle.addEventListener("click", function () {
        if (!canEditStaffGroupProfile() || !renameInput) return;
        renameInput.style.display = renameInput.style.display === "none" ? "block" : "none";
        if (renameInput.style.display === "block") {
            renameInput.value = currentChatRoom?.title || "";
            renameInput.focus();
        }
    });
    if (renameInput) renameInput.addEventListener("input", function () {
        const value = (renameInput.value || "").trim();
        pendingGroupChanges.title = value === (currentChatRoom?.title || "") ? null : value;
        refreshGroupPendingUI();
    });

    const saveGroupChangesButton = document.getElementById("chat-group-save-changes");
    if (saveGroupChangesButton) saveGroupChangesButton.addEventListener("click", savePendingGroupChanges);
    const cancelGroupChangesButton = document.getElementById("chat-group-cancel-changes");
    if (cancelGroupChangesButton) cancelGroupChangesButton.addEventListener("click", function () {
        resetPendingGroupChanges();
        const modal = document.getElementById("chat-group-info-modal");
        if (modal) modal.style.display = "none";
    });

    const avatarFileInput = document.getElementById("chat-avatar-file");
    if (avatarFileInput) avatarFileInput.addEventListener("change", function () {
        stageChatRoomImage("avatar", avatarFileInput.files?.[0]);
    });
    const wallpaperFileInput = document.getElementById("chat-wallpaper-file");
    if (wallpaperFileInput) wallpaperFileInput.addEventListener("change", function () {
        stageChatRoomImage("wallpaper", wallpaperFileInput.files?.[0]);
    });

    const changeAvatarButton = document.getElementById("chat-change-avatar");
    if (changeAvatarButton) changeAvatarButton.addEventListener("click", function () {
        if (canEditStaffGroupProfile()) avatarFileInput?.click();
    });
    const changeWallpaperButton = document.getElementById("chat-change-wallpaper");
    if (changeWallpaperButton) changeWallpaperButton.addEventListener("click", function () {
        if (canEditStaffGroupProfile()) wallpaperFileInput?.click();
    });

    function deleteChatRoomImage(kind) {
        if (!currentChatRoom || !currentChatRoomId || !canEditStaffGroupProfile()) return;
        const column = kind === "avatar" ? "avatar_path" : "wallpaper_path";
        const stagedFile = kind === "avatar" ? pendingGroupChanges.avatarFile : pendingGroupChanges.wallpaperFile;
        if (!currentChatRoom[column] && !stagedFile) return;
        if (kind === "avatar") {
            pendingGroupChanges.avatarFile = null;
            pendingGroupChanges.removeAvatar = Boolean(currentChatRoom.avatar_path);
        } else {
            pendingGroupChanges.wallpaperFile = null;
            pendingGroupChanges.removeWallpaper = Boolean(currentChatRoom.wallpaper_path);
        }
        refreshGroupPendingUI();
    }

    const removeAvatarButton = document.getElementById("chat-remove-avatar");
    if (removeAvatarButton) removeAvatarButton.addEventListener("click", function () {
        deleteChatRoomImage("avatar");
    });
    const removeWallpaperButton = document.getElementById("chat-remove-wallpaper");
    if (removeWallpaperButton) removeWallpaperButton.addEventListener("click", function () {
        deleteChatRoomImage("wallpaper");
    });



    // Медиа в игровых чатах: вложения хранятся в приватном Storage,
    // а в сообщении сохраняется только метадата и путь к файлу.
    const CHAT_MEDIA_MARKER = "__VSH_MEDIA__:";
    const chatAttachButton = document.getElementById("chat-attach-button");
    const chatAttachMenu = document.getElementById("chat-attach-menu");
    const chatRecordingStatus = document.getElementById("chat-recording-status");
    const chatRecordingStop = document.getElementById("chat-recording-stop");
    let chatMediaRecorder = null;
    let chatMediaStream = null;
    let chatMediaChunks = [];

    function canSendChatMedia(kind) {
        if (!currentUser || !currentChatRoomId) return false;
        if (!isStaffAdminRoom()) return true;
        if (kind === "photo" || kind === "video") return currentChatPermissions.media_photo_video !== false;
        if (kind === "voice") return currentChatPermissions.media_voice !== false;
        if (kind === "video-note") return currentChatPermissions.media_photo_video !== false && currentChatPermissions.media_video_note !== false;
        if (kind === "music") return currentChatPermissions.media_music !== false;
        return currentChatPermissions.media_files !== false;
    }

    function getChatMediaPayload(body) {
        if (typeof body !== "string" || !body.startsWith(CHAT_MEDIA_MARKER)) return null;
        try { return JSON.parse(body.slice(CHAT_MEDIA_MARKER.length)); } catch (_) { return null; }
    }

    function getChatMessagePreview(body) {
        const media = getChatMediaPayload(body);
        if (!media) return body || "";
        const labels = {photo:"Фото",video:"Видео",voice:"Голосовое сообщение","video-note":"Видеосообщение",music:"Музыка",file:"Файл"};
        return labels[media.kind] || "Вложение";
    }

    async function uploadChatAttachment(file, kind) {
        if (!file || !currentUser || !currentChatRoomId) return;
        if (!canSendChatMedia(kind)) { alert("Отправка этого типа медиа запрещена настройками чата."); return; }
        if (file.size > 50 * 1024 * 1024) { alert("Максимальный размер файла — 50 МБ."); return; }
        const mime = (file.type || "application/octet-stream").split(";")[0].trim().toLowerCase();
        const safeName = (file.name || (kind + ".bin")).replace(/[^a-zA-Z0-9._-]/g,"_").slice(-90);
        const prefix = kind === "video-note" ? "video-note-" : kind + "-";
        const path = currentChatRoomId + "/" + currentUser.id + "/" + prefix + Date.now() + "-" + safeName;
        const sendButton = chatComposeForm?.querySelector("button[type='submit']");
        if (sendButton) sendButton.disabled = true;
        try {
            const { error: uploadError } = await supabaseClient.storage.from("chat-media").upload(path,file,{contentType:mime,upsert:false});
            if (uploadError) throw uploadError;
            const payload = {kind:kind,path:path,name:file.name || safeName,mime:mime,size:file.size};
            const { error } = await supabaseClient.from("chat_messages").insert({
                room_id:currentChatRoomId,sender_id:currentUser.id,
                body:CHAT_MEDIA_MARKER + JSON.stringify(payload),
                reply_to:pendingChatReply ? pendingChatReply.id : null
            });
            if (error) throw error;
            clearChatReply();
            if (chatAttachMenu) chatAttachMenu.hidden = true;
            await loadChatMessages(currentChatRoomId);
        } catch (error) {
            console.error("Не удалось отправить медиа:",error);
            alert("Не удалось отправить файл. Проверь формат, размер и права чата.");
        } finally {
            if (sendButton) sendButton.disabled = false;
        }
    }

    function renderChatMediaMessage(body,bubble) {
        const media = getChatMediaPayload(body);
        if (!media || !media.path) return false;
        const container = document.createElement("div");
        container.className = "chat-media-content";
        const loading = document.createElement("span"); loading.textContent = "Загружаем вложение…";
        container.appendChild(loading); bubble.appendChild(container);
        supabaseClient.storage.from("chat-media").createSignedUrl(media.path,3600).then(({data,error}) => {
            container.textContent = "";
            if (error || !data?.signedUrl) { container.textContent = "Вложение недоступно"; return; }
            const url = data.signedUrl;
            if (media.kind === "photo") {
                const img = document.createElement("img"); img.src = url; img.alt = media.name || "Фото"; img.loading = "lazy"; container.appendChild(img);
            } else if (media.kind === "video-note") {
                const note = document.createElement("div"); note.className = "chat-video-note-player";
                const video = document.createElement("video"); video.src = url; video.playsInline = true; video.preload = "metadata";
                const play = document.createElement("button"); play.type = "button"; play.className = "chat-video-note-play"; play.textContent = "▶"; play.setAttribute("aria-label","Воспроизвести видеосообщение");
                play.addEventListener("click",async event => {
                    event.stopPropagation();
                    if (video.paused) { try { await video.play(); } catch(error) { console.warn("Не удалось воспроизвести видеосообщение:",error); } }
                    else video.pause();
                });
                video.addEventListener("click",event => { event.stopPropagation(); if(video.paused) video.play().catch(()=>{}); else video.pause(); });
                video.addEventListener("play",()=>{ play.textContent = "Ⅱ"; });
                video.addEventListener("pause",()=>{ play.textContent = "▶"; });
                video.addEventListener("ended",()=>{ video.currentTime=0; play.textContent="▶"; });
                note.append(video,play); container.appendChild(note);
            } else if (media.kind === "video") {
                const video = document.createElement("video"); video.src = url; video.controls = true; video.playsInline = true; container.appendChild(video);
            } else if (media.kind === "voice") {
                const player = document.createElement("div"); player.className = "chat-voice-player";
                const audio = document.createElement("audio"); audio.src = url; audio.preload = "metadata";
                const play = document.createElement("button"); play.type = "button"; play.className = "chat-voice-play"; play.setAttribute("aria-label","Воспроизвести голосовое"); play.textContent = "▶";
                const waveform = document.createElement("button"); waveform.type = "button"; waveform.className = "chat-voice-wave"; waveform.setAttribute("aria-label","Перемотать голосовое");
                const bars = document.createElement("span"); bars.className = "chat-voice-bars";
                for (let i=0;i<35;i++) { const bar=document.createElement("i"); const height=22+((i*17+Math.floor(i/3)*11)%70); bar.style.height=height+"%"; bars.appendChild(bar); }
                const progress = document.createElement("span"); progress.className = "chat-voice-progress";
                waveform.append(bars,progress);
                const duration = document.createElement("span"); duration.className = "chat-voice-duration"; duration.textContent = "0:00";
                [play,waveform].forEach(control => control.addEventListener("click",event=>event.stopPropagation()));
                const formatTime = value => { if (!Number.isFinite(value)) return "0:00"; const total=Math.max(0,Math.floor(value)); return Math.floor(total/60)+":"+String(total%60).padStart(2,"0"); };
                const update = () => { const ratio=audio.duration ? audio.currentTime/audio.duration : 0; progress.style.width=(Math.max(0,Math.min(1,ratio))*100)+"%"; duration.textContent=formatTime(audio.currentTime)+" / "+formatTime(audio.duration); };
                play.addEventListener("click",async () => { if(audio.paused){ try{ await audio.play(); }catch(error){ console.warn("Не удалось воспроизвести голосовое:",error); } } else audio.pause(); });
                audio.addEventListener("play",()=>{ play.textContent="Ⅱ"; play.setAttribute("aria-label","Приостановить голосовое"); });
                audio.addEventListener("pause",()=>{ play.textContent="▶"; play.setAttribute("aria-label","Воспроизвести голосовое"); });
                audio.addEventListener("ended",()=>{ audio.currentTime=0; update(); });
                audio.addEventListener("loadedmetadata",update); audio.addEventListener("timeupdate",update);
                waveform.addEventListener("click",event=>{ if(!Number.isFinite(audio.duration)) return; const rect=waveform.getBoundingClientRect(); audio.currentTime=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width))*audio.duration; update(); });
                player.append(audio,play,waveform,duration); container.appendChild(player);
            } else if (media.kind === "music") {
                const audio = document.createElement("audio"); audio.src = url; audio.controls = true; container.appendChild(audio);
                const name = document.createElement("div"); name.className = "chat-media-file-name"; name.textContent = media.name || "Аудиофайл"; container.appendChild(name);
            } else {
                const link = document.createElement("a"); link.className = "chat-media-file"; link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer";
                const icon = document.createElement("span"); icon.textContent = "📎";
                const name = document.createElement("span"); name.className = "chat-media-file-name"; name.textContent = media.name || "Скачать файл";
                link.append(icon,name); container.appendChild(link);
            }
        }).catch(error => { console.warn("Не удалось получить ссылку на медиа:",error); container.textContent = "Вложение недоступно"; });
        return true;
    }

    const chatStickerButton = document.getElementById("chat-sticker-button");
    const chatStickerPanel = document.getElementById("chat-sticker-panel");
    const chatCameraInput = document.getElementById("chat-camera-input");
    const chatGalleryInput = document.getElementById("chat-gallery-input");
    const chatRecordButton = document.getElementById("chat-record-button");
    function closeChatPopovers(except) {
        if (chatAttachPanel && except !== chatAttachPanel) chatAttachPanel.hidden = true;
        if (chatStickerPanel && except !== chatStickerPanel) chatStickerPanel.hidden = true;
    }
    const chatAttachPanel = document.getElementById("chat-attach-panel");
    if (chatAttachButton && chatAttachPanel) chatAttachButton.addEventListener("click",function(){
        const open = chatAttachPanel.hidden; closeChatPopovers(chatAttachPanel); chatAttachPanel.hidden = !open;
    });
    if (chatStickerButton && chatStickerPanel) chatStickerButton.addEventListener("click",function(){
        const open = chatStickerPanel.hidden; closeChatPopovers(chatStickerPanel); chatStickerPanel.hidden = !open;
    });
    if (chatAttachPanel) chatAttachPanel.addEventListener("click",function(event){
        const button = event.target.closest("[data-chat-attach]");
        if (!button) return;
        const kind = button.dataset.chatAttach;
        const inputs = {camera:chatCameraInput,gallery:chatGalleryInput,music:document.getElementById("chat-music-input"),file:document.getElementById("chat-file-input")};
        if (kind === "video-note") { closeChatPopovers(); startChatVideoNoteRecording(); return; }
        if (kind === "poll") { alert("Создание опросов подключим следующим этапом."); return; }
        const input = inputs[kind];
        if (input) { closeChatPopovers(); input.click(); }
    });
    [
        ["chat-camera-input",file => uploadChatAttachment(file,file.type.startsWith("video/") ? "video" : "photo")],
        ["chat-gallery-input",file => uploadChatAttachment(file,file.type.startsWith("video/") ? "video" : "photo")],
        ["chat-music-input",file => uploadChatAttachment(file,"music")],
        ["chat-file-input",file => uploadChatAttachment(file,"file")]
    ].forEach(([id,handler]) => {
        const input = document.getElementById(id);
        if (input) input.addEventListener("change",function(){ Array.from(input.files || []).forEach(handler); input.value=""; });
    });

    async function startChatVoiceRecording() {
        if (!canSendChatMedia("voice")) { alert("Голосовые сообщения запрещены настройками чата."); return; }
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { alert("Запись голосовых не поддерживается этим браузером. Можно прикрепить аудиофайл через «Музыка»."); return; }
        if (chatMediaRecorder && chatMediaRecorder.state === "recording") { chatMediaRecorder.stop(); return; }
        try {
            chatMediaStream = await navigator.mediaDevices.getUserMedia({audio:true});
            chatMediaChunks = [];
            const mimeType = ["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus"].find(type => MediaRecorder.isTypeSupported(type));
            chatMediaRecorder = new MediaRecorder(chatMediaStream,mimeType ? {mimeType} : undefined);
            chatMediaRecorder.ondataavailable = event => { if(event.data?.size) chatMediaChunks.push(event.data); };
            chatMediaRecorder.onstop = async function(){
                chatMediaStream?.getTracks().forEach(track => track.stop()); chatMediaStream = null;
                if (chatRecordingStatus) chatRecordingStatus.hidden = true;
                const type = chatMediaRecorder?.mimeType || "audio/webm";
                const blob = new Blob(chatMediaChunks,{type});
                if (blob.size) await uploadChatAttachment(new File([blob],"voice-"+Date.now()+".webm",{type}),"voice");
                chatMediaChunks = [];
            };
            chatMediaRecorder.start();
            if (chatAttachMenu) chatAttachMenu.hidden = true;
            if (chatRecordingStatus) chatRecordingStatus.hidden = false;
        } catch(error) {
            console.error("Не удалось начать запись:",error);
            alert("Не удалось включить микрофон. Разреши доступ к микрофону и попробуй снова.");
        }
    }
    let chatVideoNoteStream = null;
    let chatVideoNotePreview = document.getElementById("chat-video-note-preview");
    const chatVideoNoteStatus = document.getElementById("chat-video-note-status");
    const chatVideoNoteStop = document.getElementById("chat-video-note-stop");
    const chatVideoNoteCancel = document.getElementById("chat-video-note-cancel");

    async function startChatVideoNoteRecording() {
        if (!canSendChatMedia("video-note")) { alert("Видеосообщения запрещены настройками чата."); return; }
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
            alert("Запись видеосообщений недоступна в этом браузере. Проверь разрешение камеры в Telegram или браузере.");
            return;
        }
        if (chatMediaRecorder && chatMediaRecorder.state !== "inactive") return;
        try {
            chatVideoNoteStream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: { facingMode: { ideal: "user" }, width: { ideal: 480 }, height: { ideal: 480 }, aspectRatio: { ideal: 1 } }
            });
            if (chatVideoNotePreview) {
                chatVideoNotePreview.srcObject = chatVideoNoteStream;
                await chatVideoNotePreview.play().catch(()=>{});
            }
            const mimeType = ["video/webm;codecs=vp8,opus","video/webm;codecs=vp9,opus","video/webm"].find(type => MediaRecorder.isTypeSupported(type));
            chatMediaChunks = [];
            chatMediaRecorder = new MediaRecorder(chatVideoNoteStream,mimeType ? {mimeType} : undefined);
            chatMediaRecorder.ondataavailable = event => { if (event.data?.size) chatMediaChunks.push(event.data); };
            chatMediaRecorder.onstop = async function() {
                chatVideoNoteStream?.getTracks().forEach(track => track.stop());
                chatVideoNoteStream = null;
                if (chatVideoNotePreview) chatVideoNotePreview.srcObject = null;
                if (chatVideoNoteStatus) chatVideoNoteStatus.hidden = true;
                const type = chatMediaRecorder?.mimeType || "video/webm";
                const blob = new Blob(chatMediaChunks,{type});
                const roomId = currentChatRoomId;
                if (blob.size && roomId) {
                    const ext = type.includes("mp4") ? "mp4" : "webm";
                    await uploadChatAttachment(new File([blob],"video-note-"+Date.now()+"."+ext,{type}),"video-note");
                }
                chatMediaChunks = [];
            };
            chatMediaRecorder.start(250);
            if (chatAttachMenu) chatAttachMenu.hidden = true;
            if (chatVideoNoteStatus) chatVideoNoteStatus.hidden = false;
        } catch(error) {
            console.error("Не удалось начать видеосообщение:",error);
            chatVideoNoteStream?.getTracks().forEach(track=>track.stop());
            chatVideoNoteStream = null;
            if (chatVideoNotePreview) chatVideoNotePreview.srcObject = null;
            if (chatVideoNoteStatus) chatVideoNoteStatus.hidden = true;
            alert("Не удалось включить камеру или микрофон. Разреши доступ и попробуй снова.");
        }
    }

    if (chatVideoNoteStop) chatVideoNoteStop.addEventListener("click",function() {
        if (chatMediaRecorder?.state === "recording") chatMediaRecorder.stop();
    });
    if (chatVideoNoteCancel) chatVideoNoteCancel.addEventListener("click",function() {
        if (chatMediaRecorder && chatMediaRecorder.state !== "inactive") {
            chatMediaRecorder.onstop = () => {
                chatVideoNoteStream?.getTracks().forEach(track=>track.stop());
                chatVideoNoteStream = null;
                if (chatVideoNotePreview) chatVideoNotePreview.srcObject = null;
                chatMediaChunks = [];
            };
            chatMediaRecorder.stop();
        } else {
            chatVideoNoteStream?.getTracks().forEach(track=>track.stop());
            chatVideoNoteStream = null;
            if (chatVideoNotePreview) chatVideoNotePreview.srcObject = null;
        }
        if (chatVideoNoteStatus) chatVideoNoteStatus.hidden = true;
    });

    if (chatRecordingStop) chatRecordingStop.addEventListener("click",function(){ if(chatMediaRecorder?.state==="recording") chatMediaRecorder.stop(); });
    const chatRecordingCancel = document.getElementById("chat-recording-cancel");
    if (chatRecordingCancel) chatRecordingCancel.addEventListener("click",function(){
        if (chatMediaRecorder && chatMediaRecorder.state !== "inactive") {
            chatMediaRecorder.onstop = () => { chatMediaStream?.getTracks().forEach(track=>track.stop()); chatMediaStream=null; chatMediaChunks=[]; };
            chatMediaRecorder.stop();
        } else { chatMediaStream?.getTracks().forEach(track=>track.stop()); chatMediaStream=null; chatMediaChunks=[]; }
        if (chatRecordingStatus) chatRecordingStatus.hidden = true;
    });

    // Hold to record; slide upward to lock. Tap the mic button to switch voice/video mode.
    let chatRecordMode = "voice";
    let chatHoldPointerId = null;
    let chatHoldStartY = 0;
    let chatHoldStartX = 0;
    let chatHoldLocked = false;
    let chatHoldStarted = false;
    let chatHoldStartTask = null;
    let chatHoldCancelled = false;
    function updateChatRecordMode() {
        if (!chatRecordButton) return;
        const hasText = Boolean(chatMessageInput?.value.trim());
        chatRecordButton.classList.toggle("is-send-mode", hasText);
        chatRecordButton.classList.toggle("is-video-mode", !hasText && chatRecordMode === "video");
        chatRecordButton.setAttribute("aria-label", hasText ? "Отправить сообщение" : "Удерживай для голосового · нажми для видеокружка");
        chatRecordButton.title = hasText ? "Отправить сообщение" : "Нажми — записать видеокружок · удерживай — голосовое";
    }
    chatMessageInput?.addEventListener("input", updateChatRecordMode);
    updateChatRecordMode();
    if (chatRecordButton) {
        function showChatRecordModeHint() {
            let hint = document.getElementById("chat-mode-hint");
            if (!hint) {
                hint = document.createElement("div");
                hint.id = "chat-mode-hint";
                hint.className = "chat-mode-hint";
                chatComposeForm?.insertAdjacentElement("beforebegin", hint);
            }
            hint.textContent = chatRecordMode === "voice"
                ? "Удерживайте для записи голоса. Нажмите для переключения на кружок."
                : "Удерживайте для записи кружочка. Нажмите для переключения на голос.";
            hint.hidden = false;
            clearTimeout(hint._hideTimer);
            hint._hideTimer = setTimeout(() => { hint.hidden = true; }, 3200);
        }
        function toggleChatRecordMode() {
            chatRecordMode = chatRecordMode === "voice" ? "video" : "voice";
            chatRecordButton.classList.toggle("is-video-mode", chatRecordMode === "video" && !chatMessageInput?.value.trim());
            chatRecordButton.setAttribute("aria-label", chatRecordMode === "voice" ? "Удерживай для записи голосового" : "Удерживай для записи видеокружка");
            chatRecordButton.title = chatRecordMode === "voice" ? "Удерживай — голосовое · нажми — видеокружок" : "Удерживай — видеокружок · нажми — голосовое";
            showChatRecordModeHint();
        }
        // Keep the correct icon visible on the first render as well.
        chatRecordButton.classList.toggle("is-video-mode", chatRecordMode === "video");
        chatRecordButton.addEventListener("pointerdown",function(event) {
            if (event.button !== undefined && event.button !== 0) return;
            event.preventDefault();
            chatHoldPointerId = event.pointerId;
            chatHoldStartY = event.clientY;
            chatHoldStartX = event.clientX;
            chatHoldLocked = false;
            chatHoldStarted = false;
            chatHoldCancelled = false;
            try { chatRecordButton.setPointerCapture(event.pointerId); } catch (_) {}
            if (chatMessageInput?.value.trim()) return;
            chatHoldStartTask = (async function() {
                await new Promise(resolve => setTimeout(resolve,180));
                if (chatHoldPointerId !== event.pointerId || chatHoldCancelled) return;
                chatHoldStarted = true;
                chatRecordButton.classList.add("is-recording");
                if (chatRecordMode === "voice") await startChatVoiceRecording();
                else await startChatVideoNoteRecording();
                if (chatHoldCancelled && chatMediaRecorder?.state === "recording") {
                    chatMediaRecorder.stop();
                }
            })();
        });
        chatRecordButton.addEventListener("pointermove",function(event) {
            if (chatHoldPointerId !== event.pointerId || !chatHoldStarted || chatHoldLocked) return;
            if (chatHoldStartY - event.clientY > 65) {
                chatHoldLocked = true;
                chatRecordButton.classList.add("is-locked");
                const hint = document.getElementById("chat-recording-hint");
                if (hint) hint.textContent = "Запись зафиксирована";
                const lockHint = document.querySelector(".chat-recording-lock-hint");
                if (lockHint) lockHint.textContent = "Запись продолжается";
            }
            if (event.clientX < chatHoldStartX - 100) {
                chatHoldCancelled = true;
                chatHoldPointerId = null;
                if (chatMediaRecorder?.state === "recording") {
                    const recorder = chatMediaRecorder;
                    recorder.onstop = () => {
                        chatMediaStream?.getTracks().forEach(track=>track.stop());
                        chatVideoNoteStream?.getTracks().forEach(track=>track.stop());
                        chatMediaStream = null;
                        chatVideoNoteStream = null;
                        if (chatVideoNotePreview) chatVideoNotePreview.srcObject = null;
                        chatMediaChunks = [];
                        if (chatRecordingStatus) chatRecordingStatus.hidden = true;
                        if (chatVideoNoteStatus) chatVideoNoteStatus.hidden = true;
                    };
                    recorder.stop();
                }
                chatRecordButton.classList.remove("is-recording","is-locked");
            }
        });
        function finishChatHold(event) {
            if (chatHoldPointerId !== event.pointerId) return;
            chatHoldPointerId = null;
            if (!chatHoldStarted) {
                chatHoldCancelled = false;
                if (chatMessageInput?.value.trim()) {
                    chatComposeForm?.requestSubmit();
                } else {
                    toggleChatRecordMode();
                }
                chatHoldStartTask = null;
                return;
            }
            if (!chatHoldLocked && !chatHoldCancelled && chatMediaRecorder?.state === "recording") {
                chatMediaRecorder.stop();
            }
            chatRecordButton.classList.remove("is-recording","is-locked");
            chatHoldStartTask = null;
        }
        chatRecordButton.addEventListener("pointerup",finishChatHold);
        chatRecordButton.addEventListener("pointercancel",function(event) {
            if (chatHoldPointerId !== event.pointerId) return;
            chatHoldCancelled = true;
            chatHoldPointerId = null;
            if (chatMediaRecorder?.state === "recording") {
                const recorder = chatMediaRecorder;
                recorder.onstop = () => {
                    chatMediaStream?.getTracks().forEach(track=>track.stop());
                    chatVideoNoteStream?.getTracks().forEach(track=>track.stop());
                    chatMediaStream = null;
                    chatVideoNoteStream = null;
                    if (chatVideoNotePreview) chatVideoNotePreview.srcObject = null;
                    chatMediaChunks = [];
                    if (chatRecordingStatus) chatRecordingStatus.hidden = true;
                    if (chatVideoNoteStatus) chatVideoNoteStatus.hidden = true;
                };
                recorder.stop();
            }
            chatRecordButton.classList.remove("is-recording","is-locked");
            chatHoldStartTask = null;
        });
    }
    if (chatRecordingCancel) chatRecordingCancel.addEventListener("click",function(){ chatRecordButton?.classList.remove("is-recording","is-locked"); });
    if (chatVideoNoteCancel) chatVideoNoteCancel.addEventListener("click",function(){ chatRecordButton?.classList.remove("is-recording","is-locked"); });

    const chatKeyboardHide = document.getElementById("chat-keyboard-hide");
    if (chatMessageInput) {
        chatMessageInput.addEventListener("focus", () => document.body.classList.add("chat-keyboard-open"));
        chatMessageInput.addEventListener("blur", () => document.body.classList.remove("chat-keyboard-open"));
    }
    if (chatKeyboardHide) chatKeyboardHide.addEventListener("click", function () {
        chatMessageInput?.blur();
        document.body.classList.remove("chat-keyboard-open");
    });

    const chatComposeForm = document.getElementById("chat-compose-form");
    if (chatComposeForm) {
        chatComposeForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            if (!currentUser || !currentChatRoomId || !chatMessageInput) return;

            const body = chatMessageInput.value.trim();
            if (!body) return;
            if (!canSendStaffText()) {
                alert("Отправка текстовых сообщений сейчас запрещена настройками группы.");
                return;
            }

            const roomId = currentChatRoomId;
            const replyTo = pendingChatReply ? pendingChatReply.id : null;

            const optimisticId = "pending-" + Date.now() + "-" + Math.random().toString(36).slice(2,7);
            let optimisticRow = null;
            if (currentChatRoomId === roomId && chatMessages) {
                const empty = chatMessages.querySelector(".chat-empty-state");
                if (empty) empty.remove();
                optimisticRow = document.createElement("div");
                optimisticRow.className = "chat-message-row own chat-message-pending";
                optimisticRow.dataset.messageId = optimisticId;
                const bubble = document.createElement("div"); bubble.className = "chat-message-bubble";
                const bodyNode = document.createElement("p"); bodyNode.textContent = body;
                const footer = document.createElement("div"); footer.className = "chat-message-footer";
                const time = document.createElement("time"); time.className = "chat-message-time";
                time.textContent = new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
                footer.appendChild(time); bubble.append(bodyNode,footer); optimisticRow.appendChild(bubble);
                chatMessages.appendChild(optimisticRow); chatMessages.scrollTop = chatMessages.scrollHeight;
            }
            // Clear the composer immediately so another message can be typed while this one is sent.
            if (chatMessageInput.value.trim() === body) {
                chatMessageInput.value = "";
                updateChatRecordMode();
                chatMessageInput.focus({preventScroll:true});
            }
            const storySessionSend = currentChatRoomType === "session";
            const storySendButton = chatComposeForm.querySelector("button[type='submit']");
            let scriptedReplyCount = 0;
            if (storySessionSend) {
                chatMessageInput.disabled = true;
                if (storySendButton) storySendButton.disabled = true;
            }
            try {
                const { data: savedMessage, error } = await supabaseClient
                    .from("chat_messages")
                    .insert({room_id:roomId,sender_id:currentUser.id,body,reply_to:replyTo})
                    .select("id, created_at")
                    .single();
                if (error) throw error;
                if (optimisticRow && currentChatRoomId === roomId) {
                    optimisticRow.dataset.messageId = savedMessage.id;
                    optimisticRow.classList.remove("chat-message-pending");
                    const time = optimisticRow.querySelector(".chat-message-time");
                    if (time) time.textContent = new Date(savedMessage.created_at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
                }
                if (currentChatRoomId === roomId && (pendingChatReply?.id || null) === replyTo) clearChatReply();
                if (currentChatRoomId === roomId && currentChatRoomType === "session") {
                    const { data: storySession } = await supabaseClient.from("story_sessions").select("id").eq("room_id",roomId).maybeSingle();
                    if (storySession?.id) {
                        storyPlaybackInFlight.add(roomId);
                        try {
                            const engineResult = await supabaseClient.functions.invoke("story-engine",{body:{action:"player_message",session_id:storySession.id,player_message:body}});
                            if (engineResult.error || engineResult.data?.error) console.warn("Сюжетный движок:",engineResult.data?.error||engineResult.error);
                            scriptedReplyCount = Number(engineResult.data?.scripted_events_delivered || 0);
                        } finally {
                            storyPlaybackInFlight.delete(roomId);
                        }
                        if (currentChatRoomId === roomId) await loadChatMessages(roomId);
                    }
                }
                if (storySessionSend && scriptedReplyCount > 0) {
                    await new Promise(resolve=>setTimeout(resolve,Math.min(900+scriptedReplyCount*420,14000)));
                }
            } catch (error) {
                optimisticRow?.classList.add("chat-message-send-error");
                console.error("Ошибка отправки сообщения:", error);
                alert("Не удалось отправить сообщение. Попробуй ещё раз.");
            } finally {
                if (storySessionSend) {
                    chatMessageInput.disabled = false;
                    if (storySendButton) storySendButton.disabled = false;
                }
            }
        });
    }

    const finishSessionChatButton = document.getElementById("finish-session-chat-button");
    if (finishSessionChatButton) {
        finishSessionChatButton.addEventListener("click", async function () {
            if (!currentUser || !currentChatRoomId || currentChatRoomType !== "session") return;
            if (!["owner", "admin"].includes(currentRole)) return;

            const confirmed = window.confirm(
                "Завершить игровую сессию? Чат будет закрыт и сохранён в истории."
            );
            if (!confirmed) return;

            finishSessionChatButton.disabled = true;
            const roomIdToDelete = currentChatRoomId;
            const { error } = await supabaseClient.rpc("finish_session_chat", {
                p_room_id: roomIdToDelete
            });
            finishSessionChatButton.disabled = false;

            if (error) {
                console.error("Не удалось завершить сессию:", error);
                alert("Не удалось завершить сессию. Попробуй ещё раз.");
                return;
            }

            stopChatRealtime();
            currentChatRoomId = null;
            currentChatRoomType = null;
            currentChatRoom = null;
            document.body.classList.remove("chat-conversation-active");
            setChatTopbarHidden(false);
            if (chatMessages) chatMessages.textContent = "";
            if (chatConversationView) chatConversationView.style.display = "none";
            if (chatListView) chatListView.style.display = "block";
            finishSessionChatButton.style.display = "none";
            await loadChatRooms();
            alert("Сессия завершена. Временный чат закрыт и сохранён в архиве.");
        });
    }

    const storyArchiveOpenButton = document.getElementById("story-archive-open");
    const storyArchiveBackButton = document.getElementById("story-archive-back");
    if (storyArchiveOpenButton) storyArchiveOpenButton.addEventListener("click", async function() {
        if(currentRole!=="owner")return;
        storyArchiveOpenButton.style.display="none";
        if(chatRoomsList)chatRoomsList.style.display="none";
        const panel=document.getElementById("story-archive-panel");if(panel)panel.style.display="block";
        await loadStoryArchiveWeeks();
    });
    if (storyArchiveBackButton) storyArchiveBackButton.addEventListener("click", function() {
        const panel=document.getElementById("story-archive-panel");if(panel)panel.style.display="none";
        if(chatRoomsList)chatRoomsList.style.display="";
        if(storyArchiveOpenButton&&currentRole==="owner")storyArchiveOpenButton.style.display="flex";
    });

    const chatBackButton = document.getElementById("chat-back-to-list");
    if (chatBackButton) {
        chatBackButton.addEventListener("click", function () {
            stopChatRealtime();
            currentChatRoomId = null;
            currentChatRoomType = null;
            currentChatRoom = null;
            document.body.classList.remove("chat-conversation-active");
            setChatTopbarHidden(false);
            if (chatConversationView) chatConversationView.style.display = "none";
            if (chatListView) chatListView.style.display = "block";
            loadChatRooms();
        });
    }

    // =====================================
    // 5. ОКНО АВТОРИЗАЦИИ
    // =====================================

    function showAuth(message) {
        if (authOverlay) {
            authOverlay.style.display = "flex";
        }

        if (authMessage && message) {
            authMessage.textContent = message;
        }
    }

    function hideAuth() {
        if (authOverlay) {
            authOverlay.style.display = "none";
        }
    }

    if (authForm) {
        authForm.addEventListener("submit", function (event) {
            event.preventDefault();

            if (authMessage) {
                authMessage.textContent =
                    "Вход доступен через Telegram. Открой приложение из бота.";
            }
        });
    }

    // =====================================
    // 6. ЗАГРУЗКА TELEGRAM WEB APP
    // =====================================

    async function loadTelegramScript() {
        if (window.Telegram && window.Telegram.WebApp) {
            return;
        }

        await new Promise(function (resolve) {
            let script = document.querySelector(
                'script[src="https://telegram.org/js/telegram-web-app.js"]'
            );

            if (script) {
                if (window.Telegram && window.Telegram.WebApp) {
                    resolve();
                    return;
                }

                script.addEventListener("load", resolve, { once: true });
                script.addEventListener("error", resolve, { once: true });
                return;
            }

            script = document.createElement("script");
            script.src = "https://telegram.org/js/telegram-web-app.js";
            script.async = true;
            script.onload = resolve;
            script.onerror = resolve;

            document.head.appendChild(script);
        });
    }

    // =====================================
    // 7. АВТОРИЗАЦИЯ ЧЕРЕЗ TELEGRAM
    // =====================================

    async function loginWithTelegram(initData) {
        const { data, error } =
            await supabaseClient.functions.invoke("telegram-auth", {
                body: {
                    initData: initData
                }
            });

        if (error) {
            console.error("Ошибка Telegram-функции:", error);
            let serverMessage = data?.error;
            if (!serverMessage && error.context?.clone) {
                try {
                    const responseBody = await error.context.clone().json();
                    serverMessage = responseBody?.error;
                } catch (_) {}
            }
            throw new Error(
                serverMessage ||
                error.message ||
                "Не удалось связаться с сервером"
            );
        }

        if (!data || !data.token_hash) {
            throw new Error(
                data?.error ||
                "Сервер не вернул данные для входа"
            );
        }

        const { data: authData, error: authError } =
            await supabaseClient.auth.verifyOtp({
                token_hash: data.token_hash,
                type: "magiclink"
            });

        if (authError) {
            throw authError;
        }

        if (!authData.user) {
            throw new Error("Не удалось получить аккаунт пользователя");
        }

        return {
            user: authData.user,
            profile: data.profile || null,
            role: data.app_role || null
        };
    }

    // =====================================
    // 8. ПОЛУЧЕНИЕ ДАННЫХ TELEGRAM
    // =====================================

    function getTelegramUser(initData) {
        try {
            const telegramApp = window.Telegram?.WebApp;

            if (telegramApp?.initDataUnsafe?.user) {
                return telegramApp.initDataUnsafe.user;
            }

            const params = new URLSearchParams(initData);
            const userData = params.get("user");

            return userData ? JSON.parse(userData) : null;

        } catch (error) {
            console.error("Не удалось получить данные Telegram:", error);
            return null;
        }
    }

    // =====================================
    // 9. ПРОФИЛЬ И РОЛЬ
    // =====================================

    async function loadUserData(user, initialProfile = null, initialRole = null) {
        // telegram-auth уже возвращает проверенный профиль и роль.
        // Используем их сразу, не выполняя повторные запросы к тем же таблицам.
        let profile = initialProfile;
        let role = initialRole;

        if (!profile || !role) {
            const [profileResult, roleResult] = await Promise.all([
                supabaseClient
                    .from("profiles")
                    .select("username, avatar_url, is_blocked, role, is_active")
                    .eq("id", user.id)
                    .maybeSingle(),
                supabaseClient
                    .from("user_roles")
                    .select("role")
                    .eq("user_id", user.id)
                    .maybeSingle()
            ]);

            const { data: fetchedProfile, error: profileError } = profileResult;
            if (profileError) {
                console.error("Ошибка загрузки профиля:", profileError.message);
                throw new Error("Не удалось загрузить профиль");
            }
            profile = fetchedProfile;
            const { data: roleRecord, error: roleError } = roleResult;
            if (roleError) {
                console.error("Ошибка загрузки роли:", roleError.message);
                throw new Error("Не удалось проверить права пользователя");
            }
            role = roleRecord?.role || profile?.role || "user";
        }

        const error = null;
        if (error) {
            console.error("Ошибка загрузки профиля:", error.message);
            throw new Error("Не удалось загрузить профиль");
        }
        if (!profile) {
            throw new Error("Профиль пользователя не найден");
        }
        const detectedTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
        const { data: savedTimeZoneRow, error: timeZoneReadError } = await supabaseClient
            .from("profiles").select("timezone").eq("id", user.id).maybeSingle();
        if (timeZoneReadError) console.warn("Не удалось прочитать часовой пояс:", timeZoneReadError.message);
        profile = { ...profile, timezone: savedTimeZoneRow?.timezone || detectedTimeZone };
        if (!savedTimeZoneRow?.timezone) {
            const { error: timeZoneSaveError } = await supabaseClient
                .from("profiles").update({ timezone: detectedTimeZone }).eq("id", user.id);
            if (timeZoneSaveError) console.warn("Не удалось сохранить часовой пояс:", timeZoneSaveError.message);
        }
        if (profile.is_blocked === true) {
            throw new Error("Этот аккаунт заблокирован. Доступ к приложению закрыт.");
        }
        if (profile.is_active === false) {
            throw new Error("Игровой аккаунт неактивен. Открой приложение через Telegram, чтобы зарегистрироваться снова.");
        }

        currentUser = user;
        currentRole = user.id === PLATFORM_OWNER_ID ? "owner" : (role || profile.role || "user");
        // Аккаунт владельца всегда проходит мимо профилактического экрана.
        if (maintenanceOverlay) maintenanceOverlay.hidden = true;
        if (currentRole !== "owner") refreshMaintenanceMode();
        if (accountAccessChannel) {
            supabaseClient.removeChannel(accountAccessChannel);
            accountAccessChannel = null;
        }
        accountAccessChannel = supabaseClient.channel("account-access-" + user.id)
            .on("postgres_changes", {
                event: "UPDATE",
                schema: "public",
                table: "profiles",
                filter: "id=eq." + user.id
            }, async payload => {
                if (payload.new?.is_blocked === true || payload.new?.is_active === false) {
                    blockedSignOutInProgress = true;
                    await supabaseClient.auth.signOut({ scope: "local" });
                    currentUser = null;
                    currentRole = "user";
                    if (maintenanceOverlay) maintenanceOverlay.hidden = true;
                    updateChatNavVisibility();
                    showAuth(payload.new?.is_blocked === true
                        ? "Этот аккаунт заблокирован. Доступ к приложению закрыт."
                        : "Игровой аккаунт завершён. Открой приложение через Telegram, чтобы войти снова.");
                }
            })
            .subscribe();
        markCurrentUserActive();

        // Сразу выставляем видимость по уже подтверждённой роли.
        const chatsNavButton = document.getElementById("chats-nav-button");
        if (chatsNavButton) {
            chatsNavButton.hidden = !(currentUser && ["owner", "admin", "actor"].includes(currentRole));
        }

        // Ошибка необязательной отрисовки профиля не должна прерывать вход
        // и блокировать открытие главной страницы.
        try {
            updateProfileDisplay(profile);
        } catch (displayError) {
            console.warn("Не удалось обновить элементы профиля:", displayError);
        }
        return profile;
    }

    function setProfileNicknameEditMode(editing) {
        const editor = document.querySelector("#profile-page .profile-nickname-editor");
        const input = document.getElementById("profile-nickname-input");
        const display = document.getElementById("profile-nickname-display");
        const button = document.getElementById("save-profile-nickname");
        if (!editor || !input || !display || !button) return;
        editor.classList.toggle("is-editing", editing);
        input.hidden = !editing;
        display.hidden = editing;
        button.textContent = editing ? "✓" : "✎";
        button.setAttribute("aria-label", editing ? "Сохранить псевдоним" : "Изменить псевдоним");
        if (editing) {
            input.value = display.dataset.value || "";
            input.focus();
            input.select();
        }
    }

    const PROFILE_TIME_ZONE_GROUPS = [
        { label: "Россия", zones: [
            ["Калининград","Europe/Kaliningrad"],["Москва · Санкт-Петербург","Europe/Moscow"],
            ["Самара · Ижевск","Europe/Samara"],["Екатеринбург · Челябинск · Уфа · Пермь","Asia/Yekaterinburg"],
            ["Омск","Asia/Omsk"],["Новосибирск · Барнаул · Томск","Asia/Novosibirsk"],
            ["Красноярск · Кемерово","Asia/Krasnoyarsk"],["Иркутск · Улан-Удэ","Asia/Irkutsk"],
            ["Якутск","Asia/Yakutsk"],["Владивосток · Хабаровск","Asia/Vladivostok"],
            ["Магадан · Южно-Сахалинск","Asia/Magadan"],["Петропавловск-Камчатский · Анадырь","Asia/Kamchatka"]
        ]},
        { label: "Украина и Беларусь", zones: [
            ["Киев","Europe/Kyiv"],["Минск","Europe/Minsk"]
        ]},
        { label: "Казахстан и Центральная Азия", zones: [
            ["Астана · Алматы","Asia/Almaty"],["Актау · Атырау","Asia/Aqtau"],
            ["Ташкент","Asia/Tashkent"],["Бишкек","Asia/Bishkek"]
        ]},
        { label: "Кавказ и Молдова", zones: [
            ["Ереван","Asia/Yerevan"],["Баку","Asia/Baku"],["Тбилиси","Asia/Tbilisi"],["Кишинёв","Europe/Chisinau"]
        ]},
        { label: "Прибалтика", zones: [
            ["Таллин","Europe/Tallinn"],["Рига","Europe/Riga"],["Вильнюс","Europe/Vilnius"]
        ]}
    ];

    function getTimeZoneOffsetLabel(timeZone) {
        try {
            const value = new Intl.DateTimeFormat("ru-RU", {
                timeZone, timeZoneName: "longOffset"
            }).formatToParts(new Date()).find(part => part.type === "timeZoneName")?.value || "GMT";
            return value.replace(/^GMT$/, "UTC+00:00").replace(/^GMT([+-])/, "UTC$1");
        } catch (_) {
            return "";
        }
    }

    function populateProfileTimeZoneOptions(select, selectedTimeZone) {
        const currentValue = selectedTimeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
        select.textContent = "";
        PROFILE_TIME_ZONE_GROUPS.forEach(group => {
            const optgroup = document.createElement("optgroup");
            optgroup.label = group.label;
            group.zones.forEach(([city, zone]) => {
                const option = document.createElement("option");
                option.value = zone;
                option.textContent = city + " (" + getTimeZoneOffsetLabel(zone) + ")";
                optgroup.appendChild(option);
            });
            select.appendChild(optgroup);
        });
        if (![...select.options].some(option => option.value === currentValue)) {
            const optgroup = document.createElement("optgroup");
            optgroup.label = "Другой часовой пояс";
            const option = document.createElement("option");
            option.value = currentValue;
            option.textContent = currentValue + " (" + getTimeZoneOffsetLabel(currentValue) + ") · определён автоматически";
            optgroup.appendChild(option);
            select.appendChild(optgroup);
        }
    }

    function updateProfileDisplay(profile) {
        const previousTimeZone = currentProfile?.timezone;
        const username = profile.username || profile.pseudonym || "";
        const timezoneSelect = document.getElementById("profile-timezone-select");
        const profileTimeZone = profile.timezone || previousTimeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
        currentProfile = { ...profile, timezone: profileTimeZone };
        if (timezoneSelect) {
            populateProfileTimeZoneOptions(timezoneSelect, profileTimeZone);
            timezoneSelect.value = profileTimeZone;
        }

        const nicknameInput = document.getElementById("profile-nickname-input");
        const nicknameDisplay = document.getElementById("profile-nickname-display");
        if (nicknameInput && document.activeElement !== nicknameInput) nicknameInput.value = username;
        if (nicknameDisplay) {
            nicknameDisplay.textContent = username || "Введите псевдоним…";
            nicknameDisplay.dataset.value = username;
        }
        if (nicknameInput && !document.querySelector("#profile-page .profile-nickname-editor")?.classList.contains("is-editing")) {
            nicknameInput.value = username;
        }

        const roleNames = {
            owner: "Владелец",
            admin: "Администратор",
            actor: "Актёр",
            author: "Автор",
            user: "Игрок"
        };
        const roleBadge = document.getElementById("profile-role-badge");
        if (roleBadge) {
            roleBadge.textContent = roleNames[currentRole] || "Игрок";
            roleBadge.dataset.role = currentRole;
        }

        const ownerStatsRefresh = document.getElementById("owner-stats-refresh");
    if (ownerStatsRefresh) ownerStatsRefresh.addEventListener("click", loadOwnerDashboardStats);

    const ownerPanelButton = document.getElementById("owner-panel-button");
        if (ownerPanelButton) {
            const panelRoles = ["owner", "admin", "actor", "author"];
            ownerPanelButton.style.display = panelRoles.includes(currentRole) ? "flex" : "none";
            ownerPanelButton.textContent = currentRole === "owner" ? "Панель владельца"
                : currentRole === "admin" ? "Панель администратора"
                : currentRole === "actor" ? "Панель актёра"
                : currentRole === "author" ? "Авторская студия" : "";
        }
        const isPlayer = currentRole === "user";
        const completedCard = document.getElementById("profile-completed-open");
        const completedList = document.getElementById("profile-completed-list");
        const bookingsCard = document.getElementById("profile-bookings-open");
        const bookingsList = document.getElementById("profile-bookings-list");
        const privateCard = document.getElementById("profile-private-telegram");
        if (completedCard) completedCard.style.display = isPlayer ? "flex" : "none";
        if (completedList && !isPlayer) completedList.hidden = true;
        if (bookingsCard) bookingsCard.style.display = isPlayer ? "flex" : "none";
        if (bookingsList && !isPlayer) bookingsList.hidden = true;
        if (privateCard) privateCard.hidden = currentRole !== "owner";
        if (currentRole === "owner") loadOwnerPrivateTelegramData();

        updateChatNavVisibility();

        const avatar = document.getElementById("profile-avatar-button");
        if (avatar) {
            if (profile.avatar_url) {
                avatar.style.backgroundImage = "url('" + String(profile.avatar_url).replace(/['()\\]/g, "") + "')";
                avatar.classList.add("has-photo");
                if (avatar.firstChild) avatar.firstChild.textContent = "";
            } else {
                avatar.style.backgroundImage = "";
                avatar.classList.remove("has-photo");
                if (avatar.firstChild) avatar.firstChild.textContent = username.charAt(0).toUpperCase() || "V";
            }
        }
        if (currentRole === "user") loadCompletedStories();
    }

    async function loadOwnerPrivateTelegramData() {
        if (currentRole !== "owner" || !currentUser) return;
        const card = document.getElementById("profile-private-telegram");
        if (!card) return;
        const { data, error } = await supabaseClient.from("profiles")
            .select("telegram_username, telegram_id")
            .eq("id", currentUser.id).maybeSingle();
        if (error) {
            console.error("Не удалось загрузить личные Telegram-данные:", error);
            return;
        }
        const username = document.getElementById("profile-private-username");
        const id = document.getElementById("profile-private-id");
        if (username) username.textContent = data?.telegram_username ? "@" + data.telegram_username : "Не указан";
        if (id) id.textContent = data?.telegram_id ? String(data.telegram_id) : "Не указан";
    }

    async function loadMyBookings() {
        if (!currentUser || currentRole !== "user") return;
        const list = document.getElementById("profile-bookings-items");
        if (!list) return;
        list.textContent = "Загружаем записи…";
        const { data, error } = await supabaseClient.from("bookings")
            .select("id,status,created_at,stories(title),schedule_slots(start_at,end_at)")
            .eq("user_id", currentUser.id)
            .not("status", "in", '("completed","cancelled","canceled")')
            .order("created_at", { ascending: false });
        if (error) {
            console.error("Не удалось загрузить записи пользователя:", error);
            list.textContent = "Не удалось загрузить записи. Попробуй обновить страницу.";
            return;
        }
        list.textContent = "";
        if (!data?.length) {
            list.textContent = "Пока нет активных записей на квесты.";
            return;
        }
        data.forEach(booking => {
            const item = document.createElement("article");
            item.className = "profile-booking-item";
            const title = document.createElement("strong");
            title.textContent = booking.stories?.title || "Квест";
            const slot = booking.schedule_slots;
            const details = document.createElement("small");
            if (slot?.start_at) {
                details.textContent = formatAppDateTime(slot.start_at, { dateStyle:"long", timeStyle:"short" }) +
                    (slot.end_at ? " — " + formatAppDateTime(slot.end_at, {hour:"2-digit",minute:"2-digit"}) : "");
            } else {
                details.textContent = "Дата и время уточняются";
            }
            const status=document.createElement("small");
            status.className="profile-booking-status";
            status.textContent=booking.status==="pending"?"Заявка ожидает подтверждения":"Запись подтверждена";
            item.append(title, details, status);
            list.appendChild(item);
        });
    }

    async function loadActorPanelData() {
        if (!currentUser || currentRole !== "actor") return;
        const availabilityList = document.getElementById("actor-availability-list");
        const workList = document.getElementById("actor-work-list");
        if (availabilityList) availabilityList.textContent = "Загружаем график…";
        if (workList) workList.textContent = "Загружаем расписание…";
        const [availabilityResult, workResult] = await Promise.all([
            supabaseClient.from("actor_availability")
                .select("id,start_at,end_at").eq("actor_id", currentUser.id)
                .gte("end_at", new Date().toISOString()).order("start_at", {ascending:true}),
            supabaseClient.from("session_actor_assignments")
                .select("id,character_name,bookings(status,stories(title),schedule_slots(start_at,end_at))")
                .eq("actor_id", currentUser.id).order("created_at", {ascending:false})
        ]);
        if (availabilityList) {
            availabilityList.textContent = "";
            if (availabilityResult.error) {
                console.error("Ошибка графика актёра:", availabilityResult.error);
                availabilityList.textContent = "Не удалось загрузить доступность.";
            } else if (!availabilityResult.data?.length) {
                availabilityList.textContent = "Свободные интервалы пока не указаны.";
            } else availabilityResult.data.forEach(entry => {
                const item = document.createElement("article");
                item.className = "actor-data-item";
                const start = new Date(entry.start_at), end = new Date(entry.end_at);
                const title = document.createElement("strong");
                title.textContent = start.toLocaleDateString("ru-RU",{dateStyle:"long"});
                const detail = document.createElement("small");
                detail.textContent = start.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}) + " — " + end.toLocaleString("ru-RU",{dateStyle:"short",timeStyle:"short"});
                item.append(title,detail);
                const remove=document.createElement("button"); remove.type="button"; remove.textContent="Удалить интервал";
                remove.addEventListener("click",async()=>{
                    remove.disabled=true;
                    const result=await supabaseClient.from("actor_availability").delete().eq("id",entry.id).eq("actor_id",currentUser.id);
                    if(result.error){alert(result.error.message||"Не удалось удалить интервал.");remove.disabled=false;}
                    else loadActorPanelData();
                });
                item.appendChild(remove);
                availabilityList.appendChild(item);
            });
        }
        if (workList) {
            workList.textContent = "";
            if (workResult.error) {
                console.error("Ошибка расписания актёра:", workResult.error);
                workList.textContent = "Не удалось загрузить историю назначений.";
            } else if (!workResult.data?.length) {
                workList.textContent = "Назначенных квестов пока нет.";
            } else workResult.data.forEach(entry => {
                const booking = entry.bookings;
                const slot = booking?.schedule_slots;
                const item = document.createElement("article");
                item.className = "actor-data-item";
                const title = document.createElement("strong");
                title.textContent = booking?.stories?.title || "Игровой квест";
                const detail = document.createElement("small");
                detail.textContent = (slot?.start_at ? new Date(slot.start_at).toLocaleString("ru-RU",{dateStyle:"long",timeStyle:"short"}) : "Дата уточняется") +
                    (entry.character_name ? " · Роль: " + entry.character_name : "") +
                    (booking?.status === "completed" ? " · Проведён" : " · Запланирован");
                item.append(title,detail);
                workList.appendChild(item);
            });
        }
    }

    async function loadCompletedStories() {
        if (!currentUser) return;
        const countNode = document.getElementById("profile-completed-count");
        const listNode = document.getElementById("profile-completed-items");
        if (!countNode || !listNode) return;
        const { data, error } = await supabaseClient.from("bookings")
            .select("id, story_id, status, stories(id, title, description, genre, duration_minutes)")
            .eq("user_id", currentUser.id).eq("status", "completed")
            .order("created_at", { ascending: false });
        if (error) {
            console.error("Не удалось загрузить пройденные истории:", error);
            listNode.textContent = "Не удалось загрузить историю прохождений.";
            return;
        }
        const completed = data || [];
        countNode.textContent = String(completed.length);
        listNode.textContent = "";
        if (!completed.length) {
            const empty = document.createElement("p");
            empty.textContent = "Пока нет пройденных историй.";
            listNode.appendChild(empty);
            return;
        }
        completed.forEach(booking => {
            const story = booking.stories;
            if (!story) return;
            const link = document.createElement("button");
            link.type = "button";
            link.className = "profile-completed-story";
            link.textContent = story.title || "История";
            link.addEventListener("click", () => {
                document.getElementById("detail-title").textContent = story.title || "История";
                document.getElementById("detail-description").textContent = story.description || "Описание пока не добавлено.";
                document.getElementById("detail-genre").textContent = Array.isArray(story.genre) ? story.genre.join(" · ") : (story.genre || "ИСТОРИЯ");
                document.getElementById("detail-duration").textContent = story.duration_minutes ? story.duration_minutes + " минут" : "Уточняется";
                showPage(storyPage);
            });
            listNode.appendChild(link);
        });
    }

    // =====================================
    // 10. ОКНО СОЗДАНИЯ ПСЕВДОНИМА
    // =====================================

    function createPseudonymStyles() {
        if (document.getElementById("pseudonym-styles")) return;

        const style = document.createElement("style");
        style.id = "pseudonym-styles";

        style.textContent = `
            #pseudonym-overlay {
                position: fixed;
                inset: 0;
                z-index: 99999;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 22px;
                background: rgba(10, 9, 12, 0.94);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                box-sizing: border-box;
            }

            .pseudonym-card {
                width: 100%;
                max-width: 390px;
                padding: 32px 24px;
                box-sizing: border-box;
                border: 1px solid rgba(215, 203, 220, 0.22);
                border-radius: 22px;
                background: linear-gradient(
                    145deg,
                    #29242e,
                    #100e12 75%
                );
                box-shadow: 0 18px 60px rgba(0, 0, 0, 0.45);
                text-align: center;
                color: #f5f2f7;
            }

            .pseudonym-symbol {
                margin-bottom: 18px;
                font-size: 30px;
                color: #d7cbdc;
            }

            .pseudonym-title {
                margin: 0 0 12px;
                font-family: Georgia, serif;
                font-size: 26px;
                font-weight: normal;
                color: #f5f2f7;
            }

            .pseudonym-description {
                margin: 0 0 25px;
                font-size: 14px;
                line-height: 1.6;
                color: #a39ba9;
            }

            .pseudonym-input {
                display: block;
                width: 100%;
                height: 50px;
                padding: 0 15px;
                margin-bottom: 12px;
                box-sizing: border-box;
                border: 1px solid rgba(215, 203, 220, 0.25);
                border-radius: 12px;
                outline: none;
                background: rgba(255, 255, 255, 0.045);
                color: #f5f2f7;
                font-size: 16px;
                text-align: center;
            }

            .pseudonym-input:focus {
                border-color: #d7cbdc;
            }

            .pseudonym-input::placeholder {
                color: #817986;
            }

            .pseudonym-hint {
                min-height: 18px;
                margin: 0 0 18px;
                font-size: 12px;
                color: #a39ba9;
            }

            .pseudonym-error {
                color: #d9a8b7;
            }

            .pseudonym-submit {
                display: block;
                width: 100%;
                min-height: 50px;
                border: 0;
                border-radius: 12px;
                background: linear-gradient(110deg, #d7cbdc, #b9aebe);
                color: #17121a;
                font-size: 15px;
                font-weight: 600;
                cursor: pointer;
            }

            .pseudonym-submit:disabled {
                opacity: 0.6;
                cursor: wait;
            }
        `;

        document.head.appendChild(style);
    }

    // Проверка псевдонима на нецензурную лексику.
    function containsProfanity(value) {
        const normalize = function (text) {
            return text.toLowerCase()
                .normalize("NFKD")
                .replace(/[ё]/g, "е")
                .replace(/[0]/g, "о")
                .replace(/[1!]/g, "и")
                .replace(/[3]/g, "з")
                .replace(/[4]/g, "ч")
                .replace(/[6]/g, "б")
                .replace(/[7]/g, "т")
                .replace(/[@]/g, "а")
                .replace(/[^\p{L}\p{N}]/gu, "");
        };

        const lookalikes = value.toLowerCase()
            .replace(/[a]/g, "а").replace(/[c]/g, "с")
            .replace(/[e]/g, "е").replace(/[o]/g, "о")
            .replace(/[p]/g, "р").replace(/[x]/g, "х")
            .replace(/[y]/g, "у").replace(/[k]/g, "к")
            .replace(/[m]/g, "м").replace(/[t]/g, "т")
            .replace(/[h]/g, "н");

        const text = normalize(value);
        const mixedText = normalize(lookalikes);
        const russianRoots = [
            "хуй", "хуе", "хуя", "хуи", "хуйн", "хер",
            "пизд", "пезд", "еба", "ебл", "ебн", "ебу", "ебо", "ебт",
            "бля", "бляд", "мудил", "мудоз", "гандон", "залуп",
            "шлюх", "сука", "сучар", "пидор", "пидар", "педик",
            "долбо", "чмош", "мраз", "гнид", "выбляд", "уеб",
            "заеб", "наеб", "охуе", "охуи", "нахуй", "похуй"
        ];
        const englishRoots = [
            "fuck", "fck", "shit", "bitch", "dick", "cunt",
            "asshole", "motherfucker", "bastard", "whore",
            "hui", "huy", "pizd", "pizda", "ebat", "blya",
            "suka", "nahui", "pohui", "zalupa", "pidor", "mudak"
        ];

        return russianRoots.some(root =>
            text.includes(root) || mixedText.includes(root)
        ) || englishRoots.some(root => text.includes(root));
    }

    function showPseudonymWindow(user, currentNickname = "", isEdit = false, userReadyPromise = null) {
        return new Promise(function (resolve) {
            createPseudonymStyles();

            const oldOverlay = document.getElementById("pseudonym-overlay");
            const useEarlyOverlay = !!(
                oldOverlay &&
                oldOverlay.dataset.earlyWelcome === "1" &&
                !isEdit
            );
            const overlay = useEarlyOverlay ? oldOverlay : document.createElement("div");

            if (!useEarlyOverlay) {
                if (oldOverlay) oldOverlay.remove();
                overlay.id = "pseudonym-overlay";
                overlay.innerHTML = `
                    <div class="pseudonym-card">
                        <div class="pseudonym-symbol">✧</div>
                        <h2 class="pseudonym-title">${isEdit ? "Измени псевдоним" : "Добро пожаловать!"}</h2>
                        <p class="pseudonym-description">${isEdit
                            ? "Укажи новое имя, под которым тебя будут видеть игроки."
                            : "Введи свой псевдоним, под которым тебя будут знать в VISHERAL STORIES."}</p>
                        <form id="pseudonym-form">
                            <input class="pseudonym-input" id="pseudonym-input" type="text"
                                maxlength="20" minlength="3" placeholder="Введите свой псевдоним"
                                value="${currentNickname.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"
                                autocomplete="nickname" required>
                            <p class="pseudonym-hint" id="pseudonym-hint">От 3 до 20 символов. Буквы, цифры и _</p>
                            <button class="pseudonym-submit" id="pseudonym-submit" type="submit">
                                ${isEdit ? "Сохранить изменения" : "Продолжить"}
                            </button>
                        </form>
                    </div>
                `;
                document.body.appendChild(overlay);
            } else {
                const earlyInput = overlay.querySelector("#pseudonym-input");
                if (earlyInput && currentNickname) earlyInput.value = currentNickname;
            }

            const form = overlay.querySelector("#pseudonym-form");
            const input = overlay.querySelector("#pseudonym-input");
            const hint = overlay.querySelector("#pseudonym-hint");
            const button = overlay.querySelector("#pseudonym-submit");

            input.focus();

            form.addEventListener("submit", async function (event) {
                event.preventDefault();

                const nickname = input.value.trim();

                if (!/^[\p{L}\p{N}_]{3,20}$/u.test(nickname)) {
                    hint.textContent =
                        "Используй 3–20 символов: буквы, цифры или _";
                    hint.classList.add("pseudonym-error");
                    return;
                }

                if (containsProfanity(nickname)) {
                    hint.textContent =
                        "Этот псевдоним содержит недопустимые слова. Придумай другое имя.";
                    hint.classList.add("pseudonym-error");
                    return;
                }

                button.disabled = true;
                button.textContent = user ? "Сохраняем..." : "Подключаем аккаунт...";
                hint.textContent = "";

                try {
                    const targetUser = user || (userReadyPromise ? await userReadyPromise : null);
                    if (!targetUser?.id) {
                        throw new Error("Не удалось подтвердить игровой аккаунт. Попробуй ещё раз.");
                    }

                    const { data, error } = await supabaseClient
                        .from("profiles")
                        .update({ username: nickname })
                        .eq("id", targetUser.id)
                        .select("username, avatar_url")
                        .single();

                    if (error) throw error;

                    overlay.remove();
                    resolve(data);

                } catch (error) {
                    console.error("Ошибка сохранения псевдонима:", error);

                    hint.textContent =
                        "Не удалось сохранить псевдоним. Попробуй ещё раз.";
                    hint.classList.add("pseudonym-error");

                    button.disabled = false;
                    button.textContent = isEdit ? "Сохранить изменения" : "Продолжить";
                }
            });
        });
    }

    // =====================================
    // 11. ПРОВЕРКА: НУЖЕН ЛИ ПСЕВДОНИМ
    // =====================================

    async function ensurePseudonym(user, initData, profile) {
        // Владелец не проходит игровую регистрацию и не должен ждать выбора
        // псевдонима: его профиль уже создан и подтверждён администратором.
        if (user?.id === PLATFORM_OWNER_ID) {
            if (earlyPseudonymPromptPromise) {
                document.getElementById("pseudonym-overlay")?.remove();
                earlyPseudonymPromptPromise = null;
                resolveEarlyPseudonymUser?.(null);
                resolveEarlyPseudonymUser = null;
            }
            return profile;
        }

        const telegramUser = getTelegramUser(initData);

        if (!telegramUser) {
            return profile;
        }

        const telegramUsername = telegramUser.username || "";
        const telegramFirstName = telegramUser.first_name || "";
        const savedUsername = profile.username || "";

        // При регистрации сервер временно записывает имя Telegram.
        // Если оно всё ещё стоит в профиле, значит псевдоним
        // пользователь ещё не выбирал.
        const needsPseudonym =
            !savedUsername ||
            savedUsername === telegramUsername ||
            savedUsername === telegramFirstName ||
            savedUsername === "user";

        if (!needsPseudonym) {
            if (earlyPseudonymPromptPromise) {
                document.getElementById("pseudonym-overlay")?.remove();
                earlyPseudonymPromptPromise = null;
                resolveEarlyPseudonymUser?.(null);
                resolveEarlyPseudonymUser = null;
            }
            return profile;
        }

        if (earlyPseudonymPromptPromise) {
            return await earlyPseudonymPromptPromise;
        }
        return await showPseudonymWindow(user);
    }

    // =====================================
    // 12. ПРОВЕРКА ТЕКУЩЕГО TELEGRAM-АККАУНТА
    // =====================================

    async function checkSession() {
        telegramAuthInProgress = true;
        currentUser = null;
        currentRole = "user";
        updateChatNavVisibility();

        showAuth("Проверяем аккаунт Telegram...");

        // После явного выхода из игрового аккаунта сразу показываем форму псевдонима.
        // Сохранение будет ждать подтверждённого Supabase-пользователя в фоне.
        try {
            if (localStorage.getItem("vish_pending_pseudonym") === "1") {
                const readyUser = new Promise(resolve => {
                    resolveEarlyPseudonymUser = resolve;
                });
                earlyPseudonymPromptPromise = showPseudonymWindow(null, "", false, readyUser);
            }
        } catch (storageError) {
            console.warn("Не удалось прочитать флаг приветственного окна:", storageError);
        }

        try {
            await loadTelegramScript();

            const telegramApp = window.Telegram?.WebApp;

            if (telegramApp && telegramApp.ready) {
                telegramApp.ready();
            }

            const initData = telegramApp?.initData;

            if (!initData) {
                const { data } =
                    await supabaseClient.auth.getSession();

                if (data.session) {
                    await supabaseClient.auth.signOut({
                        scope: "local"
                    });
                }

                showAuth(
                    "Открой VISHERAL STORIES через Telegram-бота."
                );

                return;
            }

            // Telegram initData — источник идентификации для этого входа.
            // Не выполняем лишний последовательный getSession/signOut перед
            // серверной проверкой: это добавляло ещё один сетевой круг.
            const loginResult = await loginWithTelegram(initData);
            const user = loginResult.user;
            resolveEarlyPseudonymUser?.(user);
            resolveEarlyPseudonymUser = null;

            let profile = null;

            if (user.id === PLATFORM_OWNER_ID) {
                // Сначала открываем владельцу приложение сразу после подтверждения
                // Telegram/Supabase. Загрузка часового пояса и прочих данных профиля
                // не должна блокировать доступ к главной странице.
                currentUser = user;
                currentRole = "owner";
                if (maintenanceOverlay) maintenanceOverlay.hidden = true;
                hideAuth();
                showHome();
                updateChatNavVisibility();
                earlyPseudonymPromptPromise = null;
                try { localStorage.removeItem("vish_pending_pseudonym"); } catch (_) {}

                try {
                    profile = await loadUserData(user, loginResult.profile, "owner");
                    currentProfile = profile;
                    try { updateProfileDisplay(profile); }
                    catch (displayError) { console.warn("Ошибка отображения профиля владельца:", displayError); }
                } catch (ownerProfileError) {
                    // Не закрываем уже открытую главную из-за вторичной ошибки профиля.
                    console.error("Дополнительная загрузка профиля владельца не удалась:", ownerProfileError);
                }
            } else {
                profile = await loadUserData(
                    user,
                    loginResult.profile,
                    loginResult.role
                );

                // Сохраняем и отображаем профиль сразу после получения данных сервера,
                // не дожидаясь закрытия приветственного окна с выбором псевдонима.
                currentProfile = profile;
                try {
                    updateProfileDisplay(profile);
                } catch (displayError) {
                    console.warn("Ошибка отрисовки профиля при входе:", displayError);
                }

                hideAuth();
                profile = await ensurePseudonym(user, initData, profile);
                earlyPseudonymPromptPromise = null;
                try { localStorage.removeItem("vish_pending_pseudonym"); } catch (_) {}
                try {
                    updateProfileDisplay(profile);
                } catch (displayError) {
                    console.warn("Ошибка обновления профиля после регистрации:", displayError);
                }

                if (pendingProfileOpen) {
                    showProfile();
                } else {
                    showHome();
                }
                updateChatNavVisibility();
            }

        } catch (error) {
            console.error("Ошибка авторизации:", error);
            resolveEarlyPseudonymUser?.(null);
            resolveEarlyPseudonymUser = null;
            if (earlyPseudonymPromptPromise) {
                document.getElementById("pseudonym-overlay")?.remove();
                earlyPseudonymPromptPromise = null;
            }

            currentUser = null;
            currentProfile = null;
            currentRole = "user";
            updateChatNavVisibility();

            showAuth(error.message || "Ошибка авторизации");

        } finally {
            telegramAuthInProgress = false;

            // Аварийное восстановление владельца: если Telegram-вход завершился,
            // но основной сценарий прервался на промежуточном шаге, восстанавливаем
            // подтверждённую Supabase-сессию и не оставляем владельца на auth-overlay.
            if (!currentUser) {
                try {
                    const { data: recovered } = await supabaseClient.auth.getUser();
                    if (recovered?.user?.id === PLATFORM_OWNER_ID) {
                        currentUser = recovered.user;
                        currentRole = "owner";
                        if (maintenanceOverlay) maintenanceOverlay.hidden = true;
                        try {
                            currentProfile = await loadUserData(recovered.user, null, "owner");
                        } catch (profileRecoveryError) {
                            console.warn("Профиль владельца будет загружен отдельно:", profileRecoveryError);
                        }
                        hideAuth();
                    }
                } catch (recoveryError) {
                    console.warn("Не удалось восстановить сессию владельца:", recoveryError);
                }
            }

            // После авторизации владельца всегда повторно запускаем загрузку
            // главной и её данных. Ошибка одного блока не блокирует остальные.
            if (currentUser?.id === PLATFORM_OWNER_ID) {
                currentRole = "owner";
                if (maintenanceOverlay) maintenanceOverlay.hidden = true;
                hideAuth();
                updateChatNavVisibility();
                try { showHome(); }
                catch (homeError) {
                    console.error("Не удалось открыть главную обычным способом:", homeError);
                    try { showPage(homePage); } catch (pageError) { console.error(pageError); }
                    loadInfoPages(true).catch(error => console.error("Разделы не загрузились:", error));
                    loadPublishedStories(true).catch(error => console.error("Истории не загрузились:", error));
                    loadScheduleSlots(true).catch(error => console.error("Расписание не загрузилось:", error));
                }
            }

            // Предзагрузка аватаров чатов необязательна и не должна блокировать главную.
            const maintenanceActive = await refreshMaintenanceMode();
            const roleOverlay = document.getElementById("role-check-overlay");
            if (roleOverlay) roleOverlay.style.display = "none";
            if (!maintenanceActive && currentUser) {
                preloadChatRoomAvatars().catch(error => {
                    console.warn("Не удалось заранее загрузить аватары чатов:", error);
                });
            }
        }
    }

    // =====================================
    // 13. ОТСЛЕЖИВАНИЕ СЕССИИ
    // =====================================

    supabaseClient.auth.onAuthStateChange(function (event, session) {
        if (telegramAuthInProgress) return;

        if (event === "SIGNED_OUT") {
            currentUser = null;
            currentProfile = null;
            currentRole = "user";
            if (accountAccessChannel) {
                supabaseClient.removeChannel(accountAccessChannel);
                accountAccessChannel = null;
            }
            updateChatNavVisibility();
            showAuth(blockedSignOutInProgress
                ? "Этот аккаунт заблокирован. Доступ к приложению закрыт."
                : "Открой приложение через Telegram.");
            blockedSignOutInProgress = false;
        }
    });

    let authInitializationPromise = null;
    authInitializationPromise = checkSession();

    // =====================================
    // 14. ФИЛЬТРАЦИЯ ЖАНРОВ
    // =====================================

    let activeCatalogFilter = "all";
    function applyCatalogFilter() {
        document.querySelectorAll(".stories-list .story-card").forEach(card => {
            const matches = activeCatalogFilter === "all"
                || (activeCatalogFilter === "favorites" && favoriteStoryIds.has(card.dataset.dbStory))
                || card.dataset.genre === activeCatalogFilter;
            card.hidden = !matches;
        });
    }
    document.querySelectorAll(".genre-button[data-genre]").forEach(button => {
        button.addEventListener("click", function () {
            activeCatalogFilter = button.dataset.genre || "all";
            document.querySelectorAll(".genre-button[data-genre]").forEach(item => item.classList.toggle("active", item === button));
            applyCatalogFilter();
        });
    });

    // =====================================
    // 15. ОТКРЫТИЕ ИСТОРИЙ
    // =====================================

    storyCards.forEach(function (card) {
        card.addEventListener("click", function () {
            const storyId = card.getAttribute("data-story");
            const story = stories[storyId];

            if (!story) return;

            currentStoryId = storyId;
            currentStoryRecord = null;

            document.getElementById("detail-title").textContent = story.title;
            document.getElementById("detail-genre").textContent = story.genre;
            document.getElementById("detail-description").textContent = story.description;
            document.getElementById("detail-duration").textContent = story.duration;
            document.getElementById("detail-rating").textContent = story.rating;

            showPage(storyPage);
        });
    });

    // =====================================
    // 16. КНОПКИ НАЗАД И КАТАЛОГ
    // =====================================

    const backToCatalog =
        document.getElementById("back-to-catalog");

    if (backToCatalog) backToCatalog.addEventListener("click", showCatalog);

    // Отдельная плавающая кнопка появляется снизу, когда верхняя кнопка ушла при прокрутке.
    const detailHeroActions = document.querySelector("#detail-hero .detail-hero-actions");
    const floatingBackButton = document.createElement("button");
    floatingBackButton.type = "button";
    floatingBackButton.id = "floating-back-to-catalog";
    floatingBackButton.className = "floating-back-to-catalog";
    floatingBackButton.setAttribute("aria-label", "Выйти из истории и вернуться в каталог");
    floatingBackButton.innerHTML = '<span aria-hidden="true">←</span><span>Выйти</span>';
    floatingBackButton.hidden = true;
    document.body.appendChild(floatingBackButton);
    floatingBackButton.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        showCatalog();
    });

    function updateFloatingBackButton(visible) {
        floatingBackButton.hidden = !(visible && storyPage && storyPage.style.display !== "none");
    }

    // Плавающая кнопка остаётся доступной на всём экране истории,
    // а не появляется только после прокрутки обложки.
    updateFloatingBackButton(false);


    const detailFavoriteToggle = document.getElementById("detail-favorite-toggle");
    if (detailFavoriteToggle) detailFavoriteToggle.addEventListener("click", function () {
        if (!currentStoryId) return;
        if (favoriteStoryIds.has(currentStoryId)) favoriteStoryIds.delete(currentStoryId);
        else favoriteStoryIds.add(currentStoryId);
        saveFavoriteStories();
        updateFavoriteButton(detailFavoriteToggle, favoriteStoryIds.has(currentStoryId));
        updateFavoriteButton(document.querySelector('.story-card[data-db-story="' + currentStoryId + '"] .story-card-favorite'), favoriteStoryIds.has(currentStoryId));
        applyCatalogFilter();
    });
    // Capture clicks on detail info chips before any page/card handlers.
    document.addEventListener("click", function (event) {
        const button = event.target.closest(".detail-info-chip");
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        const target = document.getElementById(button.dataset.tooltipTarget);
        if (!target) return;
        const wasHidden = target.hidden;
        document.querySelectorAll(".detail-tooltip").forEach(item => item.hidden = true);
        target.hidden = !wasHidden;
    }, true);

    const openProfileButton = document.getElementById("open-profile-button");
    if (openProfileButton) openProfileButton.addEventListener("click", showProfile);

    const backToHome =
        document.getElementById("back-to-home");

    if (backToHome) {
        backToHome.addEventListener("click", showHome);
    }

    const storiesButton =
        document.querySelector(".main-button");

    if (storiesButton) storiesButton.addEventListener("click", showCatalog);

    // =====================================
    // 17. РЕАЛЬНАЯ ЗАПИСЬ НА ИГРУ
    const bookingButton = document.getElementById("booking-button");
    if (bookingButton) bookingButton.addEventListener("click", function () {
        showHome();
        document.getElementById("schedule")?.scrollIntoView({behavior:"smooth"});
    });
    const scheduleList = document.querySelector(".schedule-list");
    if (scheduleList) scheduleList.addEventListener("click", function(event) {
        const slotButton = event.target.closest("[data-slot-id]");
        if (!slotButton) return;
        slotButton.disabled = true;
        requestBookingForSlot(slotButton.dataset.slotId).finally(() => { slotButton.disabled = false; });
    });

    // 18. ПРОФИЛЬ
    // =====================================

    const ownerPanelButton = document.getElementById("owner-panel-button");
    if (ownerPanelButton) {
        ownerPanelButton.addEventListener("click", function () {
            if (currentRole === "actor") showActorPanel();
            else showOwnerPanel();
        });
    }

    const maintenanceToggle = document.getElementById("owner-maintenance-toggle");
    if (maintenanceToggle) {
        maintenanceToggle.addEventListener("click", async function () {
            if (currentRole !== "owner" || !currentUser || maintenanceToggle.disabled) return;
            const wasActive = maintenanceToggle.dataset.active === "true";
            const action = wasActive ? "finish" : "start";
            maintenanceToggle.disabled = true;
            maintenanceToggle.textContent = wasActive ? "Завершаем…" : "Включаем…";
            // Владелец остаётся внутри приложения и может проверять его во время профилактики.
            if (maintenanceOverlay) maintenanceOverlay.hidden = true;
            try {
                const { data, error } = await supabaseClient.functions.invoke("deployment-status", {
                    body: { action }
                });
                if (error) throw error;
                if (!data?.ok) throw new Error(data?.error || "Не удалось изменить режим профилактики");
                if (maintenanceOverlay) maintenanceOverlay.hidden = true;
                maintenanceToggle.dataset.active = wasActive ? "false" : "true";
                maintenanceToggle.textContent = wasActive
                    ? "Начать профилактические работы"
                    : "Завершить профилактические работы";
                const state = document.getElementById("owner-maintenance-state");
                if (state) state.textContent = wasActive
                    ? "Приложение доступно пользователям. Уведомления отправлены активным игрокам."
                    : "Приложение закрыто на профилактику. После завершения бот уведомит всех активных пользователей.";
            } catch (error) {
                console.error("Ошибка управления профилактикой:", error);
                if (!wasActive && maintenanceOverlay) maintenanceOverlay.hidden = true;
                maintenanceToggle.disabled = false;
                maintenanceToggle.textContent = wasActive
                    ? "Завершить профилактические работы"
                    : "Начать профилактические работы";
                const state = document.getElementById("owner-maintenance-state");
                if (state) state.textContent = "Не удалось изменить режим. Попробуй ещё раз.";
                alert("Не удалось изменить режим профилактики. Проверь подключение и попробуй ещё раз.");
            } finally {
                if (maintenanceToggle.dataset.active === "true" || maintenanceToggle.dataset.active === "false") {
                    maintenanceToggle.disabled = false;
                }
            }
        });
    }

    const ownerPanelBack = document.getElementById("owner-panel-back");
    if (ownerPanelBack) {
        ownerPanelBack.addEventListener("click", showProfile);
    }

    const actorPanelBack = document.getElementById("actor-panel-back");
    if (actorPanelBack) actorPanelBack.addEventListener("click", showProfile);

    const ownerUsersOpen = document.getElementById("owner-users-open");
    if (ownerUsersOpen) {
        ownerUsersOpen.addEventListener("click", async function () {
            if (!currentUser || !["owner", "admin"].includes(currentRole)) return;
            showPage(ownerUsersPage);
            await loadOwnerUsers();
        });
    }

    const ownerUsersBack = document.getElementById("owner-users-back");
    if (ownerUsersBack) ownerUsersBack.addEventListener("click", showOwnerPanel);

    async function assignOwnerUserGroup(userId, group) {
        if (currentRole !== "owner" || !userId) return;
        const user = ownerUsersCache.find(item => item.id === userId);
        if (!user || user.effective_role === "owner" || user.is_blocked) return;
        const isAdmin = group === "admin";
        const button = document.getElementById(isAdmin ? "owner-user-assign-admin" : "owner-user-assign-actor");
        if (button) {
            button.disabled = true;
            button.textContent = "Добавляем…";
        }
        try {
            const { error } = isAdmin
                ? await supabaseClient.rpc("manage_staff_chat_member", {
                    p_room_id: "f9d94dcf-9741-43bb-b991-d9dbf8e8ef06",
                    p_user_id: userId,
                    p_action: "add_member"
                })
                : await supabaseClient.rpc("manage_actor_chat_member", {
                    p_room_id: "f97f4388-9a22-43b6-b973-0bd813cb3daa",
                    p_user_id: userId,
                    p_action: "add"
                });
            if (error) throw error;

            const { data, error: refreshError } = await supabaseClient.rpc("list_platform_users");
            if (refreshError) throw refreshError;
            ownerUsersCache = (data || []).map(item => ({
                ...item,
                effective_role: item.effective_role || "user",
                is_blocked: item.is_blocked === true
            }));
            const updatedUser = ownerUsersCache.find(item => item.id === userId);
            renderOwnerUsers(document.getElementById("owner-users-search")?.value || "");
            if (updatedUser) await showOwnerUserDetails(updatedUser);
            alert(isAdmin
                ? "Пользователь добавлен в администрацию и получил соответствующую роль."
                : user.effective_role === "admin"
                    ? "Пользователь добавлен в чат актёров. Его роль администратора сохранена."
                    : "Пользователь добавлен в актёрский состав и получил роль актёра.");
        } catch (error) {
            console.error("Не удалось назначить роль:", error);
            alert(error.message || "Не удалось добавить пользователя в группу.");
            if (button) button.disabled = false;
        }
    }

    const ownerUserAssignAdmin = document.getElementById("owner-user-assign-admin");
    if (ownerUserAssignAdmin) ownerUserAssignAdmin.addEventListener("click", function () {
        const selected = ownerUsersCache.find(item => item.id === document.getElementById("owner-user-profile-modal")?.dataset.userId);
        if (selected) assignOwnerUserGroup(selected.id, "admin");
    });
    const ownerUserAssignActor = document.getElementById("owner-user-assign-actor");
    if (ownerUserAssignActor) ownerUserAssignActor.addEventListener("click", function () {
        const selected = ownerUsersCache.find(item => item.id === document.getElementById("owner-user-profile-modal")?.dataset.userId);
        if (selected) assignOwnerUserGroup(selected.id, "actor");
    });

    const ownerUserProfileClose = document.getElementById("owner-user-profile-close");
    if (ownerUserProfileClose) ownerUserProfileClose.addEventListener("click", closeOwnerUserDetails);
    const ownerUserProfileModal = document.getElementById("owner-user-profile-modal");
    if (ownerUserProfileModal) ownerUserProfileModal.addEventListener("click", function (event) {
        if (event.target === ownerUserProfileModal) closeOwnerUserDetails();
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeOwnerUserDetails();
    });

    const ownerUsersSearch = document.getElementById("owner-users-search");
    if (ownerUsersSearch) {
        ownerUsersSearch.addEventListener("input", function () {
            renderOwnerUsers(ownerUsersSearch.value);
        });
    }

    document.addEventListener("visibilitychange", function () {
        if (!document.hidden) markCurrentUserActive();
    });
    window.addEventListener("focus", markCurrentUserActive);

    // Загрузка фотографии профиля в личную папку пользователя.
    const profileAvatarButton = document.getElementById("profile-avatar-button");
    if (profileAvatarButton) {
        const avatarFileInput = document.createElement("input");
        avatarFileInput.type = "file";
        avatarFileInput.accept = "image/jpeg,image/png,image/webp";
        // Не используем hidden/display:none: на некоторых Android WebView
        // это блокирует открытие системного выбора файла по программному click().
        avatarFileInput.style.cssText = "position:fixed;left:-10000px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
        avatarFileInput.tabIndex = -1;
        avatarFileInput.setAttribute("aria-label", "Выбрать фотографию профиля");
        document.body.appendChild(avatarFileInput);

        profileAvatarButton.addEventListener("click", function () {
            if (!currentUser) return;
            avatarFileInput.click();
        });

        avatarFileInput.addEventListener("change", async function () {
            const file = avatarFileInput.files && avatarFileInput.files[0];
            if (!file || !currentUser) return;
            const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
            if (!allowedTypes.includes(file.type)) {
                alert("Выбери изображение в формате JPG, PNG или WEBP.");
                avatarFileInput.value = "";
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                alert("Размер фотографии не должен превышать 5 МБ.");
                avatarFileInput.value = "";
                return;
            }

            const originalLabel = profileAvatarButton.getAttribute("aria-label");
            profileAvatarButton.disabled = true;
            profileAvatarButton.setAttribute("aria-label", "Загружаем фотографию…");
            profileAvatarButton.classList.add("avatar-uploading");
            try {
                const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
                const filePath = currentUser.id + "/" + Date.now() + "." + extension;
                const { error: uploadError } = await supabaseClient.storage
                    .from("user-avatars")
                    .upload(filePath, file, { contentType: file.type, upsert: false });
                if (uploadError) throw uploadError;

                const { data: publicData } = supabaseClient.storage
                    .from("user-avatars")
                    .getPublicUrl(filePath);
                const avatarUrl = publicData.publicUrl;

                const { data, error } = await supabaseClient
                    .from("profiles")
                    .update({ avatar_url: avatarUrl })
                    .eq("id", currentUser.id)
                    .select("username, pseudonym, avatar_url")
                    .single();
                if (error) throw error;

                updateProfileDisplay(data);
                ownerUsersCache = ownerUsersCache.map(user =>
                    user.id === currentUser.id ? { ...user, avatar_url: avatarUrl } : user
                );
                renderOwnerUsers(document.getElementById("owner-users-search")?.value || "");
            } catch (error) {
                console.error("Не удалось загрузить фотографию профиля:", error);
                alert(error.message || "Не удалось загрузить фотографию. Попробуй ещё раз.");
            } finally {
                profileAvatarButton.disabled = false;
                profileAvatarButton.setAttribute("aria-label", originalLabel || "Изменить фотографию профиля");
                profileAvatarButton.classList.remove("avatar-uploading");
                avatarFileInput.value = "";
            }
        });
    }

    const profileTimeZoneSelect = document.getElementById("profile-timezone-select");
    if (profileTimeZoneSelect) {
        profileTimeZoneSelect.addEventListener("change", async function () {
            if (!currentUser) return;
            const timeZone = profileTimeZoneSelect.value;
            try {
                const { data, error } = await supabaseClient.from("profiles")
                    .update({ timezone: timeZone })
                    .eq("id", currentUser.id)
                    .select("timezone")
                    .single();
                if (error) throw error;
                currentProfile = { ...(currentProfile || {}), timezone: data.timezone };
                await loadScheduleSlots();
                await loadMyBookings();
            } catch (error) {
                console.error("Не удалось сохранить часовой пояс:", error);
                alert("Не удалось сохранить часовой пояс. Попробуй ещё раз.");
                profileTimeZoneSelect.value = currentProfile?.timezone || "Europe/Moscow";
            }
        });
    }

    const saveProfileNicknameButton = document.getElementById("save-profile-nickname");
    if (saveProfileNicknameButton) {
        saveProfileNicknameButton.addEventListener("click", async function () {
            if (!currentUser) return;
            const editor = document.querySelector("#profile-page .profile-nickname-editor");
            if (!editor?.classList.contains("is-editing")) {
                setProfileNicknameEditMode(true);
                return;
            }
            const input = document.getElementById("profile-nickname-input");
            const nickname = (input?.value || "").trim();
            if (!/^[\p{L}\p{N}_]{3,20}$/u.test(nickname)) {
                alert("Псевдоним должен содержать от 3 до 20 символов: буквы, цифры или _.");
                input?.focus();
                return;
            }
            if (containsProfanity(nickname)) {
                alert("Этот псевдоним содержит недопустимые слова. Придумай другое имя.");
                input?.focus();
                return;
            }
            saveProfileNicknameButton.disabled = true;
            saveProfileNicknameButton.textContent = "…";
            try {
                const { data, error } = await supabaseClient
                    .from("profiles")
                    .update({ username: nickname })
                    .eq("id", currentUser.id)
                    .select("username, avatar_url")
                    .single();
                if (error) throw error;
                updateProfileDisplay(data);
                setProfileNicknameEditMode(false);
                ownerUsersCache = ownerUsersCache.map(user =>
                    user.id === currentUser.id ? { ...user, username: data.username } : user
                );
                renderOwnerUsers(document.getElementById("owner-users-search")?.value || "");
                saveProfileNicknameButton.textContent = "✎";
            } catch (error) {
                console.error("Ошибка сохранения псевдонима:", error);
                alert("Не удалось сохранить псевдоним. Попробуй ещё раз.");
                saveProfileNicknameButton.textContent = "✓";
            } finally {
                saveProfileNicknameButton.disabled = false;
            }
        });
    }

    // =====================================

    const completedOpenButton = document.getElementById("profile-completed-open");
    if (completedOpenButton) completedOpenButton.addEventListener("click", function () {
        const list = document.getElementById("profile-completed-list");
        if (!list) return;
        list.hidden = !list.hidden;
        if (!list.hidden) loadCompletedStories();
    });

    const bookingsOpenButton = document.getElementById("profile-bookings-open");
    if (bookingsOpenButton) bookingsOpenButton.addEventListener("click", function () {
        const list = document.getElementById("profile-bookings-list");
        if (!list) return;
        list.hidden = !list.hidden;
        if (!list.hidden) loadMyBookings();
    });

    const actorAvailabilityForm = document.getElementById("actor-availability-form");
    if (actorAvailabilityForm) actorAvailabilityForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!currentUser || currentRole !== "actor") return;
        const startValue = document.getElementById("actor-availability-start")?.value;
        const endValue = document.getElementById("actor-availability-end")?.value;
        const startAt = startValue ? new Date(startValue) : null;
        const endAt = endValue ? new Date(endValue) : null;
        if (!startAt || !endAt || !Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime()) || endAt <= startAt || startAt <= new Date()) {
            alert("Укажи корректный будущий интервал: окончание должно быть позже начала.");
            return;
        }
        const submit = actorAvailabilityForm.querySelector("button[type='submit']");
        if (submit) submit.disabled = true;
        const { error } = await supabaseClient.from("actor_availability").insert({
            actor_id: currentUser.id, start_at: startAt.toISOString(), end_at: endAt.toISOString()
        });
        if (submit) submit.disabled = false;
        if (error) {
            console.error("Не удалось сохранить доступность:", error);
            alert(error.message || "Не удалось сохранить свободное время.");
            return;
        }
        actorAvailabilityForm.reset();
        loadActorPanelData();
    });

    const profileLogoutButton = document.getElementById("profile-logout-button");
    if (profileLogoutButton) profileLogoutButton.addEventListener("click", async function () {
        if (!currentUser) return;
        const confirmed = await showAppConfirm("Выйти из игрового аккаунта?",
            "Аккаунт станет неактивным и исчезнет из списка пользователей. Профиль, аватар, бронирования, отзывы и история сохранятся; псевдоним можно будет выбрать заново. Если у тебя роль администратора или актёра, при следующем входе ты вернёшься как игрок. Владелец всегда сохранит свою роль и доступ.",
            "Выйти из аккаунта");
        if (!confirmed) return;
        profileLogoutButton.disabled = true;
        try {
            const { error } = await supabaseClient.rpc("exit_game_account");
            if (error) throw error;
            // Помечаем повторный вход, чтобы приветственная форма открылась сразу,
            // пока Telegram и Supabase завершают авторизацию.
            if (currentRole !== "owner") {
                try { localStorage.setItem("vish_pending_pseudonym", "1"); } catch (_) {}
            }
            // Не показываем экран обычного выхода: после повторного открытия
            // Telegram заново авторизует пользователя и запросит новый псевдоним.
            telegramAuthInProgress = true;
            await supabaseClient.auth.signOut({ scope: "local" });

            const telegramApp = window.Telegram?.WebApp;
            if (telegramApp && typeof telegramApp.close === "function") {
                telegramApp.close();
            } else {
                showAuth("Игровой аккаунт завершён. Закрой приложение и открой его снова через Telegram-бота.");
            }
        } catch (error) {
            console.error("Ошибка выхода из игрового аккаунта:", error);
            showAppNotice("Не удалось завершить игровой аккаунт. Данные не изменены. Попробуй ещё раз.");
            profileLogoutButton.disabled = false;
        }
    });

    function showAppConfirm(title, message, confirmText) {
        return new Promise(resolve => {
            const overlay = document.createElement("div");
            overlay.className = "app-dialog-overlay";
            overlay.innerHTML = '<div class="app-dialog" role="dialog" aria-modal="true" aria-labelledby="app-dialog-title"><span class="app-dialog-mark" aria-hidden="true">✦</span><h2 id="app-dialog-title"></h2><p></p><div class="app-dialog-actions"><button type="button" class="app-dialog-cancel">Отмена</button><button type="button" class="app-dialog-confirm"></button></div></div>';
            overlay.querySelector("h2").textContent = title;
            overlay.querySelector("p").textContent = message;
            overlay.querySelector(".app-dialog-confirm").textContent = confirmText;
            document.body.appendChild(overlay);
            const close = value => { window.removeEventListener("keydown", onKeyDown); overlay.remove(); resolve(value); };
            const onKeyDown = event => { if (event.key === "Escape") close(false); };
            overlay.addEventListener("click", event => { if (event.target === overlay) close(false); });
            window.addEventListener("keydown", onKeyDown);
            overlay.querySelector(".app-dialog-cancel").addEventListener("click", () => close(false));
            overlay.querySelector(".app-dialog-confirm").addEventListener("click", () => close(true));
            overlay.querySelector(".app-dialog-cancel").focus({preventScroll:true});
        });
    }
    function showAppNotice(message) {
        document.querySelectorAll(".app-dialog-overlay").forEach(item => item.remove());
        const overlay = document.createElement("div");
        overlay.className = "app-dialog-overlay";
        overlay.innerHTML = '<div class="app-dialog" role="alertdialog" aria-modal="true" aria-labelledby="app-notice-title"><span class="app-dialog-mark" aria-hidden="true">✦</span><h2 id="app-notice-title">Обрати внимание</h2><p></p><button type="button" class="app-dialog-confirm">Понятно</button></div>';
        overlay.querySelector("p").textContent = String(message ?? "");
        document.body.appendChild(overlay);
        const close = () => { window.removeEventListener("keydown", onKeyDown); overlay.remove(); };
        const onKeyDown = event => { if (event.key === "Escape") close(); };
        overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
        window.addEventListener("keydown", onKeyDown);
        overlay.querySelector("button").addEventListener("click", close);
        overlay.querySelector("button").focus({preventScroll:true});
    }
    // Все системные уведомления приложения показываем в едином фирменном окне,
    // а не стандартным браузерным alert с чужим оформлением.
    window.alert = message => showAppNotice(message);

    // 19. НИЖНЕЕ МЕНЮ
    // =====================================

    const navLinks =
        document.querySelectorAll(".bottom-nav a");

    navLinks.forEach(function (link, index) {
        link.addEventListener("click", async function (event) {
            event.preventDefault();

            if (link.getAttribute("href") === "#profile") {
                navLinks.forEach(function (item) { item.classList.remove("active"); });
                link.classList.add("active");
                showProfile();
                return;
            }

            if (link.id === "chats-nav-button") {
                if (!(await canUseChats())) {
                    updateChatNavVisibility();
                    return;
                }
                navLinks.forEach(function (item) { item.classList.remove("active"); });
                link.classList.add("active");
                showChats();
                return;
            }

            navLinks.forEach(function (item) {
                item.classList.remove("active");
            });

            link.classList.add("active");

            if (index === 0) {
                showHome();
            }

            if (index === 1) {
                showCatalog();
                return;
            }

            if (index === 3) {
                showProfile();
                setBottomNavActive("games");
                const bookingsList = document.getElementById("profile-bookings-list");
                if (bookingsList) bookingsList.hidden = false;
                loadMyBookings();
            }

            if (index === 4) {
                showProfile();
            }
        });
    });

    document.addEventListener("visibilitychange", function () {
        if (!document.hidden) updateChatNavVisibility();
    });

    // =====================================
    // 20. ОТЗЫВЫ
    // =====================================

    const reviewsButton =
        document.getElementById("reviews-button");

    if (reviewsButton) {
        reviewsButton.addEventListener("click", function () {
            alert("Отзывы появятся после первых прохождений!");
        });
    }

});
