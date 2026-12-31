require("dotenv").config();
const mongoose = require("mongoose");
if (
  !process.env.DB_CONNECT ||
  process.env.JWT_KEY?.length < 32 ||
  !process.env.JWT_KEY
)
  throw Error("Set DB_CONNECT and a JWT_KEY of at least 32 characters");
mongoose
  .connect(process.env.DB_CONNECT)
  .then(() => require("./app").listen(process.env.PORT || 4000))
  .catch(() => {
    console.error("MongoDB connection failed");
    process.exit(1);
  });
