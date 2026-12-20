-- ==== REVIEW PROCEDURES ====

-- Create_review: inserts a new review for a product.
-- Validates: rating is 1-5, member exists, product exists,
-- member has a COMPLETED order for this product, and the
-- member hasn't already reviewed this product.

CREATE OR REPLACE FUNCTION create_review(
    p_member_id INTEGER,
    p_product_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
) RETURNS INTEGER AS $$
DECLARE
    v_review_id INTEGER;
    v_completed_order_count INTEGER;
BEGIN
    IF p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist', p_member_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM product WHERE id = p_product_id) THEN
        RAISE EXCEPTION 'Product % does not exist', p_product_id;
    END IF;

    SELECT COUNT(*) INTO v_completed_order_count
    FROM sale_order so
    JOIN sale_order_item soi ON soi.sale_order_id = so.id
    WHERE so.member_id = p_member_id
      AND soi.product_id = p_product_id
      AND so.status = 'COMPLETED';

    IF v_completed_order_count = 0 THEN
        RAISE EXCEPTION 'Member must have a completed order for this product before reviewing it';
    END IF;

    IF EXISTS (SELECT 1 FROM review WHERE member_id = p_member_id AND product_id = p_product_id) THEN
        RAISE EXCEPTION 'Member has already reviewed this product';
    END IF;

    INSERT INTO review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, p_review_text)
    RETURNING id INTO v_review_id;

    RETURN v_review_id;
END;
$$ LANGUAGE plpgsql;


-- Update_review: updates an existing review's rating and text.
-- Validates: rating is 1-5, the review exists, and the member
-- calling this is the review's original author (ownership check).
CREATE OR REPLACE FUNCTION update_review(
    p_review_id INTEGER,
    p_member_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
) RETURNS VOID AS $$
BEGIN
    IF p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM review WHERE id = p_review_id) THEN
        RAISE EXCEPTION 'Review % does not exist', p_review_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM review WHERE id = p_review_id AND member_id = p_member_id) THEN
        RAISE EXCEPTION 'Member % is not the author of review %', p_member_id, p_review_id;
    END IF;

    UPDATE review
    SET rating = p_rating,
        review_text = p_review_text,
        updated_at = NOW()
    WHERE id = p_review_id;
END;
$$ LANGUAGE plpgsql;


-- Delete_review: permanently removes a review.
-- Validates: the review exists, and the member calling this is
-- the review's original author (ownership check).
CREATE OR REPLACE FUNCTION delete_review(
    p_review_id INTEGER,
    p_member_id INTEGER
) RETURNS VOID AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM review WHERE id = p_review_id) THEN
        RAISE EXCEPTION 'Review % does not exist', p_review_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM review WHERE id = p_review_id AND member_id = p_member_id) THEN
        RAISE EXCEPTION 'Member % is not the author of review %', p_member_id, p_review_id;
    END IF;

    DELETE FROM review WHERE id = p_review_id;
END;
$$ LANGUAGE plpgsql;


-- Get_reviews: returns all reviews for a given product, newest first.
-- Validates: the product exists.
CREATE OR REPLACE FUNCTION get_reviews(p_product_id INTEGER)
RETURNS TABLE (
    review_id INTEGER,
    member_id INTEGER,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
) AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM product WHERE id = p_product_id) THEN
        RAISE EXCEPTION 'Product % does not exist', p_product_id;
    END IF;

    RETURN QUERY
    SELECT r.id, r.member_id, r.rating, r.review_text, r.created_at, r.updated_at
    FROM review r
    WHERE r.product_id = p_product_id
    ORDER BY r.created_at DESC;
END;
$$ LANGUAGE plpgsql;