// Review - Update
// Reads the review chosen on "My Reviews" (stored in localStorage by
// review/retrieve/all/script.js's goToUpdate()) and submits the change
// via PUT /api/review/update/:id.

let selectedRating = 0;

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const reviewId = localStorage.getItem("selectedReviewId");
  const rating = localStorage.getItem("selectedReviewRating");
  const reviewText = localStorage.getItem("selectedReviewText");
  const productName = localStorage.getItem("selectedReviewProductName");

  const emptyState = document.getElementById("emptyState");
  const form = document.getElementById("reviewForm");

  // Only reachable correctly via the Edit button on "My Reviews" - if that
  // context is missing (page opened directly, or already used and
  // cleared), send the member back rather than show a broken form.
  if (!reviewId || !productName) {
    emptyState.classList.remove("hidden");
    form.classList.add("hidden");
    return;
  }

  document.getElementById("productNameDisplay").textContent = productName;
  document.getElementById("reviewText").value = reviewText || "";
  document.getElementById("charCount").textContent = (reviewText || "").length;
  form.classList.remove("hidden");

  setupStarRating(parseInt(rating, 10) || 0);
  setupCharCount();

  form.addEventListener("submit", (e) => handleSubmit(e, reviewId));
});

function setupStarRating(initialRating) {
  const stars = document.querySelectorAll("#starRating .star");
  const ratingInput = document.getElementById("ratingInput");
  const ratingHint = document.getElementById("ratingHint");

  // Pre-fill the stars with the review's current rating.
  if (initialRating >= 1 && initialRating <= 5) {
    selectedRating = initialRating;
    ratingInput.value = selectedRating;
    ratingHint.textContent = `You rated this ${selectedRating} star${selectedRating !== 1 ? "s" : ""}`;
    stars.forEach((s) => {
      s.classList.toggle("filled", parseInt(s.dataset.value, 10) <= selectedRating);
    });
  }

  stars.forEach((star) => {
    star.addEventListener("click", () => {
      selectedRating = parseInt(star.dataset.value, 10);
      ratingInput.value = selectedRating;
      ratingHint.textContent = `You rated this ${selectedRating} star${selectedRating !== 1 ? "s" : ""}`;

      stars.forEach((s) => {
        s.classList.toggle("filled", parseInt(s.dataset.value, 10) <= selectedRating);
      });
    });
  });
}

function setupCharCount() {
  const textarea = document.getElementById("reviewText");
  const charCount = document.getElementById("charCount");
  textarea.addEventListener("input", () => {
    charCount.textContent = textarea.value.length;
  });
}

async function handleSubmit(e, reviewId) {
  e.preventDefault();
  const msgEl = document.getElementById("message");
  const submitBtn = document.getElementById("submitBtn");
  const reviewText = document.getElementById("reviewText").value.trim();

  if (selectedRating < 1 || selectedRating > 5) {
    showMessage(msgEl, "Please select a rating from 1 to 5 stars.", "error");
    return;
  }
  if (!reviewText) {
    showMessage(msgEl, "Please write a review before saving.", "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Saving...";
  msgEl.className = "message hidden";

  try {
    const token = localStorage.getItem("token");
    const res = await fetch(`/api/review/update/${reviewId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ rating: selectedRating, reviewText }),
    });
    const data = await res.json();

    if (res.ok && data.success) {
      showMessage(msgEl, "Review updated! Redirecting to your reviews...", "success");
      localStorage.removeItem("selectedReviewId");
      localStorage.removeItem("selectedReviewRating");
      localStorage.removeItem("selectedReviewText");
      localStorage.removeItem("selectedReviewProductName");
      setTimeout(() => {
        window.location.href = "/review/retrieve/all";
      }, 1200);
    } else {
      showMessage(msgEl, data.message || "Could not update review.", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = "Save Changes";
    }
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Save Changes";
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
