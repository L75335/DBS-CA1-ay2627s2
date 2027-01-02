const express = require("express");
const router = express.Router();
const reviewController = require("../controllers/reviewController");
const { verifyToken } = require("../middleware/auth");

router.post("/create", verifyToken, reviewController.createReview);
router.put("/update/:id", verifyToken, reviewController.updateReview);
router.delete("/delete/:id", verifyToken, reviewController.deleteReview);
router.get("/retrieve/:productId", verifyToken, reviewController.getReviewsByProduct);

module.exports = router;