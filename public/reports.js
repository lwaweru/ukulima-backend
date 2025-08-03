// reports.js
document.addEventListener("DOMContentLoaded", () => {
  fetch("/api/admin/reports")
    .then(res => res.json())
    .then(data => {
      document.getElementById("totalRevenue").textContent = `Ksh ${data.revenue.toFixed(2)}`;
      document.getElementById("totalProfit").textContent = `Ksh ${data.profit.toFixed(2)}`;
      document.getElementById("totalVolume").textContent = `${data.volume} units`;
    })
    .catch(err => console.error("Failed to fetch reports:", err));
});
