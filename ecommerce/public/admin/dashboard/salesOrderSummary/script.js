// Admin Dashboard - Sales Order Summary
// Fetches filtered/sorted sales data from GET /api/admin/dashboard/salesOrderSummary
// (backed by the get_sale_order_summary stored function) and renders it into
// the stat cards and results table.

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // Redirect non-admins away
  if (!token || parseInt(role) !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "Admin";
  document.getElementById("navUsername").textContent = username;

  // No default date range: the seed/test sale orders are all dated in the
  // past relative to whenever this is opened, so pre-filling "last 6
  // months" would silently filter out every row on a fresh load. Start
  // with no filters applied at all -- show everything, let the admin
  // narrow it down deliberately.
  loadSummary();
});

function formatDate(date) {
  return date.toISOString().split("T")[0];
}

// Fetches the sales order summary from the API using the current filter
// values, then hands the response to renderTable() and updateStatCards().
async function loadSummary() {
  const token = localStorage.getItem("token");
  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;
  const productCategory = document.getElementById("productCategory").value;
  const sortBy = document.getElementById("sortBy").value;
  const gender = document.getElementById("genderFilter").value;
  const status = document.getElementById("statusFilter").value;
  const msgEl = document.getElementById("message");

  // Basic date validation (mirrors the kind of input validation the
  // stored procedures do server-side, but catches the obvious case
  // early so the user isn't waiting on a round trip for it).
  if (startDate && endDate && startDate > endDate) {
    showMessage(msgEl, "Start date cannot be after end date.", "error");
    return;
  }

  msgEl.className = "message hidden";
  showLoadingRows();

  const params = new URLSearchParams();
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  if (productCategory) params.append("productType", productCategory);
  if (sortBy) params.append("sortBy", sortBy);
  if (gender) params.append("gender", gender);
  if (status) params.append("status", status);

  try {
    const res = await fetch(`/api/admin/dashboard/salesOrderSummary?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (res.ok && data.success) {
      renderTable(data.data);
      updateStatCards(data.data);
    } else {
      showMessage(msgEl, data.message || "Failed to load sales data.", "error");
      clearTable();
    }
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
    clearTable();
  }
}

// Renders one table row per order-item. Each row already carries the
// product it belongs to, so a multi-item order appears as multiple rows
// sharing the same Order ID - matching the order-item-level grain the
// stored function returns.
function renderTable(rows) {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");

  countEl.textContent = `${rows.length} record${rows.length !== 1 ? "s" : ""} found`;

  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="table-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-icon">🔍</div>
            <p>No records match your filter criteria.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows.map((row) => {
    const statusClass = {
      COMPLETED: "status-completed",
      PACKING: "status-packing",
      CANCELLED: "status-cancelled",
    }[row.status] || "";

    const orderDate = row.orderDate
      ? new Date(row.orderDate).toLocaleDateString("en-SG", {
          day: "2-digit", month: "short", year: "numeric",
        })
      : "–";

    const totalAmount = row.totalAmount != null
      ? `S$${parseFloat(row.totalAmount).toFixed(2)}`
      : "–";

    const unitPrice = row.unitPrice != null
      ? `S$${parseFloat(row.unitPrice).toFixed(2)}`
      : "–";

    return `
      <tr>
        <td><strong>#${row.orderId ?? "–"}</strong></td>
        <td>${orderDate}</td>
        <td>${row.customerName ?? "–"}</td>
        <td>${row.gender === "M" ? "Male" : row.gender === "F" ? "Female" : "–"}</td>
        <td>${row.productName ?? "–"}</td>
        <td>
          <span class="status-badge" style="background:#e8f4fd;color:#1b6ca8;">
            ${row.category ?? "–"}
          </span>
        </td>
        <td>${row.qty ?? "–"}</td>
        <td>${unitPrice}</td>
        <td><strong>${totalAmount}</strong></td>
        <td>
          <span class="status-badge ${statusClass}">
            ${row.status ?? "–"}
          </span>
        </td>
      </tr>`;
  }).join("");
}

// Reads the aggregate figures straight off the response (total_orders,
// total_revenue, total_customers, avg_order_value). These are computed
// once in SQL over the filtered result set - not recalculated here -
// so they stay correct even when an order has multiple line items
// (summing totalAmount across every row in the table would double-count
// a multi-product order).
function updateStatCards(rows) {
  if (rows.length === 0) {
    ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"]
      .forEach((id) => { document.getElementById(id).textContent = "–"; });
    return;
  }

  const { totalOrders, totalRevenue, totalCustomers, avgOrderValue } = rows[0];

  document.getElementById("statTotalOrders").textContent = totalOrders ?? "0";
  document.getElementById("statTotalRevenue").textContent = `S$${parseFloat(totalRevenue || 0).toFixed(2)}`;
  document.getElementById("statTotalCustomers").textContent = totalCustomers ?? "0";
  document.getElementById("statAvgOrder").textContent = `S$${parseFloat(avgOrderValue || 0).toFixed(2)}`;
}

function showLoadingRows() {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "Loading...";

  tbody.innerHTML = Array(6).fill(0).map(() => `
    <tr class="loading-row">
      ${Array(10).fill(0).map(() => `
        <td><div class="loading-cell" style="width:${60 + Math.random() * 40}%"></div></td>
      `).join("")}
    </tr>`).join("");
}

function clearTable() {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "No data loaded";
  tbody.innerHTML = `
    <tr>
      <td colspan="10" class="table-placeholder">
        <div class="placeholder-content">
          <div class="placeholder-icon">📊</div>
          <p>Use the filters above and click <strong>Search</strong> to load data.</p>
        </div>
      </td>
    </tr>`;

  ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"]
    .forEach((id) => { document.getElementById(id).textContent = "–"; });
}

function resetFilters() {
  document.getElementById("startDate").value = "";
  document.getElementById("endDate").value = "";
  document.getElementById("productCategory").value = "";
  document.getElementById("sortBy").value = "order_date";
  document.getElementById("genderFilter").value = "";
  document.getElementById("statusFilter").value = "";

  document.getElementById("message").className = "message hidden";
  loadSummary();
}

// Builds a CSV from the currently rendered table (not from a second API
// call), so the export always matches exactly what's on screen.
function exportCSV() {
  const table = document.getElementById("summaryTable");
  const rows = table.querySelectorAll("tr");
  const msgEl = document.getElementById("message");

  if (rows.length <= 1 || document.querySelector(".table-placeholder")) {
    showMessage(msgEl, "No data to export. Please search first.", "error");
    return;
  }

  const csvRows = [];
  rows.forEach((row) => {
    const cols = row.querySelectorAll("th, td");
    const csvRow = Array.from(cols).map((col) => {
      // Strip any nested markup (badges, bold tags) down to plain text,
      // and escape quotes/commas so the CSV stays valid.
      const text = col.textContent.trim().replace(/\s+/g, " ");
      return `"${text.replace(/"/g, '""')}"`;
    });
    csvRows.push(csvRow.join(","));
  });

  const csvContent = csvRows.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const timestamp = formatDate(new Date());

  link.setAttribute("href", url);
  link.setAttribute("download", `sales_order_summary_${timestamp}.csv`);
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
