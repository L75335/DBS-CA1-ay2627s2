// Review - Delete
// Reads the review chosen on "My Reviews" (stored in localStorage by
// review/retrieve/all/script.js's goToDelete()) and, once confirmed,
// deletes it via DELETE /api/review/delete/:id.

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const reviewId = localStorage.getItem("selectedReviewId");
  const productName = localStorage.getItem("selectedReviewProductName");

  const emptyState = document.getElementById("emptyState");
  const confirmCard = document.getElementById("confirmCard");

  if (!reviewId || !productName) {
    emptyState.classList.remove("hidden");
    confirmCard.classList.add("hidden");
    return;
  }

  document.getElementById("productNameDisplay").textContent = productName;
  confirmCard.classList.remove("hidden");

  document.getElementById("confirmDeleteBtn").addEventListener("click", () => handleDelete(reviewId));
});

async function handleDelete(reviewId) {
  const msgEl = document.getElementById("message");
  const confirmBtn = document.getElementById("confirmDeleteBtn");

  confirmBtn.disabled = true;
  confirmBtn.textContent = "Deleting...";
  msgEl.className = "message hidden";

  try {
    const token = localStorage.getItem("token");
    const res = await fetch(`/api/review/delete/${reviewId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (res.ok && data.success) {
      showMessage(msgEl, "Review deleted. Redirecting to your reviews...", "success");
      localStorage.removeItem("selectedReviewId");
      localStorage.removeItem("selectedReviewProductName");
      document.getElementById("confirmCard").classList.add("hidden");
      setTimeout(() => {
        window.location.href = "/review/retrieve/all";
      }, 1200);
    } else {
      showMessage(msgEl, data.message || "Could not delete review.", "error");
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Yes, Delete Review";
    }
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
    confirmBtn.disabled = false;
    confirmBtn.textContent = "Yes, Delete Review";
  }
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
