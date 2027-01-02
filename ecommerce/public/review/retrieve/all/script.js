// Review - Retrieve All (My Reviews)
// Fetches the logged-in member's own reviews, across every product, via
// GET /api/review/retrieve/all (backed by the member-scoped get_reviews).

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  loadMyReviews();
});

async function loadMyReviews() {
  const token = localStorage.getItem("token");
  const msgEl = document.getElementById("message");
  const listEl = document.getElementById("reviewList");
  const emptyState = document.getElementById("emptyState");

  listEl.innerHTML = Array(3).fill('<div class="skeleton-card"></div>').join("");

  try {
    const res = await fetch("/api/review/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (!res.ok || !data.success) {
      showMessage(msgEl, data.message || "Could not load your reviews.", "error");
      listEl.innerHTML = "";
      return;
    }

    if (data.reviews.length === 0) {
      listEl.innerHTML = "";
      emptyState.classList.remove("hidden");
      return;
    }

    emptyState.classList.add("hidden");
    renderReviews(data.reviews);
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
    listEl.innerHTML = "";
  }
}

function renderReviews(reviews) {
  const listEl = document.getElementById("reviewList");

  listEl.innerHTML = reviews.map((r) => {
    const stars = "★".repeat(r.rating) + "☆".repeat(5 - r.rating);
    const updatedAt = r.updatedAt
      ? new Date(r.updatedAt).toLocaleDateString("en-SG", {
          day: "2-digit", month: "short", year: "numeric",
        })
      : "–";

    return `
      <div class="review-card">
        <div class="review-card-header">
          <span class="review-product-name">${escapeHtml(r.productName)}</span>
          <span class="review-stars">${stars}</span>
        </div>
        <p class="review-text">${escapeHtml(r.reviewText)}</p>
        <div class="review-meta">
          <span>Last updated ${updatedAt}</span>
          <div class="review-actions">
            <button class="btn-small btn-small-edit" onclick="goToUpdate(${r.reviewId}, ${r.rating}, '${escapeAttr(r.reviewText)}', '${escapeAttr(r.productName)}')">Edit</button>
            <button class="btn-small btn-small-delete" onclick="goToDelete(${r.reviewId}, '${escapeAttr(r.productName)}')">Delete</button>
          </div>
        </div>
      </div>`;
  }).join("");
}

// Carries the review's current details to the update page via localStorage,
// the same pattern product/retrieve uses to hand off the selected product
// to the create page.
function goToUpdate(reviewId, rating, reviewText, productName) {
  localStorage.setItem("selectedReviewId", reviewId);
  localStorage.setItem("selectedReviewRating", rating);
  localStorage.setItem("selectedReviewText", reviewText);
  localStorage.setItem("selectedReviewProductName", productName);
  window.location.href = "/review/update";
}

function goToDelete(reviewId, productName) {
  localStorage.setItem("selectedReviewId", reviewId);
  localStorage.setItem("selectedReviewProductName", productName);
  window.location.href = "/review/delete";
}

// Minimal HTML-escaping so a review containing <, >, or & doesn't break
// the markup, and a version safe to drop inside a single-quoted HTML
// attribute (the inline onclick handlers above).
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function escapeAttr(str) {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
