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

    // =====================================
    // 2. СОСТОЯНИЕ ПРИЛОЖЕНИЯ
    // =====================================

    const homePage = document.getElementById("home-page");
    const storyPage = document.getElementById("story-page");
    const profilePage = document.getElementById("profile-page");
    const authOverlay = document.getElementById("auth-overlay");
    const authForm = document.getElementById("login-form");
    const authMessage = document.getElementById("auth-message");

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
    // 4. СТРАНИЦЫ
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

    // Вход по email отключён:
    // авторизация приложения выполняется через Telegram.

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

        if (authError) {
            throw authError;
        }

        if (!authData.user) {
            throw new Error("Не удалось получить аккаунт пользователя");
        }

        return authData.user;
    }

    // =====================================
    // 8. ПРОФИЛЬ И РОЛЬ
    // =====================================

    async function loadUserData(user) {
        const { data: profile, error } =
            await supabaseClient
                .from("profiles")
                .select("username, avatar_url, role")
                .eq("id", user.id)
                .maybeSingle();

        if (error) {
            console.error("Ошибка загрузки профиля:", error.message);
            throw new Error("Не удалось загрузить профиль");
        }

        if (!profile) {
            throw new Error("Профиль пользователя не найден");
        }

        currentUser = user;
        currentRole = profile.role || "user";

        const username =
            profile.username ||
            user.email?.split("@")[0] ||
            "Участник";

        const profileName =
            document.querySelector(".profile-header h2");

        const profileSubtitle =
            document.querySelector(".profile-header p");

        if (profileName) {
            profileName.textContent = username;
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

        hideAuth();
    }

    // =====================================
    // 9. ПРОВЕРКА ТЕКУЩЕГО TELEGRAM-АККАУНТА
    // =====================================

    async function checkSession() {
        telegramAuthInProgress = true;
        currentUser = null;
        currentRole = "user";

        showAuth("Проверяем аккаунт Telegram...");

        try {
            await loadTelegramScript();

            const telegramApp = window.Telegram?.WebApp;

            if (telegramApp && telegramApp.ready) {
                telegramApp.ready();
            }

            const initData = telegramApp?.initData;

            // Без данных Telegram вход запрещён.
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

            // Удаляем предыдущую сессию на этом устройстве.
            const { data: sessionData } =
                await supabaseClient.auth.getSession();

            if (sessionData.session) {
                await supabaseClient.auth.signOut({
                    scope: "local"
                });
            }

            // Сервер проверяет ID текущего Telegram-аккаунта.
            const user = await loginWithTelegram(initData);

            // Загружаем только профиль, соответствующий этому аккаунту.
            await loadUserData(user);

            showHome();

        } catch (error) {
            console.error("Ошибка авторизации:", error);

            currentUser = null;
            currentRole = "user";

            showAuth(error.message || "Ошибка авторизации");
        } finally {
            telegramAuthInProgress = false;
        }
    }

    // Отслеживание изменений сессии.
    // Во время проверки Telegram не реагируем на старую сессию.

    supabaseClient.auth.onAuthStateChange(function (event, session) {
        if (telegramAuthInProgress) return;

        if (event === "SIGNED_OUT") {
            currentUser = null;
            currentRole = "user";
            showAuth("Открой приложение через Telegram.");
        }
    });

    checkSession();

    // =====================================
    // 10. ФИЛЬТРАЦИЯ ЖАНРОВ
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
    // 11. ОТКРЫТИЕ ИСТОРИЙ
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
    // 12. КНОПКИ НАЗАД И КАТАЛОГ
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

    const storiesButton =
        document.querySelector(".main-button");

    if (storiesButton) {
        storiesButton.addEventListener("click", function () {
            document.getElementById("catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    // =====================================
    // 13. ЗАПИСЬ НА ИГРУ — ДЕМО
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
    // 14. ПРОФИЛЬ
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
    // 15. НИЖНЕЕ МЕНЮ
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
    // 16. ОТЗЫВЫ
    // =====================================

    const reviewsButton =
        document.getElementById("reviews-button");

    if (reviewsButton) {
        reviewsButton.addEventListener("click", function () {
            alert("Отзывы появятся после первых прохождений!");
        });
    }

});
