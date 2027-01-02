// Review - Create
// Reads the product chosen on the product grid (stored in localStorage by
// product/retrieve/script.js's goToReview()) and submits a new review for
// it via POST /api/review/create.

let selectedRating = 0;

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const productId = localStorage.getItem("selectedProductId");
  const productName = localStorage.getItem("selectedProductName");

  const emptyState = document.getElementById("emptyState");
  const form = document.getElementById("reviewForm");

  // A member can only get here via "Write a Review" on a specific product,
  // so if that context is missing (e.g. page opened directly, or the
  // browser back button after a submit already cleared it), don't show a
  // broken form - send them back to pick a product instead.
  if (!productId || !productName) {
    emptyState.classList.remove("hidden");
    form.classList.add("hidden");
    return;
  }

  document.getElementById("productNameDisplay").textContent = productName;
  form.classList.remove("hidden");

  setupStarRating();
  setupCharCount();

  form.addEventListener("submit", (e) => handleSubmit(e, productId));
});

function setupStarRating() {
  const stars = document.querySelectorAll("#starRating .star");
  const ratingInput = document.getElementById("ratingInput");
  const ratingHint = document.getElementById("ratingHint");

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

async function handleSubmit(e, productId) {
  e.preventDefault();
  const msgEl = document.getElementById("message");
  const submitBtn = document.getElementById("submitBtn");
  const reviewText = document.getElementById("reviewText").value.trim();

  if (selectedRating < 1 || selectedRating > 5) {
    showMessage(msgEl, "Please select a rating from 1 to 5 stars.", "error");
    return;
  }
  if (!reviewText) {
    showMessage(msgEl, "Please write a review before submitting.", "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";
  msgEl.className = "message hidden";

  try {
    const token = localStorage.getItem("token");
    const res = await fetch("/api/review/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        productId: parseInt(productId, 10),
        rating: selectedRating,
        reviewText,
      }),
    });
    const data = await res.json();

    if (res.ok && data.success) {
      showMessage(msgEl, "Review submitted! Redirecting to your reviews...", "success");
      // The product context has been used; clear it so returning to this
      // page directly shows the "no product selected" state instead of
      // re-submitting against a stale product.
      localStorage.removeItem("selectedProductId");
      localStorage.removeItem("selectedProductName");
      setTimeout(() => {
        window.location.href = "/review/retrieve/all";
      }, 1200);
    } else {
      showMessage(msgEl, data.message || "Could not submit review.", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit Review";
    }
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Review";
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
