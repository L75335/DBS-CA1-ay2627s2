const adminModel = require("../models/adminModel");

const getSalesOrderSummary = async (req, res) => {
  try {
    const { startDate, endDate, gender, productType, status, sortBy } = req.query;
    const rows = await adminModel.getSalesOrderSummary({
      startDate,
      endDate,
      gender,
      productType,
      status,
      sortBy,
    });
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

module.exports = { getSalesOrderSummary };
