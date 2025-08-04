const API_URL = "http://localhost:3000/api/users"; // Change if hosted

document.addEventListener("DOMContentLoaded", fetchUsers);

async function fetchUsers() {
  try {
    const res = await fetch(API_URL);
    const users = await res.json();
    const tbody = document.getElementById("userTable");
    tbody.innerHTML = "";

    users.forEach(user => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${user.name}</td>
        <td>${user.email}</td>
        <td>${user.role}</td>
        <td>${user.status}</td>
        <td>
          <button class="edit-btn" onclick="editUser(${user.user_id})">Edit</button>
          <button class="delete-btn" onclick="deleteUser(${user.user_id})">Delete</button>
          <button class="status-btn" onclick="toggleStatus(${user.user_id}, '${user.status}')">
            ${user.status === "active" ? "Suspend" : "Activate"}
          </button>
        </td>
      `;
      tbody.appendChild(row);
    });
  } catch (err) {
    console.error("Error fetching users:", err);
  }
}

async function addUser() {
  const name = document.getElementById("newName").value.trim();
  const email = document.getElementById("newEmail").value.trim();
  const phone = document.getElementById("newPhone").value.trim();
  const location = document.getElementById("newLocation").value.trim();
  const password = document.getElementById("newPassword").value.trim();
  const role = document.getElementById("newRole").value;

  if (!name || !email || !password || password.length < 8) {
    return alert("Please provide valid user details (password must be at least 8 characters).");
  }

  try {
    const res = await fetch("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, location, password, role })
    });

    const data = await res.json();
    if (res.ok) {
      alert("✅ User added successfully!");
      fetchUsers();
      document.querySelectorAll(".form-container input").forEach(i => i.value = "");
    } else {
      alert(data.message || "Failed to add user.");
    }
  } catch (err) {
    console.error("Add user error:", err);
  }
}

async function editUser(id) {
  try {
    const res = await fetch(`${API_URL}/${id}`);
    if (!res.ok) throw new Error("Failed to fetch user");

    const user = await res.json();

    // Fill modal with user data
    document.getElementById("editUserId").value = user.user_id;
    document.getElementById("editName").value = user.name;
    document.getElementById("editEmail").value = user.email;
    document.getElementById("editPhone").value = user.phone || "";
    document.getElementById("editLocation").value = user.location || "";
    document.getElementById("editRole").value = user.role;

    // Show modal
    const modal = new bootstrap.Modal(document.getElementById("editUserModal"));
    modal.show();

  } catch (err) {
    console.error("Edit error:", err);
    alert("Could not load user for editing.");
  }
}

async function saveEdit() {
  const user_id = document.getElementById("editUserId").value;
  const name = document.getElementById("editName").value.trim();
  const email = document.getElementById("editEmail").value.trim();
  const phone = document.getElementById("editPhone").value.trim();
  const location = document.getElementById("editLocation").value.trim();
  const role = document.getElementById("editRole").value;

  if (!name || !email) return alert("Name and email are required.");

  try {
    const res = await fetch(`${API_URL}/${user_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, location, role })
    });

    if (res.ok) {
      alert("✅ User updated.");
      fetchUsers();
      bootstrap.Modal.getInstance(document.getElementById("editUserModal")).hide();
    } else {
      alert("Update failed.");
    }
  } catch (err) {
    console.error("Save error:", err);
  }
}


async function deleteUser(id) {
  if (!confirm("Are you sure you want to delete this user?")) return;

  try {
    const res = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
    if (res.ok) {
      alert("🗑️ User deleted.");
      fetchUsers();
    } else {
      alert("Failed to delete user.");
    }
  } catch (err) {
    console.error("Error deleting user:", err);
  }
}

async function toggleStatus(id, currentStatus) {
  const newStatus = currentStatus === "active" ? "suspended" : "active";

  try {
    const res = await fetch(`${API_URL}/${id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus })
    });

    if (res.ok) {
      fetchUsers();
    } else {
      alert("Failed to update status.");
    }
  } catch (err) {
    console.error("Status update error:", err);
  }
}
