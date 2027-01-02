const commentModel = require("../models/commentModel");

const createComment = async (req, res) => {
  try {
    const { reviewId, parentCommentId, commentText } = req.body;
    const memberId = req.user.id;
    const commentId = await commentModel.createComment(
      reviewId,
      memberId,
      parentCommentId || null,
      commentText
    );
    res.status(201).json({ success: true, commentId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

const getCommentsByReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const comments = await commentModel.getCommentsByReview(reviewId);
    res.json({ success: true, comments });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

const deleteComment = async (req, res) => {
  try {
    const { id } = req.params;
    const memberId = req.user.id;
    await commentModel.deleteComment(id, memberId);
    res.json({ success: true, message: "Comment deleted." });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

module.exports = { createComment, getCommentsByReview, deleteComment };