document.getElementById("changePasswordForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const email = e.target.email.value.trim();

  if (!email) {
    alert("❌ Please enter your email.");
    return;
  }

  try {
    const response = await fetch("http://localhost:3000/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email })
    });

    const contentType = response.headers.get("content-type");

    if (contentType && contentType.includes("application/json")) {
      const result = await response.json();

      if (response.ok) {
        alert("✅ Reset link sent! Check your email.");
      } else {
        alert("❌ " + (result.message || "Something went wrong."));
      }
    } else {
      alert("❌ Server error. Please try again.");
    }
  } catch (error) {
    console.error("Error:", error);
    alert("⚠️ Network or server issue. Please try again.");
  }
});
