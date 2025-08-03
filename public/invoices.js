document.addEventListener("DOMContentLoaded", () => {
  fetchInvoices();
  fetchPendingOrders();
});

function fetchInvoices() {
  fetch('/api/invoices')
    .then(response => response.json())
    .then(data => {
      const tableBody = document.getElementById("invoiceTableBody");
      tableBody.innerHTML = "";

      if (!Array.isArray(data) || data.length === 0) {
        tableBody.innerHTML = "<tr><td colspan='6'>No invoices found.</td></tr>";
        return;
      }

      data.forEach(inv => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>INV-${inv.invoice_id.toString().padStart(3, '0')}</td>
          <td>${inv.order_id}</td>
          <td>Ksh ${parseFloat(inv.total).toFixed(2)}</td>
          <td>${inv.customer_name || 'Unknown'}</td>
          <td>${new Date(inv.issued_at).toLocaleDateString()}</td>
          <td><button class="receipt-btn" onclick='issueReceipt(${inv.order_id}, ${inv.total}, ${JSON.stringify(inv.customer_name || "Unknown")})'>🧾 Receipt</button></td>
        `;
        tableBody.appendChild(row);
      });
    })
    .catch(err => {
      console.error("Error fetching invoices:", err);
      document.getElementById("invoiceTableBody").innerHTML =
        "<tr><td colspan='6'>Failed to load data.</td></tr>";
    });
}

function fetchPendingOrders() {
  fetch('/api/orders')
    .then(res => res.json())
    .then(orders => {
      const select = document.getElementById("orderSelect");
      select.innerHTML = `<option value="">-- Select Pending Order --</option>`;
      orders
        .filter(order => order.status === "Pending")
        .forEach(order => {
          const opt = document.createElement("option");
          opt.value = order.order_id;
          opt.text = `Order #${order.order_id} - ${order.customer_name} - Ksh ${parseFloat(order.total_amount).toFixed(2)}`;
          select.appendChild(opt);
        });
    });
}

function createInvoice() {
  const orderId = document.getElementById("orderSelect").value;
  if (!orderId) return alert("Please select an order.");

  fetch(`/api/orders`)
    .then(res => res.json())
    .then(orders => {
      const selected = orders.find(o => o.order_id == orderId);
      if (!selected) return alert("Order not found.");

      const invoicePayload = {
        order_id: selected.order_id,
        issued_to: selected.customer_id,
        total: parseFloat(selected.total_amount)
      };

      // 1. Create Receipt
      fetch('/api/receipts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invoicePayload)
      })
      .then(() => {
        // 2. Create Invoice
        return fetch('/api/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invoicePayload)
        });
      })
      .then(() => {
        // ✅ 3. Update Order Status to Confirmed
        return fetch(`/api/orders/${selected.order_id}/status`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'Confirmed' })
        });
      })
      .then(res => {
        if (res.ok) {
          alert("Invoice created and order marked as Confirmed!");
          fetchInvoices();
          document.getElementById("orderSelect").value = "";

          // Also refresh order dropdown (to remove the one you just invoiced)
          const select = document.getElementById("orderSelect");
          select.innerHTML = `<option value="">-- Select Pending Order --</option>`;
          fetchPendingOrders();
        } else {
          return res.json().then(data => alert(data.message || "Failed to update order status."));
        }
      })
      .catch(err => {
        console.error("Error:", err);
        alert("Something went wrong.");
      });
    });
}

function issueReceipt(orderId, total, customer) {
  const safeCustomer = JSON.parse(JSON.stringify(customer));
  const receiptWindow = window.open("", "_blank", "width=600,height=600");

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Receipt for Order #${orderId}</title>
      <style>
        body { font-family: 'Segoe UI'; padding: 2rem; }
        h2 { color: #0a3d62; }
        table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
        th, td { padding: 8px; border-bottom: 1px solid #ccc; text-align: left; }
        .footer { margin-top: 2rem; font-size: 0.9rem; color: #555; }
      </style>
    </head>
    <body>
      <h2>Ukulima Farm Market</h2>
      <h3>Receipt</h3>
      <p><strong>Order:</strong> #${orderId}</p>
      <p><strong>Customer:</strong> ${safeCustomer}</p>
      <p><strong>Total:</strong> Ksh ${parseFloat(total).toFixed(2)}</p>
      <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
      <div class="footer">Thank you for shopping with us!</div>
      <script>
        window.onload = () => window.print();
      </script>
    </body>
    </html>
  `;

  receiptWindow.document.open();
  receiptWindow.document.write(html);
  receiptWindow.document.close();
}
