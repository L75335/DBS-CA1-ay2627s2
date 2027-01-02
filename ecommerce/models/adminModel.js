const { query } = require("../config/database");

const getSalesOrderSummary = async (filters) => {
  const { startDate, endDate, gender, productType, status, sortBy } = filters;

  const result = await query(
    "SELECT * FROM get_sale_order_summary($1, $2, $3, $4, $5, $6)",
    [
      startDate || null,
      endDate || null,
      gender || null,
      productType || null,
      status || null,
      sortBy || "order_date",
    ]
  );
  return result.rows;
};

module.exports = { getSalesOrderSummary };
