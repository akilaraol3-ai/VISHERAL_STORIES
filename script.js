
document.addEventListener("DOMContentLoaded", () => {
  const navButtons = document.querySelectorAll(".nav-item");

  navButtons.forEach((button) => {
    button.addEventListener("click", () => {
      navButtons.forEach((item) => {
        item.classList.remove("active");
      });

      button.classList.add("active");
    });
  });

  const profileButton = document.querySelector(".profile-button");

  if (profileButton) {
    profileButton.addEventListener("click", () => {
      alert("Профиль VISHERAL STORIES скоро появится!");
    });
  }

  const storiesButton = document.querySelector(".featured-card button");

  if (storiesButton) {
    storiesButton.addEventListener("click", () => {
      alert("Каталог историй скоро откроется!");
    });
  }
});
