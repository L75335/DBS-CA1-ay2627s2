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


-- ==== COMMENT PROCEDURES ====

-- create_comment: inserts a top-level comment or a reply on a review.
-- Validates: review exists, member exists. If parent_comment_id is
-- NULL (top-level comment), the review's own author is NOT allowed
-- to post one (they may only reply, per the brief's business rule).
-- If parent_comment_id is given (a reply), it must belong to the
-- same review.
CREATE OR REPLACE FUNCTION create_comment(
    p_review_id INTEGER,
    p_member_id INTEGER,
    p_parent_comment_id INTEGER,
    p_comment_text TEXT
) RETURNS INTEGER AS $$
DECLARE
    v_comment_id INTEGER;
    v_review_author_id INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM review WHERE id = p_review_id) THEN
        RAISE EXCEPTION 'Review % does not exist', p_review_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist', p_member_id;
    END IF;

    SELECT member_id INTO v_review_author_id FROM review WHERE id = p_review_id;

    IF p_parent_comment_id IS NULL THEN
        IF p_member_id = v_review_author_id THEN
            RAISE EXCEPTION 'Review author cannot start a top-level comment; they may only reply';
        END IF;
    ELSE
        IF NOT EXISTS (SELECT 1 FROM comment WHERE id = p_parent_comment_id AND review_id = p_review_id) THEN
            RAISE EXCEPTION 'Parent comment % does not exist on review %', p_parent_comment_id, p_review_id;
        END IF;
    END IF;

    INSERT INTO comment (review_id, member_id, parent_comment_id, comment_text)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, p_comment_text)
    RETURNING id INTO v_comment_id;

    RETURN v_comment_id;
END;
$$ LANGUAGE plpgsql;


-- get_comments: returns all comments for a given review (flat list,
-- oldest first), including parent_comment_id so the app can build
-- the nested reply structure in the frontend.
-- Validates: the review exists.
CREATE OR REPLACE FUNCTION get_comments(p_review_id INTEGER)
RETURNS TABLE (
    comment_id INTEGER,
    member_id INTEGER,
    parent_comment_id INTEGER,
    comment_text TEXT,
    created_at TIMESTAMP
) AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM review WHERE id = p_review_id) THEN
        RAISE EXCEPTION 'Review % does not exist', p_review_id;
    END IF;

    RETURN QUERY
    SELECT c.id, c.member_id, c.parent_comment_id, c.comment_text, c.created_at
    FROM comment c
    WHERE c.review_id = p_review_id
    ORDER BY c.created_at ASC;
END;
$$ LANGUAGE plpgsql;


-- delete_comment: permanently removes a comment (and, via the
-- schema's ON DELETE CASCADE on parent_comment_id, any replies
-- nested underneath it).
-- Validates: the comment exists, and the member calling this is
-- the comment's original author (ownership check).
CREATE OR REPLACE FUNCTION delete_comment(
    p_comment_id INTEGER,
    p_member_id INTEGER
) RETURNS VOID AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM comment WHERE id = p_comment_id) THEN
        RAISE EXCEPTION 'Comment % does not exist', p_comment_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM comment WHERE id = p_comment_id AND member_id = p_member_id) THEN
        RAISE EXCEPTION 'Member % is not the author of comment %', p_member_id, p_comment_id;
    END IF;

    DELETE FROM comment WHERE id = p_comment_id;
END;
$$ LANGUAGE plpgsql;


-- ==== DASHBOARD FUNCTIONS ====

-- get_sale_order_summary: returns a per-product sales summary for
-- the admin dashboard - units sold, total revenue, and number of
-- completed orders, based only on COMPLETED sale orders. Products
-- with zero completed sales still appear, with 0s, so the admin
-- can see underperforming products too.
CREATE OR REPLACE FUNCTION get_sale_order_summary()
RETURNS TABLE (
    product_id INTEGER,
    product_name VARCHAR,
    units_sold NUMERIC,
    total_revenue NUMERIC,
    completed_order_count INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.id AS product_id,
        p.name AS product_name,
        COALESCE(s.units_sold, 0) AS units_sold,
        COALESCE(s.total_revenue, 0) AS total_revenue,
        COALESCE(s.completed_order_count, 0)::INTEGER AS completed_order_count
    FROM product p
    LEFT JOIN (
        SELECT
            soi.product_id,
            SUM(soi.quantity) AS units_sold,
            SUM(soi.quantity * p2.unit_price) AS total_revenue,
            COUNT(DISTINCT so.id) AS completed_order_count
        FROM sale_order_item soi
        JOIN sale_order so ON so.id = soi.sale_order_id AND so.status = 'COMPLETED'
        JOIN product p2 ON p2.id = soi.product_id
        GROUP BY soi.product_id
    ) s ON s.product_id = p.id
    ORDER BY total_revenue DESC;
END;
$$ LANGUAGE plpgsql;