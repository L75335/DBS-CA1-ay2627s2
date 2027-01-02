const reviewModel = require("../models/reviewModel");

const createReview = async (req, res) => {
  try {
    const { productId, rating, reviewText } = req.body;
    const memberId = req.user.id;
    const reviewId = await reviewModel.createReview(memberId, productId, rating, reviewText);
    res.status(201).json({ success: true, reviewId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

const updateReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, reviewText } = req.body;
    const memberId = req.user.id;
    await reviewModel.updateReview(id, memberId, rating, reviewText);
    res.json({ success: true, message: "Review updated." });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    const memberId = req.user.id;
    await reviewModel.deleteReview(id, memberId);
    res.json({ success: true, message: "Review deleted." });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

const getReviewsByProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const reviews = await reviewModel.getReviewsByProduct(productId);
    res.json({ success: true, reviews });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

module.exports = { createReview, updateReview, deleteReview, getReviewsByProduct };