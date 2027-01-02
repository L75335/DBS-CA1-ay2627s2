const { query } = require("../config/database");

const createComment = async (reviewId, memberId, parentCommentId, commentText) => {
  const result = await query(
    "SELECT create_comment($1, $2, $3, $4) AS id",
    [reviewId, memberId, parentCommentId, commentText]
  );
  return result.rows[0].id;
};

const getCommentsByReview = async (reviewId) => {
  const result = await query("SELECT * FROM get_comments($1)", [reviewId]);
  return result.rows;
};

const deleteComment = async (commentId, memberId) => {
  await query("SELECT delete_comment($1, $2)", [commentId, memberId]);
};

module.exports = { createComment, getCommentsByReview, deleteComment };