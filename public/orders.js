const API_URL = "http://localhost:3000/api/orders"; // update if hosted remotely

async function fetchOrders() {
  try {
    const user = JSON.parse(localStorage.getItem("user"));

    if (!user || !user.role || !user.user_id) {
      alert("User not found. Please log in again.");
      window.location.href = "signin.html";
      return;
    }

    const res = await fetch(`${API_URL}?role=${user.role}&user_id=${user.user_id}`);
    const orders = await res.json();
    const table = document.getElementById("ordersTable");
    table.innerHTML = "";

    orders.forEach(order => {
      const row = document.createElement("tr");
      row.id = `order-${order.order_id}`;

      row.innerHTML = `
  <td>#${order.order_id}</td>
  <td>${order.customer_name || "Unknown"}</td>
  <td>${order.phone || "N/A"}</td> <!-- ✅ NEW -->
  <td>
    <select class="status-select" onchange="updateStatus(${order.order_id}, this.value)">
      <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
      <option value="Confirmed" ${order.status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
      <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
    </select>
  </td>
  <td>Ksh ${order.total_amount.toFixed(2)}</td>
  <td>${new Date(order.created_at).toLocaleDateString()}</td>
  <td>
    <button class="delete-btn" onclick="deleteOrder(${order.order_id})">Delete</button>
  </td>
`;


      table.appendChild(row);
    });

  } catch (err) {
    console.error("Error fetching orders:", err);
  }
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

function logout() {
  localStorage.clear();
  alert("✅ Logging out...");
  window.location.href = "signin.html";
}

async function updateStatus(orderId, newStatus) {
  try {
    const res = await fetch(`http://localhost:3000/api/orders/${orderId}/status`, {
      method: 'PUT',
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus })
    });

    if (res.ok) {
      alert("Status updated.");

      // If delivered, mark as completed and remove
      if (newStatus === "Delivered") {
        await fetch(`http://localhost:3000/api/orders/${orderId}/status`, {
          method: 'PUT',
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "Completed" })
        });

        const row = document.getElementById(`order-${orderId}`);
        if (row) row.remove();

        alert("Order marked as Completed and removed from active list.");
      }

    } else {
      alert("Failed to update status.");
    }
  } catch (err) {
    console.error("Error updating status:", err);
  }
}

async function deleteOrder(orderId) {
  if (!confirm("Are you sure you want to delete this order?")) return;

  try {
    const res = await fetch(`http://localhost:3000/api/orders/${orderId}`, {
      method: 'DELETE'
    });

    if (res.ok) {
      alert("Order deleted.");
      fetchOrders();
    } else {
      const error = await res.json();
      alert(error.message || "Failed to delete order.");
    }
  } catch (err) {
    console.error("Error deleting order:", err);
  }
}

// Load orders on page load
fetchOrders();
