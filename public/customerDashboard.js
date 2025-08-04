const BASE_URL = "http://localhost:3000";

function logout() {
  localStorage.clear();
  window.location.href = "signin.html";
}

document.addEventListener("DOMContentLoaded", async () => {
  const productList = document.getElementById("productList");
  const orderModal = new bootstrap.Modal(document.getElementById("orderModal"));
  const orderForm = document.getElementById("orderForm");
  const orderHistoryList = document.getElementById("orderHistoryList");
  const categorySidebar = document.getElementById("categorySidebar");
  const notificationTable = document.getElementById("customerNotifications");

  let selectedProduct = null;
  let allProducts = [];
  const user = JSON.parse(localStorage.getItem("user"));
  const customerId = user?.user_id;
  const customerRole = user?.role;

  const categoryImageMap = {
    1: "images/Wheat.jpg", 2: "images/Potatoes1.jpg", 3: "images/Honey1.png",
    4: "images/beef.jpg", 5: "images/milk.jpg", 6: "images/AloeVera.jpg",
    7: "images/Fish1.png", 8: "images/chicken1.jpg", 9: "images/Legumes.jpg",
    10: "images/Spice1.jpg", 11: "images/Eggs1.png", 12: "images/Nuts1.jpg",
    13: "images/Flower.png", 14: "images/Sweet Potatoes.jpg", 15: "images/Tea and Beverages.jpg"
  };

  const categories = [
    { id: 5, name: "Dairy Products" }, { id: 11, name: "Eggs" }, { id: 7, name: "Fishery" },
    { id: 13, name: "Flowers & Ornamentals" }, { id: 2, name: "Fruits & Vegetables" },
    { id: 1, name: "Grains" }, { id: 6, name: "Herbs & Medicinal" },
    { id: 3, name: "Honey & Beekeeping" }, { id: 9, name: "Legumes" },
    { id: 4, name: "Livestock" }, { id: 12, name: "Nuts & Seeds" },
    { id: 8, name: "Poultry" }, { id: 10, name: "Spices" },
    { id: 15, name: "Tea and Beverages" }, { id: 14, name: "Tubers" }
  ];

  if (categorySidebar) {
    categorySidebar.innerHTML = categories.map(cat => `
      <button class="btn btn-outline-secondary w-100 mb-1 category-filter" data-id="${cat.id}">
        ${cat.name}
      </button>
    `).join("");
  }

  try {
    const res = await fetch(`${BASE_URL}/api/produce`);
    const products = await res.json();
    if (Array.isArray(products)) {
      allProducts = products;
      renderProducts(allProducts);
    } else {
      productList.innerHTML = "<p class='text-danger'>No products available.</p>";
    }
  } catch (err) {
    productList.innerHTML = "<p class='text-danger'>Failed to load products.</p>";
  }

  function renderProducts(productsToRender) {
    productList.innerHTML = "";
    if (productsToRender.length === 0) {
      productList.innerHTML = `<div class="col-12 text-center mt-4">
        <div class="alert alert-danger">
          <i class="fa fa-exclamation-circle"></i> No matching product found.
        </div>
      </div>`;
      return;
    }

    productsToRender.forEach(product => {
      const fallback = categoryImageMap[product.category_id] || 'https://via.placeholder.com/300x180?text=Produce';
      const imageUrl = (product.image_url && product.image_url !== "default.jpg") ? product.image_url : fallback;

      const card = document.createElement("div");
      card.className = "col-md-4 mb-4";
      card.innerHTML = `
        <div class="card h-100">
          <img src="${imageUrl}" class="card-img-top product-img" alt="${product.name}">
          <div class="card-body d-flex flex-column">
            <h5 class="card-title"><i class="fa fa-leaf"></i> ${product.name}</h5>
            <p class="card-text price-tag"><i class="fa fa-tag"></i> Ksh ${product.price_per_unit} / ${product.unit}</p>
            <p class="card-text mb-2">${product.category || 'Uncategorized'}</p>
            <button class="btn btn-warning w-100 mt-auto order-btn" data-id="${product.produce_id}" data-name="${product.name}" data-price="${product.price_per_unit}">
              <i class="fa fa-cart-plus"></i> Order Now
            </button>
          </div>
        </div>`;
      productList.appendChild(card);
    });
  }

  document.getElementById("searchButton")?.addEventListener("click", () => {
    const keyword = document.getElementById("searchInput").value.trim().toLowerCase();
    if (!keyword) return renderProducts(allProducts);
    const filtered = allProducts.filter(product =>
      product.name.toLowerCase().includes(keyword) ||
      (product.category || "").toLowerCase().includes(keyword)
    );
    renderProducts(filtered);
  });

  categorySidebar?.addEventListener("click", (e) => {
    const btn = e.target.closest(".category-filter");
    if (!btn) return;
    const categoryId = parseInt(btn.dataset.id);
    const filtered = allProducts.filter(p => p.category_id == categoryId);
    renderProducts(filtered);
  });

  productList.addEventListener("click", (e) => {
    if (e.target.closest(".order-btn")) {
      const btn = e.target.closest(".order-btn");
      selectedProduct = {
        produce_id: btn.getAttribute("data-id"),
        name: btn.getAttribute("data-name"),
        price: parseFloat(btn.getAttribute("data-price"))
      };
      document.getElementById("modalProduceName").value = selectedProduct.name;
      document.getElementById("modalUnitPrice").value = `Ksh ${selectedProduct.price.toFixed(2)}`;
      document.getElementById("orderQuantity").value = 1;
      document.getElementById("totalPrice").value = `Ksh ${selectedProduct.price.toFixed(2)}`;
      orderModal.show();
    }
  });

  document.getElementById("orderQuantity").addEventListener("input", function () {
    if (!selectedProduct) return;
    const qty = parseInt(this.value) || 1;
    const total = selectedProduct.price * qty;
    document.getElementById("totalPrice").value = `Ksh ${total.toFixed(2)}`;
  });

  orderForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!selectedProduct) return;
    const quantity = parseInt(document.getElementById("orderQuantity").value);
    if (!user || customerRole !== "customer") return alert("You must be logged in as a customer to order.");
    const orderPayload = {
      customer_id: customerId,
      items: [{ produce_id: selectedProduct.produce_id, quantity }]
    };

    try {
      const res = await fetch(`${BASE_URL}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload)
      });
      const data = await res.json();
      if (res.ok && data.order_id) {
        alert("✅ Order placed!");
        orderModal.hide();
        await showInvoice(data.order_id);
        loadCustomerOrders();
      } else {
        alert(data.message || "Failed to place order.");
      }
    } catch (err) {
      console.error("Order submit error:", err);
    }
  });

  async function showInvoice(orderId) {
    try {
      const res = await fetch(`${BASE_URL}/api/invoices/${orderId}`);
      const invoice = await res.json();
      if (!res.ok || !invoice) return;
      const html = `
        <div class="alert alert-info d-flex justify-content-between align-items-center mt-3">
          <div>
            <strong>🧾 Invoice #${invoice.invoice_id}</strong><br>
            Total: Ksh ${invoice.total}<br>
            Issued At: ${new Date(invoice.issued_at).toLocaleString()}
          </div>
          <button class="btn btn-sm btn-outline-danger delete-invoice" data-id="${invoice.invoice_id}">
            <i class="fa fa-trash"></i>
          </button>
        </div>`;
      const invoiceRow = document.createElement("tr");
      invoiceRow.innerHTML = `<td colspan="5">${html}</td>`;
      orderHistoryList.prepend(invoiceRow);
    } catch (err) {
      console.error("Invoice error:", err);
    }
  }

  async function loadCustomerOrders() {
    if (!customerId || !orderHistoryList) return;
    try {
      const res = await fetch(`${BASE_URL}/api/orders?user_id=${customerId}&role=customer`);
      const orders = await res.json();
      const customerOrders = orders.filter(o => o.customer_id == customerId);
      orderHistoryList.innerHTML = "";

      if (customerOrders.length === 0) {
        orderHistoryList.innerHTML = `<tr><td colspan="5" class="text-muted text-center">You have no orders yet.</td></tr>`;
        return;
      }

      for (const order of customerOrders) {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${order.order_id}</td>
          <td>${order.total_amount ? `Ksh ${order.total_amount}` : '-'}</td>
          <td>${order.status}</td>
          <td>${new Date(order.created_at).toLocaleString()}</td>
          <td>
            ${order.status === 'Pending' ? `
              <button class="btn btn-sm btn-primary edit-order" data-id="${order.order_id}"><i class="fa fa-edit"></i></button>
              <button class="btn btn-sm btn-danger delete-order" data-id="${order.order_id}"><i class="fa fa-trash"></i></button>
            ` : `
              <button class="btn btn-sm btn-secondary view-invoice" data-id="${order.order_id}"><i class="fa fa-file-invoice"></i></button>
            `}
          </td>`;
        orderHistoryList.appendChild(row);
      }
    } catch (err) {
      console.error("Orders fetch error:", err);
    }
  }

  orderHistoryList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const orderId = btn.dataset.id;

    if (btn.classList.contains("edit-order")) {
      const newQty = prompt("Enter new quantity:");
      if (!newQty || isNaN(newQty) || newQty <= 0) return alert("Invalid quantity.");
      const res = await fetch(`${BASE_URL}/api/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: newQty })
      });
      if (res.ok) {
        alert("✅ Order updated!");
        loadCustomerOrders();
      } else {
        alert("Failed to update.");
      }
    } else if (btn.classList.contains("delete-order")) {
      if (!confirm("Are you sure you want to delete this order?")) return;
      const res = await fetch(`${BASE_URL}/api/orders/${orderId}`, { method: "DELETE" });
      if (res.ok) {
        alert("🗑️ Order deleted.");
        loadCustomerOrders();
      }
    } else if (btn.classList.contains("view-invoice")) {
      await showInvoice(orderId);
    } else if (btn.classList.contains("delete-invoice")) {
      const invoiceId = btn.dataset.id;
      if (!confirm("Delete this invoice?")) return;
      const res = await fetch(`${BASE_URL}/api/invoices/${invoiceId}`, { method: "DELETE" });
      if (res.ok) {
        alert("🗑️ Invoice deleted.");
        loadCustomerOrders();
      }
    }
  });

  // ✅ Notification section with aligned delete button
  async function loadCustomerNotifications() {
    try {
      const res = await fetch(`${BASE_URL}/api/farmer-notifications/${customerId}`);
      const notifications = await res.json();
      notificationTable.innerHTML = notifications.length === 0
        ? `<tr><td colspan="4" class="text-muted text-center">No notifications yet.</td></tr>`
        : notifications.map((n, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${n.message}</td>
            <td>${new Date(n.created_at).toLocaleString()}</td>
            <td class="text-center">
              <button class="btn btn-sm btn-outline-danger delete-notif" data-id="${n.notification_id}">
                <i class="fa fa-trash"></i>
              </button>
            </td>
          </tr>`).join('');
    } catch (err) {
      console.error("Notification load error:", err);
    }
  }

  notificationTable.addEventListener("click", async (e) => {
    const btn = e.target.closest(".delete-notif");
    if (!btn) return;
    const id = btn.dataset.id;
    if (!confirm("Delete this notification?")) return;
    const res = await fetch(`${BASE_URL}/api/farmer-notifications/${id}`, { method: "DELETE" });
    if (res.ok) {
      loadCustomerNotifications();
    }
  });

  loadCustomerOrders();
  loadCustomerNotifications();
});
