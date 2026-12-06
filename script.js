
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // 1. SUPABASE
    // =====================================

    const SUPABASE_URL = "https://dmrdicmbqkymxlmyztau.supabase.co";
    const SUPABASE_KEY = "sb_publishable_DYp1cVFq26YDwg0OYJlBZQ_A29DK0mS";

    if (!window.supabase) {
        alert("Не удалось загрузить Supabase. Обнови приложение.");
        return;
    }

    const supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
    );

    // =====================================
    // 2. ЭЛЕМЕНТЫ И СОСТОЯНИЕ
    // =====================================

    const homePage = document.getElementById("home-page");
    const storyPage = document.getElementById("story-page");
    const profilePage = document.getElementById("profile-page");

    let currentStoryId = null;
    let currentUser = null;
    let currentRole = "user";
    let telegramAuthInProgress = false;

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
    // 4. ПЕРЕКЛЮЧЕНИЕ СТРАНИЦ
    // =====================================

    function showPage(page) {
        if (!page) return;

        [homePage, storyPage, profilePage].forEach(function (item) {
            if (item) item.style.display = "none";
        });

        page.style.display = "block";
        window.scrollTo(0, 0);
    }

    function showHome() {
        showPage(homePage);
    }

    function showProfile() {
        if (!currentUser) return;
        showPage(profilePage);
    }

    // =====================================
    // 5. ОКНО АВТОРИЗАЦИИ
    // =====================================

    function createAuthOverlay() {
        let overlay = document.getElementById("auth-overlay");

        if (overlay) return overlay;

        overlay = document.createElement("div");
        overlay.id = "auth-overlay";

        overlay.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 99990;
            display: none;
            align-items: center;
            justify-content: center;
            padding: 22px;
            background: rgba(16, 14, 18, 0.97);
            color: #f5f2f7;
            font-family: Manrope, sans-serif;
        `;

        overlay.innerHTML = `
            <div style="
                width: 100%;
                max-width: 380px;
                padding: 30px 24px;
                border-radius: 20px;
                border: 1px solid rgba(255,255,255,0.12);
                background: #1b1820;
                text-align: center;
            ">
                <div style="
                    font-size: 30px;
                    margin-bottom: 18px;
                    color: #d7cbdc;
                ">V</div>

                <h2 style="margin-bottom: 12px;">
                    VISHERAL STORIES
                </h2>

                <p id="auth-message" style="
                    color: #a39ba9;
                    font-size: 13px;
                    line-height: 1.7;
                "></p>
            </div>
        `;

        document.body.appendChild(overlay);
        return overlay;
    }

    function showAuth(message) {
        const overlay = createAuthOverlay();
        const text = overlay.querySelector("#auth-message");

        text.textContent = message;
        overlay.style.display = "flex";
    }

    function hideAuth() {
        const overlay = document.getElementById("auth-overlay");

        if (overlay) {
            overlay.style.display = "none";
        }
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
    // 7. ПОЛУЧЕНИЕ ДАННЫХ TELEGRAM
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
            console.error("Ошибка получения Telegram-пользователя:", error);
            return null;
        }
    }

    // =====================================
    // 8. АВТОРИЗАЦИЯ ЧЕРЕЗ TELEGRAM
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

            throw new Error(
                data?.error ||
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

        if (authError) throw authError;

        if (!authData.user) {
            throw new Error("Не удалось получить аккаунт пользователя");
        }

        return authData.user;
    }

    // =====================================
    // 9. ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ
    // =====================================

    async function loadUserData(user) {
        const { data: profile, error } =
            await supabaseClient
                .from("profiles")
                .select("username, avatar_url, role")
                .eq("id", user.id)
                .maybeSingle();

        if (error) {
            console.error("Ошибка загрузки профиля:", error);
            throw new Error("Не удалось загрузить профиль");
        }

        if (!profile) {
            throw new Error("Профиль пользователя не найден");
        }

        currentUser = user;
        currentRole = profile.role || "user";

        updateProfileDisplay(profile);

        return profile;
    }

    function updateProfileDisplay(profile) {
        const profileName =
            document.querySelector(".profile-header h2");

        const profileSubtitle =
            document.querySelector(".profile-header p");

        if (profileName) {
            profileName.textContent = profile.username || "Участник";
        }

        const roleNames = {
            owner: "Владелец VISHERAL STORIES",
            admin: "Администратор",
            actor: "Актёр",
            user: "Игрок"
        };

        if (profileSubtitle) {
            profileSubtitle.textContent =
                roleNames[currentRole] || "Участник VISHERAL STORIES";
        }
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
                background: rgba(8, 7, 15, 0.94);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                box-sizing: border-box;
            }

            .pseudonym-card {
                width: 100%;
                max-width: 390px;
                padding: 32px 24px;
                box-sizing: border-box;
                border: 1px solid rgba(190, 170, 230, 0.22);
                border-radius: 22px;
                background: linear-gradient(145deg, #211b32, #15121f 75%);
                box-shadow: 0 18px 60px rgba(0, 0, 0, 0.45);
                text-align: center;
                color: #eee9f7;
            }

            .pseudonym-symbol {
                margin-bottom: 18px;
                font-size: 30px;
                color: #c9b8ec;
            }

            .pseudonym-title {
                margin: 0 0 12px;
                font-family: Georgia, serif;
                font-size: 26px;
                font-weight: normal;
                color: #e8def8;
            }

            .pseudonym-description {
                margin: 0 0 25px;
                font-size: 14px;
                line-height: 1.6;
                color: #aaa1ba;
            }

            .pseudonym-input {
                display: block;
                width: 100%;
                height: 50px;
                padding: 0 15px;
                margin-bottom: 12px;
                box-sizing: border-box;
                border: 1px solid rgba(190, 170, 230, 0.28);
                border-radius: 12px;
                outline: none;
                background: rgba(255, 255, 255, 0.055);
                color: #f4efff;
                font-size: 16px;
                text-align: center;
            }

            .pseudonym-input:focus {
                border-color: #b7a0e3;
            }

            .pseudonym-input::placeholder {
                color: #817990;
            }

            .pseudonym-hint {
                min-height: 18px;
                margin: 0 0 18px;
                font-size: 12px;
                color: #a69bb7;
            }

            .pseudonym-error {
                color: #e8a1b5;
            }

            .pseudonym-submit {
                display: block;
                width: 100%;
                min-height: 50px;
                border: 0;
                border-radius: 12px;
                background: linear-gradient(110deg, #8f78b9, #68548e);
                color: #fff;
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

    function showPseudonymWindow(user) {
        return new Promise(function (resolve) {
            createPseudonymStyles();

            const oldOverlay =
                document.getElementById("pseudonym-overlay");

            if (oldOverlay) oldOverlay.remove();

            const overlay = document.createElement("div");
            overlay.id = "pseudonym-overlay";

            overlay.innerHTML = `
                <div class="pseudonym-card">
                    <div class="pseudonym-symbol">✧</div>

                    <h2 class="pseudonym-title">
                        Добро пожаловать!
                    </h2>

                    <p class="pseudonym-description">
                        Придумай себе псевдоним,
                        под которым тебя будут знать
                        в VISHERAL STORIES.
                    </p>

                    <form id="pseudonym-form">
                        <input
                            class="pseudonym-input"
                            id="pseudonym-input"
                            type="text"
                            maxlength="20"
                            minlength="3"
                            placeholder="Твой псевдоним"
                            autocomplete="nickname"
                            required
                        >

                        <p class="pseudonym-hint" id="pseudonym-hint">
                            От 3 до 20 символов. Буквы, цифры и _
                        </p>

                        <button
                            class="pseudonym-submit"
                            id="pseudonym-submit"
                            type="submit"
                        >
                            Продолжить
                        </button>
                    </form>
                </div>
            `;

            document.body.appendChild(overlay);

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

                button.disabled = true;
                button.textContent = "Сохраняем...";
                hint.textContent = "";
                hint.classList.remove("pseudonym-error");

                try {
                    const { data, error } = await supabaseClient
                        .from("profiles")
                        .update({ username: nickname })
                        .eq("id", user.id)
                        .select("username, avatar_url, role")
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
                    button.textContent = "Продолжить";
                }
            });
        });
    }

    // =====================================
    // 11. ПРОВЕРКА ПСЕВДОНИМА
    // =====================================

    async function ensurePseudonym(user, initData, profile) {
        if (profile.role === "owner" || profile.role === "admin") {
            return profile;
        }

        const telegramUser = getTelegramUser(initData);

        if (!telegramUser) return profile;

        const telegramUsername = telegramUser.username || "";
        const telegramFirstName = telegramUser.first_name || "";
        const savedUsername = profile.username || "";

        const needsPseudonym =
            !savedUsername ||
            savedUsername === telegramUsername ||
            savedUsername === telegramFirstName ||
            savedUsername === "user";

        if (!needsPseudonym) return profile;

        return await showPseudonymWindow(user);
    }

    // =====================================
    // 12. ПРОВЕРКА TELEGRAM-АККАУНТА
    // =====================================

    async function checkSession() {
        if (telegramAuthInProgress) return;

        telegramAuthInProgress = true;
        currentUser = null;
        currentRole = "user";

        showAuth("Проверяем аккаунт Telegram...");

        try {
            await loadTelegramScript();

            const telegramApp = window.Telegram?.WebApp;

            if (telegramApp && telegramApp.ready) {
                telegramApp.ready();
                telegramApp.expand();
            }

            const initData = telegramApp?.initData;

            if (!initData) {
                showAuth(
                    "Открой VISHERAL STORIES через Telegram-бота."
                );
                return;
            }

            const { data: sessionData } =
                await supabaseClient.auth.getSession();

            if (sessionData.session) {
                const { error: signOutError } =
                    await supabaseClient.auth.signOut({
                        scope: "local"
                    });

                if (signOutError) throw signOutError;
            }

            const user = await loginWithTelegram(initData);

            let profile = await loadUserData(user);

            profile = await ensurePseudonym(user, initData, profile);

            updateProfileDisplay(profile);

            hideAuth();
            showHome();

        } catch (error) {
            console.error("Ошибка авторизации:", error);

            currentUser = null;
            currentRole = "user";

            showAuth(
                error.message || "Не удалось выполнить вход."
            );

        } finally {
            telegramAuthInProgress = false;
        }
    }

    // =====================================
    // 13. ФИЛЬТРАЦИЯ ЖАНРОВ
    // =====================================

    const genreButtons = document.querySelectorAll(
        ".genre-button[data-genre]"
    );

    const storyCards = document.querySelectorAll(".story-card");

    genreButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            const genre = button.getAttribute("data-genre");

            genreButtons.forEach(function (item) {
                item.classList.remove("active");
            });

            button.classList.add("active");

            storyCards.forEach(function (card) {
                const cardGenre = card.getAttribute("data-genre");

                card.style.display =
                    genre === "all" || cardGenre === genre ? "" : "none";
            });
        });
    });

    // =====================================
    // 14. ОТКРЫТИЕ ИСТОРИЙ
    // =====================================

    storyCards.forEach(function (card) {
        card.addEventListener("click", function () {
            const storyId = card.getAttribute("data-story");
            const story = stories[storyId];

            if (!story) return;

            currentStoryId = storyId;

            document.getElementById("detail-title").textContent = story.title;
            document.getElementById("detail-genre").textContent = story.genre;
            document.getElementById("detail-description").textContent = story.description;
            document.getElementById("detail-duration").textContent = story.duration;
            document.getElementById("detail-rating").textContent = story.rating;

            showPage(storyPage);
        });
    });

    // =====================================
    // 15. КНОПКИ НАЗАД
    // =====================================

    const backToCatalog =
        document.getElementById("back-to-catalog");

    if (backToCatalog) {
        backToCatalog.addEventListener("click", function () {
            showHome();

            document.getElementById("catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    const backToHome =
        document.getElementById("back-to-home");

    if (backToHome) {
        backToHome.addEventListener("click", showHome);
    }

    // =====================================
    // 16. КНОПКА СМОТРЕТЬ ИСТОРИИ
    // =====================================

    const storiesButton =
        document.querySelector(".featured-content .main-button");

    if (storiesButton) {
        storiesButton.addEventListener("click", function () {
            document.getElementById("catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    // =====================================
    // 17. ЗАПИСЬ НА ИГРУ — ПОКА ДЕМО
    // =====================================

    const bookingButton =
        document.getElementById("booking-button");

    if (bookingButton) {
        bookingButton.addEventListener("click", function () {
            showHome();

            document.getElementById("schedule").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    document.querySelectorAll(".schedule-slot").forEach(function (slot) {
        slot.addEventListener("click", function () {
            if (!currentStoryId) {
                alert("Сначала выбери историю в каталоге!");

                document.getElementById("catalog").scrollIntoView({
                    behavior: "smooth"
                });

                return;
            }

            const day = slot.getAttribute("data-day");

            alert(
                "Выбрано время: " + day + ", 18:00" +
                "\nИстория: " + stories[currentStoryId].title +
                "\n\nНастоящая запись появится после подключения бронирования."
            );
        });
    });

    // =====================================
    // 18. ПРОФИЛЬ
    // =====================================

    const profileButton =
        document.querySelector(".profile-button");

    if (profileButton) {
        profileButton.addEventListener("click", function () {
            if (currentUser) {
                showProfile();
            }
        });
    }

    // =====================================
    // 19. НИЖНЕЕ МЕНЮ
    // =====================================

    const navLinks =
        document.querySelectorAll(".bottom-nav a");

    navLinks.forEach(function (link, index) {
        link.addEventListener("click", function (event) {
            event.preventDefault();

            navLinks.forEach(function (item) {
                item.classList.remove("active");
            });

            link.classList.add("active");

            if (index === 0) {
                showHome();
            }

            if (index === 1) {
                showHome();

                document.getElementById("catalog").scrollIntoView({
                    behavior: "smooth"
                });
            }

            if (index === 2) {
                alert("Раздел «Мои игры» скоро появится!");
            }

            if (index === 3) {
                showProfile();
            }
        });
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

    // =====================================
    // 21. ЗАПУСК
    // =====================================

    checkSession();

});
