
document.addEventListener("DOMContentLoaded", () => {
  const navLinks = document.querySelectorAll(".bottom-nav a");

  navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();

      navLinks.forEach((item) => {
        item.classList.remove("active");
      });

      link.classList.add("active");

      const section = link.textContent.trim();

      alert("Раздел «" + section + "» скоро появится!");
    });
  });

  const profileButton = document.querySelector(".profile-button");

  if (profileButton) {
    profileButton.addEventListener("click", () => {
      alert("Профиль VISHERAL STORIES скоро появится!");
    });
  }

  const storiesButton = document.querySelector(".main-button");

  if (storiesButton) {
    storiesButton.addEventListener("click", () => {
      alert("Каталог историй скоро откроется!");
    });
  }
});
