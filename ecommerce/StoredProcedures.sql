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


-- Get_reviews: returns all reviews belonging to a given member,
-- across every product they've reviewed, newest first. Joined
-- with product so the app can display which product each review
-- is for. Validates: the member exists.
-- (Reviews of a single product, across different members, are a
-- separate concern handled by productModel.js's getProductWithReviews
-- via plain SQL for the single-product display page -- not this
-- named procedure, which the brief scopes to "all reviews of the
-- member".)
DROP FUNCTION IF EXISTS get_reviews(INTEGER);

CREATE OR REPLACE FUNCTION get_reviews(p_member_id INTEGER)
RETURNS TABLE (
    review_id INTEGER,
    product_id INTEGER,
    product_name VARCHAR,
    rating INTEGER,
    review_text TEXT,
    updated_at TIMESTAMP
) AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist', p_member_id;
    END IF;

    RETURN QUERY
    SELECT r.id, r.product_id, p.name, r.rating, r.review_text, r.updated_at
    FROM review r
    JOIN product p ON p.id = r.product_id
    WHERE r.member_id = p_member_id
    ORDER BY r.updated_at DESC;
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
-- the nested reply structure in the frontend. Joined with member to
-- also return the commenter's username for display (same idea as
-- get_reviews joining product for its display name) -- this adds a
-- column, not new validation, so the existing behaviour is unchanged.
-- Validates: the review exists.
DROP FUNCTION IF EXISTS get_comments(INTEGER);

CREATE OR REPLACE FUNCTION get_comments(p_review_id INTEGER)
RETURNS TABLE (
    comment_id INTEGER,
    member_id INTEGER,
    username VARCHAR,
    parent_comment_id INTEGER,
    comment_text TEXT,
    created_at TIMESTAMP
) AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM review WHERE id = p_review_id) THEN
        RAISE EXCEPTION 'Review % does not exist', p_review_id;
    END IF;

    RETURN QUERY
    SELECT c.id, c.member_id, m.username, c.parent_comment_id, c.comment_text, c.created_at
    FROM comment c
    JOIN member m ON m.id = c.member_id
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

-- get_sale_order_summary: returns order-item-level sales data joined
-- across sale_order, sale_order_item, product and member, for the
-- admin dashboard. Supports optional filtering by date range,
-- gender, product category and order status (any combination, or
-- none), and sorting by order date, total amount, or customer name.
-- Also returns 4 aggregate figures (total_orders, total_revenue,
-- total_customers, avg_order_value) computed over the same filtered
-- result set, so the dashboard's summary tiles always match the
-- detail table for whatever filters are currently applied.
-- avg_order_value is computed per completed sale_order (summing
-- its line items first), not per line item, so a multi-product
-- order isn't double-counted.
-- No validation/error handling needed here, unlike the Review and
-- Comment procedures: every parameter is optional and has a safe
-- default, so there's no invalid input state to reject.
CREATE OR REPLACE FUNCTION get_sale_order_summary(
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL,
    p_gender CHAR(1) DEFAULT NULL,
    p_product_type VARCHAR(50) DEFAULT NULL,
    p_status VARCHAR(10) DEFAULT NULL,
    p_sort_by VARCHAR(20) DEFAULT 'order_date'
) RETURNS TABLE (
    order_id INTEGER,
    order_date TIMESTAMP,
    customer_name VARCHAR,
    gender CHAR(1),
    product_name VARCHAR,
    category VARCHAR,
    qty NUMERIC,
    unit_price NUMERIC,
    total_amount NUMERIC,
    status VARCHAR,
    total_orders BIGINT,
    total_revenue NUMERIC,
    total_customers BIGINT,
    avg_order_value NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    WITH filtered AS (
        SELECT
            so.id AS f_order_id,
            so.order_datetime AS f_order_date,
            m.username AS f_customer_name,
            m.gender AS f_gender,
            p.name AS f_product_name,
            p.product_type AS f_category,
            soi.quantity AS f_qty,
            p.unit_price AS f_unit_price,
            (soi.quantity * p.unit_price) AS f_total_amount,
            so.status AS f_status
        FROM sale_order so
        JOIN member m ON m.id = so.member_id
        JOIN sale_order_item soi ON soi.sale_order_id = so.id
        JOIN product p ON p.id = soi.product_id
        WHERE (p_start_date IS NULL OR so.order_datetime >= p_start_date)
          AND (p_end_date IS NULL OR so.order_datetime < (p_end_date + INTERVAL '1 day'))
          AND (p_gender IS NULL OR m.gender = p_gender)
          AND (p_product_type IS NULL OR p.product_type = p_product_type)
          AND (p_status IS NULL OR so.status = p_status)
    ),
    order_totals AS (
        SELECT f_order_id, f_customer_name, SUM(f_total_amount) AS order_total
        FROM filtered
        GROUP BY f_order_id, f_customer_name
    ),
    agg AS (
        SELECT
            COUNT(*) AS t_orders,
            COUNT(DISTINCT f_customer_name) AS t_customers,
            COALESCE(SUM(order_total), 0) AS t_revenue,
            COALESCE(AVG(order_total), 0) AS t_avg
        FROM order_totals
    )
    SELECT
        f.f_order_id,
        f.f_order_date,
        f.f_customer_name,
        f.f_gender,
        f.f_product_name,
        f.f_category,
        f.f_qty,
        f.f_unit_price,
        f.f_total_amount,
        f.f_status,
        agg.t_orders,
        agg.t_revenue,
        agg.t_customers,
        agg.t_avg
    FROM filtered f
    CROSS JOIN agg
    ORDER BY
        CASE WHEN p_sort_by = 'order_date' THEN f.f_order_date END DESC,
        CASE WHEN p_sort_by = 'total_amount' THEN f.f_total_amount END DESC,
        CASE WHEN p_sort_by = 'customer_name' THEN f.f_customer_name END ASC;
END;
$$ LANGUAGE plpgsql;
