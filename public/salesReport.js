document.addEventListener("DOMContentLoaded", () => {
  const tableBody = document.getElementById("salesTableBody");
  const searchInput = document.getElementById("searchInput");
  const chartCanvas = document.getElementById("salesChart");
  const timeFilter = document.getElementById("timeFilter");

  const user = JSON.parse(localStorage.getItem("user"));
  if (!user || user.role !== "farmer") {
    alert("You must be logged in as a farmer to view sales reports.");
    window.location.href = "signin.html";
    return;
  }

  let allSales = [];
  let chartInstance;

  function renderSales(data) {
    tableBody.innerHTML = "";

    if (data.length === 0) {
      tableBody.innerHTML = "<tr><td colspan='6' class='text-center'>No sales found.</td></tr>";
      return;
    }

    data.forEach(sale => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${sale.product_name}</td>
        <td>${sale.quantity}</td>
        <td>Ksh ${sale.price_per_kg}</td>
        <td>Ksh ${sale.total_amount}</td>
        <td>${sale.buyer_name}</td>
        <td>${new Date(sale.sale_date).toLocaleDateString()}</td>
      `;
      tableBody.appendChild(row);
    });

    updateSummary(data);
  }

  function updateSummary(data) {
    const totalRevenue = data.reduce((sum, s) => sum + parseFloat(s.total_amount), 0);
    const totalSales = data.length;
    const estimatedProfit = totalRevenue * 0.25;

    let summaryEl = document.getElementById("summaryRow");
    if (!summaryEl) {
      summaryEl = document.createElement("div");
      summaryEl.id = "summaryRow";
      summaryEl.className = "mt-4 row text-center fw-bold";
      chartCanvas.parentElement.insertBefore(summaryEl, chartCanvas);
    }

    summaryEl.innerHTML = `
      <div class="col-md-4 text-success">📦 Total Sales: ${totalSales}</div>
      <div class="col-md-4 text-primary">💰 Revenue: Ksh ${totalRevenue.toFixed(2)}</div>
      <div class="col-md-4 text-warning">📈 Profit: Ksh ${estimatedProfit.toFixed(2)}</div>
    `;
  }

  function fetchSalesData(filter = "monthly") {
    fetch(`/api/farmer/sales-report?farmer_id=${user.user_id}&group=${filter}`)
      .then(res => res.json())
      .then(data => {
        allSales = data;
        renderSales(data);
        renderChart(data, filter);
      })
      .catch(err => {
        console.error("Failed to load report:", err);
        tableBody.innerHTML = "<tr><td colspan='6' class='text-danger text-center'>Error loading sales data.</td></tr>";
      });
  }

  function renderChart(data, filter) {
    const labelMap = {};
    data.forEach(sale => {
      const label = getLabel(sale.sale_date, filter);
      labelMap[label] = (labelMap[label] || 0) + parseFloat(sale.total_amount);
    });

    const labels = Object.keys(labelMap).sort();
    const values = labels.map(label => labelMap[label]);

    if (chartInstance) chartInstance.destroy();

    chartInstance = new Chart(chartCanvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Sales (Ksh)',
          data: values,
          backgroundColor: 'rgba(72, 145, 65, 0.7)',
          borderColor: '#2e7d32',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        scales: {
          y: { beginAtZero: true }
        }
      }
    });
  }

  function getLabel(dateStr, filter) {
    const date = new Date(dateStr);
    switch (filter) {
      case "daily":
        return date.toLocaleDateString();
      case "weekly": {
        const firstDayOfWeek = new Date(date.setDate(date.getDate() - date.getDay()));
        return `${firstDayOfWeek.toLocaleDateString()}`;
      }
      case "monthly":
        return `${date.toLocaleString("default", { month: "short" })} ${date.getFullYear()}`;
      case "yearly":
        return `${date.getFullYear()}`;
      default:
        return date.toLocaleDateString();
    }
  }

  // 🔄 Initial fetch
  fetchSalesData(timeFilter.value);

  // 🕵️ Search
  searchInput.addEventListener("input", () => {
    const query = searchInput.value.toLowerCase();
    const filtered = allSales.filter(sale =>
      sale.product_name.toLowerCase().includes(query) ||
      sale.buyer_name.toLowerCase().includes(query)
    );
    renderSales(filtered);
  });

  // 🔘 Time filter change
  timeFilter.addEventListener("change", () => {
    fetchSalesData(timeFilter.value);
  });
});
