// Product Detail - Reviews & Comments
// Shows a single product plus every review on it (across all members, via
// GET /api/product/retrieve/:id -> productModel.getProductWithReviews),
// and for each review its comment thread (via GET /api/comment/retrieve/:reviewId).
// This is the "Reviews For This Product" page from the brief - distinct
// from "My Reviews", which only shows the logged-in member's own reviews.

let currentMemberId = null;

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;
  currentMemberId = parseInt(localStorage.getItem("memberId"), 10);

  loadProductDetail();
});

function getProductIdFromUrl() {
  const parts = window.location.pathname.split("/").filter(Boolean);
  return parts[parts.length - 1];
}

async function loadProductDetail() {
  const token = localStorage.getItem("token");
  const productId = getProductIdFromUrl();
  const msgEl = document.getElementById("message");

  try {
    const res = await fetch(`/api/product/retrieve/${productId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (!res.ok || !data.success) {
      showMessage(msgEl, data.message || "Could not load this product.", "error");
      return;
    }

    renderProductPanel(data.product);

    if (data.reviews.length === 0) {
      document.getElementById("emptyState").classList.remove("hidden");
      document.getElementById("reviewList").innerHTML = "";
      return;
    }
    document.getElementById("emptyState").classList.add("hidden");

    // One comment-thread fetch per review, in parallel.
    const commentResults = await Promise.all(
      data.reviews.map((r) =>
        fetch(`/api/comment/retrieve/${r.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then((res) => res.json())
      )
    );

    renderReviews(data.reviews, commentResults);
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
  }
}

function renderProductPanel(product) {
  document.getElementById("pageTitle").textContent = product.name;
  document.getElementById("productName").textContent = product.name;
  document.getElementById("productDescription").textContent = product.description || "";
  document.getElementById("productPrice").textContent = `S$${parseFloat(product.unitPrice).toFixed(2)}`;
  document.getElementById("productCategory").textContent = `🏷️ ${product.productType || "–"}`;
  document.getElementById("productCountry").textContent = `🌏 Made in ${product.country || "N/A"}`;
  document.getElementById("productPanel").classList.remove("hidden");
}

function renderReviews(reviews, commentResults) {
  const listEl = document.getElementById("reviewList");

  listEl.innerHTML = reviews.map((r, i) => {
    const stars = "★".repeat(r.rating) + "☆".repeat(5 - r.rating);
    const updatedAt = r.updatedAt
      ? new Date(r.updatedAt).toLocaleDateString("en-SG", { day: "2-digit", month: "short", year: "numeric" })
      : "–";

    const commentData = commentResults[i];
    const comments = commentData && commentData.success ? commentData.comments : [];
    const isReviewAuthor = r.memberId === currentMemberId;

    return `
      <div class="review-card">
        <div class="review-card-header">
          <span class="review-product-name">${escapeHtml(r.memberUsername)}</span>
          <span class="review-stars">${stars}</span>
        </div>
        <p class="review-text">${escapeHtml(r.reviewText)}</p>
        <div class="review-meta"><span>Reviewed ${updatedAt}</span></div>

        <div class="comment-thread" id="thread-${r.id}">
          ${renderCommentThread(comments, r.id)}
        </div>

        ${isReviewAuthor
          ? `<div class="author-hint">As the review author, you can reply to existing comments above, but can't start a new one.</div>`
          : `<div class="comment-form">
               <textarea id="newComment-${r.id}" placeholder="Add a comment..." maxlength="1000"></textarea>
               <button class="btn-post" onclick="postComment(${r.id}, null, 'newComment-${r.id}')">Post</button>
             </div>`
        }
      </div>`;
  }).join("");
}

// Builds the nested comment/reply HTML for one review. Top-level comments
// (parentCommentId null) are rendered first; any comment whose
// parentCommentId matches an existing comment is rendered as a reply,
// recursively, so reply-to-a-reply also works even though the UI applies
// the same single indent level to keep things readable.
function renderCommentThread(comments, reviewId) {
  if (comments.length === 0) {
    return `<div class="no-comments">No comments yet.</div>`;
  }

  const byParent = {};
  comments.forEach((c) => {
    const key = c.parentCommentId ?? "root";
    if (!byParent[key]) byParent[key] = [];
    byParent[key].push(c);
  });

  function renderNode(comment, isReply) {
    const date = comment.createdAt
      ? new Date(comment.createdAt).toLocaleDateString("en-SG", { day: "2-digit", month: "short", year: "numeric" })
      : "";
    const canDelete = comment.memberId === currentMemberId;
    const children = byParent[comment.commentId] || [];

    return `
      <div class="comment-item${isReply ? " is-reply" : ""}">
        <div class="comment-header">
          <span class="comment-author">${escapeHtml(comment.username)}</span>
          <span class="comment-date">${date}</span>
        </div>
        <p class="comment-text">${escapeHtml(comment.commentText)}</p>
        ${canDelete ? `<div class="comment-actions"><button class="comment-action-link delete" onclick="deleteComment(${comment.commentId})">Delete</button></div>` : ""}
        <div class="reply-box" id="replyBox-${comment.commentId}">
          <textarea id="replyText-${comment.commentId}" placeholder="Write a reply..." maxlength="1000"></textarea>
          <button class="btn-post" onclick="postComment(${reviewId}, ${comment.commentId}, 'replyText-${comment.commentId}')">Reply</button>
        </div>
        ${children.map((child) => renderNode(child, true)).join("")}
      </div>`;
  }

  return (byParent.root || []).map((c) => renderNode(c, false)).join("");
}

async function postComment(reviewId, parentCommentId, textareaId) {
  const token = localStorage.getItem("token");
  const textarea = document.getElementById(textareaId);
  const commentText = textarea.value.trim();
  const msgEl = document.getElementById("message");

  if (!commentText) {
    showMessage(msgEl, "Please write something before posting.", "error");
    return;
  }

  try {
    const res = await fetch("/api/comment/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reviewId, parentCommentId, commentText }),
    });
    const data = await res.json();

    if (res.ok && data.success) {
      msgEl.className = "message hidden";
      loadProductDetail();
    } else {
      showMessage(msgEl, data.message || "Could not post comment.", "error");
    }
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
  }
}

async function deleteComment(commentId) {
  if (!confirm("Delete this comment? Any replies on it will be deleted too.")) {
    return;
  }

  const token = localStorage.getItem("token");
  const msgEl = document.getElementById("message");

  try {
    const res = await fetch(`/api/comment/delete/${commentId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (res.ok && data.success) {
      msgEl.className = "message hidden";
      loadProductDetail();
    } else {
      showMessage(msgEl, data.message || "Could not delete comment.", "error");
    }
  } catch (err) {
    showMessage(msgEl, "Server error. Please try again.", "error");
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
