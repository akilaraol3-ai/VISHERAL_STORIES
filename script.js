
document.addEventListener("DOMContentLoaded", () => {

    // Фильтрация историй по жанрам
    const genreButtons = document.querySelectorAll(".genre-button");
    const storyCards = document.querySelectorAll(".story-card");

    genreButtons.forEach((button) => {
        button.addEventListener("click", () => {

            const selectedGenre = button.dataset.genre;

            genreButtons.forEach((item) => {
                item.classList.remove("active");
            });

            button.classList.add("active");

            storyCards.forEach((card) => {
                if (
                    selectedGenre === "all" ||
                    card.dataset.genre === selectedGenre
                ) {
                    card.style.display = "block";
                } else {
                    card.style.display = "none";
                }
            });

        });
    });

    // Кнопка просмотра историй
    const storiesButton = document.querySelector(".main-button");

    if (storiesButton) {
        storiesButton.addEventListener("click", () => {
            document.querySelector("#catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    // Кнопка профиля
    const profileButton = document.querySelector(".profile-button");

    if (profileButton) {
        profileButton.addEventListener("click", () => {
            alert("Профиль VISHERAL STORIES скоро появится!");
        });
    }

    // Нижнее меню
    const navLinks = document.querySelectorAll(".bottom-nav a");

    navLinks.forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();

            navLinks.forEach((item) => {
                item.classList.remove("active");
            });

            link.classList.add("active");

            if (link.textContent.trim() === "Истории") {
                document.querySelector("#catalog").scrollIntoView({
                    behavior: "smooth"
                });
            } else if (link.textContent.trim() !== "Главная") {
                alert("Этот раздел скоро появится!");
            } else {
                window.scrollTo({
                    top: 0,
                    behavior: "smooth"
                });
            }
        });
    });

});
