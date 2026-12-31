const express = require("express"),
  path = require("node:path"),
  bcrypt = require("bcrypt"),
  jwt = require("jsonwebtoken"),
  validator = require("validator"),
  db = require("mongoose");
const User = require("./models/user"),
  Store = require("./models/store"),
  Item = require("./models/item"),
  Order = require("./models/order");
function requireValue(ok, message = "Invalid input", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function text(v, max = 100) {
  requireValue(typeof v === "string" && v.trim().length > 0 && v.length <= max);
  return v.trim();
}
function account(u) {
  return { name: u.firstName, role: u.role, address: u.address };
}
const cookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
const app = express();
app.post(
  "/api/voice",
  express.raw({ type: "audio/webm", limit: "2mb", inflate: false }),
  async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (
      req.get("X-LocalMart") !== "voice" ||
      (req.get("Sec-Fetch-Site") && req.get("Sec-Fetch-Site") !== "same-origin")
    )
      return res.sendStatus(403);
    if (!Buffer.isBuffer(req.body) || !req.body.length)
      return res.sendStatus(400);
    try {
      const result = await fetch("http://127.0.0.1:8002/transcribe", {
        method: "POST",
        headers: { "Content-Type": "audio/webm", "X-LocalMart": "voice" },
        body: req.body,
        signal: AbortSignal.timeout(60000),
      });
      if (!result.ok) return res.sendStatus(result.status);
      res.json(await result.json());
    } catch {
      return res.sendStatus(503);
    }
  },
);

app.use(express.json({ limit: "20kb" }), require("cookie-parser")());
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    req.method !== "GET" &&
    (!req.is("application/json") || req.get("Sec-Fetch-Site") === "cross-site")
  )
    return res.status(403).json({ error: "Use the same site" });
  next();
});
async function session(req, res, next) {
  let id;
  try {
    id = jwt.verify(req.cookies.token, process.env.JWT_KEY, {
      algorithms: ["HS256"],
    }).id;
  } catch {
    return res.status(401).json({ error: "Please sign in" });
  }
  req.user = await User.findById(id).select("-password");
  requireValue(req.user, "Please sign in", 401);
  next();
}
app.get("/api/me", session, (req, res) => res.json(account(req.user)));
app.post("/api/logout", (req, res) =>
  res.clearCookie("token", cookie).json({ ok: true }),
);
for (const mode of ["register", "login"])
  app.post("/api/" + mode, async (req, res) => {
    const { email, password, name, address } = req.body || {};
    const emailId = text(email, 254).toLowerCase();
    requireValue(validator.isEmail(emailId), "Enter a valid email");
    requireValue(
      typeof password === "string" &&
        password.length >= 8 &&
        Buffer.byteLength(password) <= 72,
      "Password must be 8 characters or more, up to 72 bytes",
    );
    let user;
    if (mode === "register") {
      const firstName = text(name, 20);
      requireValue(
        firstName.length >= 3,
        "Use at least 3 characters for your name",
      );
      user = await User.create({
        firstName,
        address: text(address, 250),
        emailId,
        password: await bcrypt.hash(password, 10),
        role: "user",
      });
    } else {
      user = await User.findOne({ emailId });
      requireValue(
        user && (await bcrypt.compare(password, user.password)),
        "Incorrect email or password",
        401,
      );
    }
    const token = jwt.sign({ id: user.id }, process.env.JWT_KEY, {
      expiresIn: "2h",
    });
    res
      .cookie("token", token, { ...cookie, maxAge: 7200000 })
      .json(account(user));
  });
