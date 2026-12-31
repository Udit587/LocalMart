const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    store: String,
    address: String,
    total: Number,
    lines: [{ name: String, quantity: Number, price: Number }],
    status: {
      type: String,
      enum: ["Placed", "Packed", "Delivered"],
      default: "Placed",
    },
  },
  { timestamps: true },
);
module.exports = mongoose.model("Order", schema);
