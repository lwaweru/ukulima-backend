document.getElementById("saleForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const product = document.getElementById("product").value.trim();
  const quantity = parseFloat(document.getElementById("quantity").value);
  const price = parseFloat(document.getElementById("price").value);
  const buyer = document.getElementById("buyer").value.trim();
  const total = quantity * price;
  const date = new Date().toLocaleString();
  const orderId = document.getElementById("orderId").value;

  const user = JSON.parse(localStorage.getItem("user"));
  const farmer_id = user?.user_id;

  if (!farmer_id) return alert("Not logged in. Please login as a farmer.");

  try {
    const res = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_name: product,
        quantity,
        price,
        buyer,
        total,
        farmer_id,
        order_id: orderId
      })
    });

    if (!res.ok) throw new Error("Sale failed");

    if (orderId) {
      await fetch(`/api/orders/${orderId}`, {
        method: "DELETE"
      });
      document.getElementById("orderId").value = "";
      loadOrders();
    }

    document.getElementById("rProduct").innerText = product;
    document.getElementById("rQuantity").innerText = quantity;
    document.getElementById("rPrice").innerText = price.toFixed(2);
    document.getElementById("rTotal").innerText = total.toFixed(2);
    document.getElementById("rBuyer").innerText = buyer;
    document.getElementById("rDate").innerText = date;
    document.getElementById("receiptContainer").classList.remove("d-none");

    alert("✅ Sale recorded successfully!");
    this.reset();
    loadInvoices(); // ✅ refresh invoice list after sale
  } catch (err) {
    alert("❌ Error: " + err.message);
  }
});

function downloadReceipt() {
  const content = `
    Receipt - Ukulima Farm Market\n
    Product: ${document.getElementById("rProduct").innerText}
    Quantity: ${document.getElementById("rQuantity").innerText} kg
    Price per Kg: KES ${document.getElementById("rPrice").innerText}
    Total: KES ${document.getElementById("rTotal").innerText}
    Buyer: ${document.getElementById("rBuyer").innerText}
    Date: ${document.getElementById("rDate").innerText}
  `;

  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "Ukulima_Receipt.txt";
  a.click();

  URL.revokeObjectURL(url);
}

async function loadOrders() {
  const user = JSON.parse(localStorage.getItem("user"));
  if (!user || user.role !== "farmer") return;

  try {
    const res = await fetch(`/api/orders?user_id=${user.user_id}&role=${user.role}`);
    const orders = await res.json();
    const tbody = document.getElementById("orderTableBody");
    tbody.innerHTML = "";

    orders.forEach((order) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${order.order_id}</td>
        <td>${order.customer_name || "N/A"}</td>
        <td>KES ${order.total_amount.toFixed(2)}</td>
        <td>${order.status}</td>
        <td>${new Date(order.created_at).toLocaleString()}</td>
        <td>
          <button class="btn btn-sm btn-primary" onclick='fillSaleForm(${JSON.stringify(order)})'>Sell</button>
          <button class="btn btn-sm btn-danger" onclick='deleteOrder(${order.order_id})'>Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error("Failed to load orders:", err);
  }
}

function fillSaleForm(order) {
  document.getElementById("product").value = order.product_name || "";
  document.getElementById("quantity").value = order.quantity || "";
  document.getElementById("price").value = order.unit_price || "";
  document.getElementById("buyer").value = order.customer_name || "";
  document.getElementById("orderId").value = order.order_id;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteOrder(orderId) {
  if (!confirm("Are you sure you want to delete this order?")) return;
  try {
    await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
    loadOrders();
  } catch (err) {
    alert("Failed to delete order.");
  }
}

async function loadInvoices() {
  const user = JSON.parse(localStorage.getItem("user"));
  if (!user) return;

  try {
    const res = await fetch(`/api/invoices?user_id=${user.user_id}&role=${user.role}`);
    if (!res.ok) throw new Error("Failed to load invoices");

    const invoices = await res.json();
    const tbody = document.getElementById("invoiceTableBody");
    tbody.innerHTML = "";

    invoices.forEach((invoice) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${invoice.invoice_id}</td>
        <td>${invoice.order_id}</td>
        <td>${invoice.customer_name || "N/A"}</td>
        <td>KES ${parseFloat(invoice.total).toFixed(2)}</td>
        <td>${new Date(invoice.issued_at).toLocaleString()}</td>
        <td>
          <button class="btn btn-sm btn-danger" onclick="deleteInvoice(${invoice.invoice_id})">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

  } catch (err) {
    console.error("Error loading invoices:", err);
  }
}

async function deleteInvoice(invoiceId) {
  if (!confirm("Are you sure you want to delete this invoice?")) return;
  try {
    await fetch(`/api/invoices/${invoiceId}`, { method: "DELETE" });
    loadInvoices();
  } catch (err) {
    alert("Failed to delete invoice.");
  }
}

window.addEventListener("DOMContentLoaded", () => {
  loadOrders();
  loadInvoices(); // ✅ load invoices on page load
});

function logout() {
  localStorage.clear();
  alert("✅ Logging out...");
  window.location.href = "signin.html";
}

function goBackToDashboard() {
  const user = JSON.parse(localStorage.getItem("user"));
  if (!user || !user.role) {
    alert("User role not found.");
    return;
  }

  switch (user.role) {
    case "admin":
      window.location.href = "admin.html";
      break;
    case "farmer":
      window.location.href = "farmer.html";
      break;
    case "customer":
      window.location.href = "customerDashboard.html";
      break;
    default:
      alert("Unrecognized user role.");
  }
}

window.goBackToDashboard = goBackToDashboard;
window.logout = logout;