const { interpret, eligible } = require("./intent");
app.post("/api/search", async (req, res) => {
  const query = text(req.body?.query, 180);
  const plan = await interpret(query, req.body.gemini === true);
  const products = await Item.find({ isActive: true, stock: { $gt: 0 } })
    .select("item_name item_description tags price store_id")
    .sort({ _id: 1 })
    .lean();
  const items = products
    .filter((p) => eligible(p, plan, req.body.distances))
    .map((p) => ({
      id: String(p._id),
      name: p.item_name,
      description: p.item_description || "",
      tags: p.tags || [],
    }));
  if (!items.length || !plan.phrase)
    return res.json({ plan, hits: items.map(({ id }) => ({ id })) });
  try {
    const response = await fetch("http://127.0.0.1:8001/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: plan.phrase, items }),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw Error("Search unavailable");
    res.json({ plan, hits: await response.json() });
  } catch {
    res.status(503).json({
      error:
        "Smart search is unavailable. Start the Python service and try again. Keyword search still works.",
    });
  }
});
app.get("/api/stores", async (req, res) => {
  const stores = await Store.find()
    .select("store_name category location rating discount lat lng")
    .lean();
  const items = await Item.find({ isActive: true })
    .select("item_name item_description price stock store_id")
    .lean();
  res.json(
    stores.map((s) => ({
      ...s,
      items: items.filter((i) => String(i.store_id) === String(s._id)),
    })),
  );
});
app.get("/api/orders", session, async (req, res) =>
  res.json(
    await Order.find(req.user.role === "admin" ? {} : { user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100),
  ),
);
app.post("/api/orders", session, async (req, res) => {
  const address = text(req.body?.address, 250),
    lines = req.body.lines;
  requireValue(
    Array.isArray(lines) && lines.length && lines.length <= 30,
    "Invalid cart",
  );
  const seen = new Set();
  for (const line of lines) {
    requireValue(
      typeof line?.id === "string" &&
        /^[a-f0-9]{24}$/.test(line.id) &&
        !seen.has(line.id) &&
        Number.isInteger(line.quantity) &&
        line.quantity > 0 &&
        line.quantity <= 99,
      "Invalid cart item",
    );
    seen.add(line.id);
  }
  // Retryable transaction: a rejected line must undo previous stock deductions.
  const order = await db.connection.transaction(async (session) => {
    let store;
    const receipt = [];
    for (const { id, quantity } of [...lines].sort((a, b) =>
      a.id.localeCompare(b.id),
    )) {
      const item = await Item.findOneAndUpdate(
        { _id: id, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { session },
      );
      requireValue(item, "Stock changed. Check your cart.", 409);
      if (!store) store = await Store.findById(item.store_id).session(session);
      requireValue(
        store && store._id.equals(item.store_id),
        "Order from one store at a time",
      );
      requireValue(
        Number.isFinite(item.price) && item.price >= 0,
        "Invalid item price",
      );
      receipt.push({ name: item.item_name, quantity, price: item.price });
    }
    const total =
      Math.round(
        receipt.reduce((n, l) => n + l.quantity * l.price, 0) *
          (100 - store.discount),
      ) / 100;
    return new Order({
      user: req.user._id,
      address,
      store: store.store_name,
      lines: receipt,
      total,
    }).save({ session });
  });
  res.status(201).json(order);
});
app.use("/api/admin", session, (req, res, next) => {
  requireValue(req.user.role === "admin", "Admin only", 403);
  next();
});
function stock(v) {
  requireValue(Number.isInteger(v) && v >= 0 && v <= 100000, "Invalid stock");
  return v;
}
app.patch("/api/admin/items/:id", async (req, res) => {
  const item = await Item.findByIdAndUpdate(
    req.params.id,
    { stock: stock(req.body.stock) },
    { new: true },
  );
  requireValue(item, "Item not found", 404);
  res.json(item);
});
app.patch("/api/admin/orders/:id", async (req, res) => {
  const { status } = req.body;
  requireValue(["Packed", "Delivered"].includes(status));
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, status: status === "Packed" ? "Placed" : "Packed" },
    { status },
    { new: true },
  );
  requireValue(order, "Refresh to see current status", 409);
  res.json(order);
});
app.post("/api/admin/stores", async (req, res) => {
  const { name, address, lat, lng, category } = req.body;
  requireValue(
    Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180,
    "Invalid coordinates",
  );
  res.status(201).json(
    await Store.create({
      store_name: text(name, 60),
      location: text(address),
      lat,
      lng,
      category: text(category),
      owner_id: req.user._id,
    }),
  );
});
app.post("/api/admin/items", async (req, res) => {
  const { name, description, price, storeId } = req.body;
  requireValue(
    Number.isInteger(price) && price > 0 && price < 1000000,
    "Enter a whole rupee price",
  );
  const store = await Store.findById(text(storeId));
  requireValue(store, "Unknown store");
  const item = await Item.create({
    item_name: text(name),
    item_description: text(description),
    stock: stock(req.body.stock),
    price,
    store_id: store._id,
  });
  res.status(201).json(item);
});
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Unknown endpoint" }),
);
const dist = path.resolve(__dirname, "../../frontend/dist");
app.use(express.static(dist));
app.get(["/stores", "/products", "/map"], (req, res) =>
  res.sendFile(path.join(dist, "index.html")),
);
app.use((err, req, res, next) => {
  if (err.code === 11000)
    return res.status(409).json({ error: "Email already registered" });
  if (
    ["CastError", "ValidationError"].includes(err.name) ||
    err.type === "entity.parse.failed"
  )
    return res.status(400).json({ error: "Invalid input" });
  res.status(err.status || 500).json({
    error:
      err.status && err.status < 500
        ? err.message
        : "Request failed. Please retry.",
  });
});
module.exports = app;
