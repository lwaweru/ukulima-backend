document.addEventListener("DOMContentLoaded", () => {
  const listingContainer = document.getElementById("listingContainer");

  // ✅ Check if logged-in user exists
  const user = JSON.parse(localStorage.getItem("user"));

  if (!user || user.role !== "farmer") {
    alert("You must be logged in as a farmer to view your listings.");
    window.location.href = "signin.html";
    return;
  }

  // ✅ Category ID to Label mapping
  const categoryMap = {
    1: "Grains", 2: "Fruits & Vegetables", 3: "Honey & Beekeeping", 4: "Livestock",
    5: "Dairy Products", 6: "Herbs & Medicinal", 7: "Fishery", 8: "Poultry",
    9: "Legumes", 10: "Spices", 11: "Eggs", 12: "Nuts & Seeds",
    13: "Flowers & Ornamentals", 14: "Tubers"
  };

  // ✅ Fetch listings for the logged-in farmer
  fetch(`/api/farmer/listings?user_id=${user.user_id}`)
    .then(res => {
      if (!res.ok) {
        throw new Error("Failed to fetch listings");
      }
      return res.json();
    })
    .then(data => {
      if (!data || data.length === 0) {
        listingContainer.innerHTML = "<p class='text-center'>No listings found.</p>";
        return;
      }

      listingContainer.innerHTML = ""; // clear existing

      data.forEach(item => {
        const categoryLabel = categoryMap[item.category_id] || "Other";

        const card = document.createElement("div");
        card.className = "col-md-4";
        card.innerHTML = `
          <div class="card shadow-sm p-3 position-relative">
            <h5>${item.name}</h5>
            <p><strong>Category:</strong> ${categoryLabel}</p>
            <p><strong>Price:</strong> Ksh ${item.price_per_unit}</p>
            <p><strong>Qty:</strong> ${item.quantity_available} ${item.unit}</p>
            <button class="btn btn-sm btn-danger position-absolute bottom-0 end-0 m-2" onclick="deleteListing(${item.produce_id})">
              <i class="fa fa-trash"></i> Delete
            </button>
          </div>
        `;
        listingContainer.appendChild(card);
      });
    })
    .catch(err => {
      console.error("Error fetching listings:", err);
      listingContainer.innerHTML = "<p class='text-danger text-center'>Failed to load listings.</p>";
    });
});

// ✅ Delete listing function
function deleteListing(produceId) {
  if (!confirm("Are you sure you want to delete this listing?")) return;

  fetch(`/api/produce/${produceId}`, {
    method: "DELETE"
  })
    .then(res => {
      if (!res.ok) throw new Error("Failed to delete listing.");
      alert("✅ Listing deleted successfully.");
      location.reload(); // refresh UI
    })
    .catch(err => {
      console.error("Delete error:", err);
      alert("❌ Error deleting listing.");
    });
}
function logout() {
    localStorage.clear();
    alert("✅Farmer Logging out..")
    window.location.href = "signin.html";
  }