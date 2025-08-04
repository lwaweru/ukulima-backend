function logout() {
  localStorage.clear();
  window.location.href = "signin.html";
}

document.addEventListener("DOMContentLoaded", () => {
  // Existing top buttons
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

  // Sidebar buttons in Admin.html (optional: alert for demonstration)
  document.querySelectorAll(".sidebar button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const label = btn.textContent.trim();
      switch (label) {
        case "Manage Users":
          console.log("Navigating to manageUsers.html");
          break;
        case "Orders":
          console.log("Navigating to orders.html");
          break;
        case "Reports":
          console.log("Navigating to reports.html");
          break;
        case "Invoices":
          console.log("Navigating to invoices.html");
          break;
        case "Send Notifications":
          console.log("Navigating to sendNotification.html");
          break;
        case "Customer View":
          console.log("Navigating to customerDashboard.html");
          break;
        case "Home":
          console.log("Navigating to index.html");
          break;
        case "Logout":
          logout();
          break;
        default:
          console.log("Unknown button clicked:", label);
      }
    });
  });
});
