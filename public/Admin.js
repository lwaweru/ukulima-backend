function logout() {
  localStorage.clear();
  window.location.href = "signin.html";
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".btn-outline-light").forEach((btn, index) => {
    btn.addEventListener("click", () => {
      switch (index) {
        case 0:
          alert("Redirecting...");
          // window.location.href = "manageUsers.html";
          break;
        case 1:
          alert("Redirecting to Inventory Management...");
          // window.location.href = "inventory.html";
          break;
        case 2:
          alert("Redirecting to Reports...");
          // window.location.href = "reports.html";
          break;
        default:
          break;
      }
    });
  });
});
