// Auto-fill email if remembered
window.addEventListener("DOMContentLoaded", () => {
  const savedEmail = localStorage.getItem("rememberedEmail");
  if (savedEmail) {
    document.querySelector('input[name="email"]').value = savedEmail;
    document.getElementById("rememberMe").checked = true;
  }
});

document.getElementById("loginForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const form = e.target;
  const email = form.email.value.trim();
  const password = form.password.value.trim();
  const remember = document.getElementById("rememberMe").checked;

  // Save or clear email based on rememberMe checkbox
  if (remember) {
    localStorage.setItem("rememberedEmail", email);
  } else {
    localStorage.removeItem("rememberedEmail");
  }

  const data = { email, password };

  try {
    const res = await fetch("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await res.json();

    // Check if response is OK and contains user and role
    if (res.ok && result.user && result.user.role) {
      alert("✅ Login successful!");

      // Save token and user details in localStorage
      localStorage.setItem("token", result.token);
      localStorage.setItem("user", JSON.stringify(result.user));

      // Redirect based on role
      const role = result.user.role.toLowerCase();

      if (role === "admin") {
        window.location.href = "Admin.html";
      } else if (role === "farmer") {
        window.location.href = "farmer.html";
      } else {
        window.location.href = "customerDashboard.html"; // correct for customers
      }
    } else {
      alert(result.message || "❌ Invalid email or password.");
    }
  } catch (error) {
    alert("❌ An error occurred. Please try again.");
    console.error("Login error:", error);
  }
});

// Password visibility toggle
document.getElementById("toggleLoginPassword").addEventListener("click", function () {
  const input = document.getElementById("loginPassword");
  const icon = this.querySelector("i");
  const type = input.type === "password" ? "text" : "password";
  input.type = type;
  icon.classList.toggle("fa-eye");
  icon.classList.toggle("fa-eye-slash");
});
