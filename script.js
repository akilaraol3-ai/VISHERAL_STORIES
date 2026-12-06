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
        homePage.style.display = "none";
        storyPage.style.display = "none";
        profilePage.style.display = "none";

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
    // 5. АВТОРИЗАЦИЯ
    // =====================================

    function showAuth() {
        authOverlay.style.display = "flex";
    }

    function hideAuth() {
        authOverlay.style.display = "none";
    }

    if (authForm) {
        authForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const email = document.getElementById("login-email").value.trim();
            const password = document.getElementById("login-password").value;

            authMessage.textContent = "Выполняется вход...";

            const { error } = await supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) {
                authMessage.textContent = "Не удалось войти: " + error.message;
                return;
            }

            authMessage.textContent = "Вход выполнен!";
        });
    }

    // =====================================
    // 6. ЗАГРУЗКА ПРОФИЛЯ И РОЛИ
    // =====================================

    async function loadUserData(user) {
        currentUser = user;

        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select("username, avatar_url")
                .eq("id", user.id)
                .maybeSingle();

        if (profileError) {
            console.error("Ошибка загрузки профиля:", profileError.message);
        }

        const { data: roles, error: roleError } =
            await supabaseClient
                .from("user_roles")
                .select("role")
                .eq("user_id", user.id);

        if (roleError) {
            console.error("Ошибка загрузки роли:", roleError.message);
        }

        currentRole = roles && roles.length > 0
            ? roles[0].role
            : "user";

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

    async function checkSession() {
        const { data, error } = await supabaseClient.auth.getSession();

        if (error) {
            console.error("Ошибка проверки сессии:", error.message);
        }

        if (data.session) {
            await loadUserData(data.session.user);
        } else {
            currentUser = null;
            showAuth();
        }
    }

    supabaseClient.auth.onAuthStateChange(async function (event, session) {
        if (session) {
            await loadUserData(session.user);
        } else {
            currentUser = null;
            currentRole = "user";
            showAuth();
        }
    });

    checkSession();

    // =====================================
    // 7. ФИЛЬТРАЦИЯ ЖАНРОВ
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
    // 8. ОТКРЫТИЕ ИСТОРИЙ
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
    // 9. КНОПКИ НАЗАД И КАТАЛОГ
    // =====================================

    document.getElementById("back-to-catalog").addEventListener("click", function () {
        showHome();

        document.getElementById("catalog").scrollIntoView({
            behavior: "smooth"
        });
    });

    document.getElementById("back-to-home").addEventListener("click", showHome);

    const storiesButton = document.querySelector(".main-button");

    if (storiesButton) {
        storiesButton.addEventListener("click", function () {
            document.getElementById("catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    // =====================================
    // 10. ЗАПИСЬ НА ИГРУ — ПОКА ДЕМО
    // =====================================

    document.getElementById("booking-button").addEventListener("click", function () {
        showHome();

        document.getElementById("schedule").scrollIntoView({
            behavior: "smooth"
        });
    });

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
    // 11. ПРОФИЛЬ
    // =====================================

    document.querySelector(".profile-button").addEventListener("click", function () {
        if (currentUser) {
            showProfile();
        }
    });

    // =====================================
    // 12. НИЖНЕЕ МЕНЮ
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
    // 13. ОТЗЫВЫ
    // =====================================

    document.getElementById("reviews-button").addEventListener("click", function () {
        alert("Отзывы появятся после первых прохождений!");
    });

});
