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