const User = require("./src/models/user"),
  Store = require("./src/models/store"),
  Item = require("./src/models/item"),
  bcrypt = require("bcrypt"),
  db = require("mongoose");
const shops = [
  [
    "Green Basket",
    "Gandhi Nagar",
    12.967,
    79.142,
    4.8,
    10,
    "grocery_store",
    [
      ["Alphonso mangoes", "500 g", 145],
      ["Hill bananas", "6 pcs", 49],
      ["Green apples", "4 pcs", 155],
      ["Farm tomatoes", "1 kg", 52],
    ],
  ],
  [
    "Daily Bread",
    "VIT Main Road",
    12.97,
    79.157,
    4.9,
    15,
    "general_store",
    [
      ["Milk bread", "400 g loaf", 55],
      ["Butter croissants", "2 pcs", 120],
      ["Chocolate muffins", "4 pcs", 168],
      ["Banana cake", "250 g", 130],
    ],
  ],
  [
    "Paper Plane",
    "Katpadi",
    12.976,
    79.136,
    4.6,
    5,
    "general_store",
    [
      ["Dotted notebook", "A5 · 160 pages", 140],
      ["Gel pens", "Pack of 5", 75],
      ["Sticky notes", "100 sheets", 60],
      ["Graph pencils", "Pack of 6", 80],
    ],
  ],
  [
    "Sunrise Dairy",
    "Brahmapuram",
    12.966,
    79.173,
    4.7,
    12,
    "grocery_store",
    [
      ["Fresh milk", "1 litre", 64],
      ["Paneer", "200 g", 95],
      ["Plain curd", "400 g", 49],
      ["Salted butter", "100 g", 62],
    ],
  ],
  [
    "The Pantry",
    "Sathuvachari",
    12.934,
    79.158,
    4.5,
    8,
    "grocery_store",
    [
      ["Rolled oats", "500 g", 160],
      ["Brown rice", "1 kg", 110],
      ["Almonds", "200 g", 210],
      ["Ground coffee", "200 g", 225],
    ],
  ],
  [
    "Thread House",
    "Vellore Fort Road",
    12.922,
    79.131,
    4.4,
    20,
    "clothing_store",
    [
      ["Canvas tote", "Olive · cotton", 270],
      ["Crew socks", "2 pairs", 140],
      ["Classic tee", "Blue · M", 375],
      ["Linen cap", "Adjustable", 245],
    ],
  ],
];
async function seed(password) {
  if (!password || password.length < 12)
    throw Error("Set ADMIN_PASSWORD (12+ characters)");
  if (
    (await User.exists({})) ||
    (await Store.exists({})) ||
    (await Item.exists({}))
  )
    throw Error("Seed only on empty database");
  const admin = await User.create({
    firstName: "Admin",
    address: "Vellore",
    emailId: "admin@localmart.test",
    password: await bcrypt.hash(password, 10),
    role: "admin",
  });
  for (const [
    store_name,
    location,
    lat,
    lng,
    rating,
    discount,
    category,
    items,
  ] of shops) {
    const store = await Store.create({
      store_name,
      location,
      lat,
      lng,
      rating,
      discount,
      category,
      owner_id: admin._id,
    });
    await Item.insertMany(
      items.map(([item_name, item_description, price]) => ({
        item_name,
        item_description,
        price,
        stock: 12,
        store_id: store._id,
      })),
    );
  }
}
module.exports = seed;
if (require.main === module) {
  require("dotenv").config();
  db.connect(process.env.DB_CONNECT)
    .then(() => seed(process.env.ADMIN_PASSWORD))
    .finally(() => db.disconnect());
}
