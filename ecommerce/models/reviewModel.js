const { query } = require("../config/database");

const createReview = async (memberId, productId, rating, reviewText) => {
  const result = await query(
    "SELECT create_review($1, $2, $3, $4) AS id",
    [memberId, productId, rating, reviewText]
  );
  return result.rows[0].id;
};

const updateReview = async (reviewId, memberId, rating, reviewText) => {
  await query(
    "SELECT update_review($1, $2, $3, $4)",
    [reviewId, memberId, rating, reviewText]
  );
};

const deleteReview = async (reviewId, memberId) => {
  await query("SELECT delete_review($1, $2)", [reviewId, memberId]);
};

const getReviewsByMember = async (memberId) => {
  const result = await query("SELECT * FROM get_reviews($1)", [memberId]);
  return result.rows;
};

module.exports = { createReview, updateReview, deleteReview, getReviewsByMember };
