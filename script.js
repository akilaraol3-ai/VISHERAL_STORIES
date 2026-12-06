
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // 1. ПОДКЛЮЧЕНИЕ SUPABASE
    // =====================================

    const SUPABASE_URL = "https://dmrdicmbqkymxlmyztau.supabase.co";
    const SUPABASE_KEY = "sb_publishable_DYp1cVFq26YDwg0OYJlBZQ_A29DK0mS";

    const supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
    );

    // =====================================
    // 2. ЭЛЕМЕНТЫ СТРАНИЦЫ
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

    // =====================================
    // 3. ДАННЫЕ ИСТОРИЙ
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
    // 4. ПОКАЗ И СКРЫТИЕ СТРАНИЦ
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
        if (authOverlay) authOverlay.style.display = "flex";

        if (message && authMessage) {
            authMessage.textContent = message;
        }
    }

    function hideAuth() {
        if (authOverlay) authOverlay.style.display = "none";
    }

    // =====================================
    // 6. ВХОД ЧЕРЕЗ TELEGRAM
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
                } else {
                    script.addEventListener("load", resolve, { once: true });
                    script.addEventListener("error", resolve, { once: true });
                }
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

    async function loginWithTelegram() {
        await loadTelegramScript();

        const telegramApp = window.Telegram?.WebApp;
        const initData = telegramApp?.initData;

        if (!initData) {
            return false;
        }

        if (telegramApp.ready) {
            telegramApp.ready();
        }

        if (authMessage) {
            authMessage.textContent = "Выполняется вход через Telegram...";
        }

        const { data, error } = await supabaseClient.functions.invoke(
            "telegram-auth",
            {
                body: {
                    initData: initData
                }
            }
        );

        if (error) {
            console.error("Ошибка Telegram-авторизации:", error);
            throw new Error(
                data?.error || error.message || "Не удалось связаться с сервером"
            );
        }

        if (!data || !data.token_hash) {
            throw new Error(
                data?.error || "Сервер не вернул данные для входа"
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

        if (authData.user) {
            await loadUserData(authData.user);
        }

        return true;
    }

    // =====================================
    // 7. ОБЫЧНЫЙ ВХОД ПО EMAIL
    // =====================================

    if (authForm) {
        authForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const email = document.getElementById("login-email")?.value.trim();
            const password = document.getElementById("login-password")?.value;

            if (authMessage) {
                authMessage.textContent = "Выполняется вход...";
            }

            const { error } = await supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) {
                if (authMessage) {
                    authMessage.textContent = "Не удалось войти: " + error.message;
                }
                return;
            }

            if (authMessage) {
                authMessage.textContent = "Вход выполнен!";
            }
        });
    }

    // =====================================
    // 8. ЗАГРУЗКА ПРОФИЛЯ И РОЛИ
    // =====================================

    async function loadUserData(user) {
        currentUser = user;

        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select("username, avatar_url, role")
                .eq("id", user.id)
                .maybeSingle();

        if (profileError) {
            console.error(
                "Ошибка загрузки профиля:",
                profileError.message
            );
        }

        // Роль теперь загружается прямо из profiles
        currentRole = profile?.role || "user";

        const username =
            profile?.username ||
            user.email?.split("@")[0] ||
            "Участник";

        const profileName = document.querySelector(".profile-header h2");
        const profileSubtitle = document.querySelector(".profile-header p");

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
    // 9. ПРОВЕРКА СЕССИИ И АВТОРИЗАЦИЯ
    // =====================================

    async function checkSession() {
        const { data, error } = await supabaseClient.auth.getSession();

        if (error) {
            console.error("Ошибка проверки сессии:", error.message);
        }

        if (data.session) {
            await loadUserData(data.session.user);
            return;
        }

        try {
            const telegramLogin = await loginWithTelegram();

            if (telegramLogin) return;

            showAuth();
        } catch (error) {
            console.error("Ошибка входа через Telegram:", error);

            showAuth(
                "Не удалось войти через Telegram: " + error.message
            );
        }
    }

    supabaseClient.auth.onAuthStateChange(function (event, session) {
        if (session) {
            loadUserData(session.user);
        } else {
            currentUser = null;
            currentRole = "user";
            showAuth();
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

    const backToCatalog = document.getElementById("back-to-catalog");

    if (backToCatalog) {
        backToCatalog.addEventListener("click", function () {
            showHome();

            document.getElementById("catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    const backToHome = document.getElementById("back-to-home");

    if (backToHome) {
        backToHome.addEventListener("click", showHome);
    }

    const storiesButton = document.querySelector(".main-button");

    if (storiesButton) {
        storiesButton.addEventListener("click", function () {
            document.getElementById("catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    // =====================================
    // 13. ЗАПИСЬ НА ИГРУ — ПОКА ДЕМО
    // =====================================

    const bookingButton = document.getElementById("booking-button");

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

    const profileButton = document.querySelector(".profile-button");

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

    const navLinks = document.querySelectorAll(".bottom-nav a");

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

    const reviewsButton = document.getElementById("reviews-button");

    if (reviewsButton) {
        reviewsButton.addEventListener("click", function () {
            alert("Отзывы появятся после первых прохождений!");
        });
    }

});
