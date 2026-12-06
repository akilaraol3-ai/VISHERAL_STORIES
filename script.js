
document.addEventListener("DOMContentLoaded", function () {

    const genreButtons = document.querySelectorAll(".genre-button[data-genre]");
    const storyCards = document.querySelectorAll(".story-card");

    const homePage = document.getElementById("home-page");
    const storyPage = document.getElementById("story-page");

    const backButton = document.getElementById("back-to-catalog");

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

    // Фильтрация жанров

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

    // Открытие страницы истории

    storyCards.forEach(function (card) {
        card.addEventListener("click", function () {

            const storyId = card.getAttribute("data-story");
            const story = stories[storyId];

            if (!story) return;

            document.getElementById("detail-title").textContent = story.title;
            document.getElementById("detail-genre").textContent = story.genre;
            document.getElementById("detail-description").textContent = story.description;
            document.getElementById("detail-duration").textContent = story.duration;
            document.getElementById("detail-rating").textContent = story.rating;

            homePage.style.display = "none";
            storyPage.style.display = "block";

            window.scrollTo(0, 0);
        });
    });

    // Возвращение в каталог

    backButton.addEventListener("click", function () {
        storyPage.style.display = "none";
        homePage.style.display = "block";

        document.getElementById("catalog").scrollIntoView({
            behavior: "smooth"
        });
    });

    // Кнопка каталога на главной

    const storiesButton = document.querySelector(".main-button");

    if (storiesButton) {
        storiesButton.addEventListener("click", function () {
            document.getElementById("catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    // Временные кнопки

    document.querySelector(".profile-button").addEventListener("click", function () {
        alert("Профиль скоро появится!");
    });

    document.getElementById("booking-button").addEventListener("click", function () {
        alert("Расписание и запись скоро появятся!");
    });

    document.getElementById("reviews-button").addEventListener("click", function () {
        alert("Отзывы появятся после первых прохождений!");
    });

});
