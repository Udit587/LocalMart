const test = require("node:test"),
  assert = require("node:assert/strict");
test("Checkout race, rollback, roles and order ownership", async (t) => {
  const stop = await require("./demo")();
  t.after(stop);
  async function api(path, body, cookie, method) {
    const res = await fetch("http://127.0.0.1:4000/api/" + path, {
      method: method || (body ? "POST" : "GET"),
      headers: { "content-type": "application/json", cookie: cookie || "" },
      body: JSON.stringify(body),
    });
    return {
      status: res.status,
      data: await res.json(),
      session: res.headers.get("set-cookie")?.split(";")[0],
    };
  }
  const admin = (
    await api("login", {
      email: "admin@localmart.test",
      password: "local-demo-123",
    })
  ).session;
  const people = await Promise.all(
    ["Alice", "David"].map((name) =>
      api("register", {
        name,
        email: name + "@example.com",
        password: "secret-123",
        address: "Vellore",
        role: "admin",
      }),
    ),
  );
  const [a, b] = people.map((p) => p.session);
  assert.equal(people[0].data.role, "user");
  const catalog = async () => (await api("stores")).data;
  const stores = await catalog();
  assert.equal(stores.length, 6);
  const [x, y] = stores[0].items.sort((a, b) => a._id.localeCompare(b._id));
  const url = "admin/items/" + y._id;
  assert.equal((await api(url, { stock: 1 }, a, "PATCH")).status, 403);
  assert.equal((await api(url, { stock: 1 }, admin, "PATCH")).status, 200);
  const buy = (user, items) =>
    api(
      "orders",
      {
        lines: items.map((i) => ({ id: i._id, quantity: 1 })),
        address: "Vellore",
        total: 0,
      },
      user,
    );
  const race = await Promise.all([buy(a, [y]), buy(b, [y])]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  assert.ok(race.find((r) => r.status === 201).data.total > 0);
  assert.equal((await buy(a, [x, y])).status, 409);
  assert.equal(
    (await catalog())[0].items.find((i) => i._id === x._id).stock,
    12,
  );
  const orders = await Promise.all(
    [a, b].map((c) => api("orders", undefined, c)),
  );
  assert.deepEqual(orders.map((r) => r.data.length).sort(), [0, 1]);
  const id = orders.flatMap((r) => r.data)[0]._id;
  assert.equal(
    (await api("admin/orders/" + id, { status: "Packed" }, admin, "PATCH"))
      .status,
    200,
  );
  assert.equal(
    (await api("admin/orders/" + id, { status: "Delivered" }, admin, "PATCH"))
      .status,
    200,
  );
});
