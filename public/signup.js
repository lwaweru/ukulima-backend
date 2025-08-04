document.getElementById("signupForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const form = e.target;
  const data = {
    name: form.name.value.trim(),
    email: form.email.value.trim(),
    password: form.password.value.trim(),
    phone: form.phone.value.trim(),
    location: form.location.value.trim(),
    role: form.role.value.trim()
  };

  // Basic validation
  if (!data.name || !data.email || !data.password || !data.phone || !data.location || !data.role) {
    alert("Please fill in all fields.");
    return;
  }

  if (data.password.length < 8) {
    alert("Password must be at least 8 characters long.");
    return;
  }

  try {
    const res = await fetch("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await res.json();
    if (res.ok) {
      alert("✅ Account created successfully!\nYou can now log in.");

      window.location.href = "signin.html";
    } else {
      alert(result.message || "Signup failed.");
    }
  } catch (error) {
    alert("An error occurred. Please try again.");
    console.error("Signup error:", error);
  }
});
document.getElementById("toggleSignupPassword").addEventListener("click", function () {
  const input = document.getElementById("signupPassword");
  const icon = this.querySelector("i");
  const type = input.type === "password" ? "text" : "password";
  input.type = type;
  icon.classList.toggle("fa-eye");
  icon.classList.toggle("fa-eye-slash");
});
