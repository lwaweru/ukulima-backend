document.getElementById("setNewPasswordForm")?.addEventListener("submit", async function (e) {
  e.preventDefault();

  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get("token");

  if (!token) {
    alert("❌ Invalid or missing token.");
    return;
  }

  const newPassword = e.target.newPassword.value.trim();
  const confirmPassword = e.target.confirmPassword.value.trim();

  if (newPassword.length < 8) {
    alert("❌ Password must be at least 8 characters.");
    return;
  }

  if (newPassword !== confirmPassword) {
    alert("❌ Passwords do not match.");
    return;
  }

  try {
    const response = await fetch("http://localhost:3000/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password: newPassword })
    });

    const result = await response.json();
    if (response.ok) {
      alert("✅ Password updated successfully. You can now log in.");
      window.location.href = "signin.html";
    } else {
      alert("❌ " + result.message);
    }
  } catch (error) {
    console.error("Error:", error);
    alert("⚠️ Something went wrong. Please try again.");
  }
});

// Toggle visibility for new password
document.getElementById("toggleNewPassword")?.addEventListener("click", function () {
  const input = document.getElementById("newPassword");
  input.type = input.type === "password" ? "text" : "password";
  this.classList.toggle("fa-eye");
  this.classList.toggle("fa-eye-slash");
});

// Toggle visibility for confirm password
document.getElementById("toggleConfirmPassword")?.addEventListener("click", function () {
  const input = document.getElementById("confirmPassword");
  input.type = input.type === "password" ? "text" : "password";
  this.classList.toggle("fa-eye");
  this.classList.toggle("fa-eye-slash");
});
