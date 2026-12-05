
document.addEventListener("DOMContentLoaded", function () {

    const genreButtons = document.querySelectorAll(".genre-button");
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

                if (genre === "all" || cardGenre === genre) {
                    card.style.display = "";
                } else {
                    card.style.display = "none";
                }

            });

        });

    });

    const storiesButton = document.querySelector(".main-button");

    if (storiesButton) {
        storiesButton.addEventListener("click", function () {
            document.querySelector("#catalog").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    const profileButton = document.querySelector(".profile-button");

    if (profileButton) {
        profileButton.addEventListener("click", function () {
            alert("Профиль VISHERAL STORIES скоро появится!");
        });
    }

});
