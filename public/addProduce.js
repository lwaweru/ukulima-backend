// Load categories on page load
window.addEventListener("DOMContentLoaded", async () => {
  const categorySelect = document.getElementById("category");

  try {
    const res = await fetch("/api/categories");
    const categories = await res.json();

    categories.forEach(cat => {
      const option = document.createElement("option");
      option.value = cat.category_id;
      option.textContent = cat.name;
      categorySelect.appendChild(option);
    });
  } catch (err) {
    console.error("❌ Failed to load categories:", err);
    alert("Error loading categories. Please try again later.");
  }
});

// Handle form submission
document.getElementById("addProduceForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const form = e.target;
  const user = JSON.parse(localStorage.getItem("user"));
  const farmer_id = user?.user_id;

  if (!farmer_id || user.role !== "farmer") {
    alert("Unauthorized: Please log in as a farmer.");
    return;
  }

  const name = form.name.value.trim();
  const categorySelect = form.category;
  const category_id = parseInt(categorySelect.value);
  const price = parseFloat(form.price.value);
  const quantity = parseInt(form.quantity.value);
  const unit = form.unit.value.trim();
  const description = form.description.value.trim();
  const image_url = "default.jpg"; // Placeholder image
  const is_available = 1;

  try {
    const response = await fetch("/api/produce", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        farmer_id,
        name,
        category_id,
        description,
        price_per_unit: price,
        quantity_available: quantity,
        unit,
        image_url,
        is_available
      })
    });

    const data = await response.json();

    if (response.ok) {
      alert("✅ Produce added successfully!");
      form.reset();
    } else {
      alert(`❌ Error: ${data.message || "Failed to add produce."}`);
    }
  } catch (err) {
    console.error("❌ Error submitting produce:", err);
    alert("Network or server error.");
  }
});

function logout() {
    localStorage.clear();
    alert("✅Farmer Logging out..")
    window.location.href = "signin.html";
  }