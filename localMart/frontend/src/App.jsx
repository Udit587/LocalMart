import { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  CircleMarker,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  FiMic,
  FiSquare,
  FiMapPin,
  FiShoppingBag,
  FiUser,
  FiArrowRight,
  FiSearch,
  FiMap,
  FiGrid,
  FiX,
  FiArrowLeft,
  FiLogOut,
} from "react-icons/fi";
import { FaStore, FaStar } from "react-icons/fa";
const center = [12.969, 79.155];
const colors = [
  "#17604c",
  "#bd522f",
  "#33549a",
  "#8962a4",
  "#966526",
  "#b94260",
];
const money = (value) => "₹" + Number(value.toFixed(2)).toLocaleString("en-IN");
async function api(path, body, method) {
  const res = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
function Shopfront({ color, index }) {
  return (
    <svg viewBox="0 0 220 118" aria-hidden="true" style={{ color }}>
      <rect width="220" height="118" fill="currentColor" opacity=".13" />
      <circle cx="177" cy="30" r="18" fill="#fff7d0" />
      <path
        d="M0 100Q30 75 75 98T155 91T220 90V118H0"
        fill="currentColor"
        opacity=".2"
      />
      <rect x="48" y="27" width="124" height="81" fill="#fff7dc" />
      <rect x="45" y="22" width="130" height="9" rx="2" fill="currentColor" />
      <path d="M59 55h58v41H59zM126 55h34v53h-34z" fill="#203833" />
      <path d="M131 61h24v29h-24zM63 61h50v29H63z" fill="#98c7bf" />
      <path
        d="M71 81l19-19m-9 18 17-17M137 80l14-14"
        stroke="white"
        opacity=".55"
        strokeWidth="4"
      />
      {[...Array(6)].map((_, i) => (
        <circle
          key={i}
          cx={67 + i * 8.3}
          cy="87"
          r="5"
          fill={["#ef9454", "#fae1a0", "#679667"][(index + i) % 3]}
        />
      ))}
      <rect x="55" y="92" width="66" height="6" fill="currentColor" />
      <path d="M48 31H172L182 52H38Z" fill="#fff8e4" />
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          d={
            "M" +
            (48 + i * 11.27) +
            " 31h11.3L" +
            (38 + (i + 1) * 13.1) +
            " 52q-6.5 12-13.1 0Z"
          }
          fill={i % 2 ? "#fff8e4" : "currentColor"}
        />
      ))}
      <path d="M30 106V78M190 106V84" stroke="#544838" strokeWidth="4" />
      <ellipse cx="30" cy="75" rx="12" ry="20" fill="#52815d" />
      <circle cx="190" cy="84" r="12" fill="#789540" />
      <path
        d="M14 108H208"
        stroke="#263933"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
function ShopMap({ origin, shops, open }) {
  const bounds = L.latLngBounds([origin, ...shops.map((s) => [s.lat, s.lng])]);
  return (
    <MapContainer
      key={JSON.stringify(bounds)}
      bounds={bounds}
      boundsOptions={{ padding: [35, 35], maxZoom: 15 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker center={origin} radius={7}>
        <Popup>Search centre</Popup>
      </CircleMarker>
      {shops.map((s) => (
        <Marker
          key={s._id}
          position={[s.lat, s.lng]}
          title={s.store_name}
          icon={L.divIcon({
            className: "pin",
            html: "<b>" + (s.index + 1) + "</b>",
            iconSize: [30, 30],
          })}
        >
          <Popup>
            <strong>{s.store_name}</strong>
            <p>{s.location}</p>
            <button onClick={() => open(s)}>Browse products</button>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
function Field({ name, label, type = "text", ...props }) {
  return (
    <label>
      {label}
      <input name={name} type={type} required {...props} />
    </label>
  );
}
export default function App() {
  const [stores, setStores] = useState([]),
    [user, setUser] = useState(null),
    [panel, setPanel] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState(center),
    [map, setMap] = useState(location.pathname === "/map"),
    [query, setQuery] = useState(""),
    [radius, setRadius] = useState(0),
    [rating, setRating] = useState(0),
    [discount, setDiscount] = useState(0);
  const [selected, setSelected] = useState(""),
    [cart, setCart] = useState({}),
    [orders, setOrders] = useState([]);
  const admin = user?.role === "admin";
  async function refresh() {
    setStores(await api("stores"));
  }
  useEffect(() => {
    refresh()
      .catch(() => setError("Could not load stores. Please refresh."))
      .finally(() => setLoading(false));
    api("me")
      .then(setUser)
      .catch(() => {});
  }, []);
  const all = stores.map((s, index) => ({
    ...s,
    index,
    distance: L.latLng(origin).distanceTo([s.lat, s.lng]) / 1000,
  }));
  const filter = query.trim().toLowerCase();
  const [smart, setSmart] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [voiceBusy, setVoiceBusy] = useState(false);
  function editQuery(value) {
    setQuery(value);
    setSmart(null);
    setSearchError("");
  }
  async function smartSearch(gemini = false) {
    if (!filter || searching) return;
    setSearching(true);
    setSearchError("");
    try {
      const distances = Object.fromEntries(all.map((s) => [s._id, s.distance]));
      const { hits, plan } = await api("search", {
        query: filter,
        gemini,
        distances,
      });
      setSmart({ query: filter, hits, plan });
      setMap(false);
    } catch (err) {
      setSmart(null);
      setSearchError(err.message);
    } finally {
      setSearching(false);
    }
  }
  const ranked = smart?.query === filter;
  const nearby = all.filter(
    (s) =>
      (!radius || s.distance <= radius) &&
      s.rating >= rating &&
      s.discount >= discount,
  );
  const lookup = new Map(
    nearby.flatMap((shop) =>
      shop.items
        .filter((i) => i.stock > 0)
        .map((item) => [item._id, { shop, item }]),
    ),
  );
  const results = ranked
    ? smart.hits.map((hit) => lookup.get(hit.id)).filter(Boolean)
    : [];
  const visible = ranked
    ? [...new Set(results.map((r) => r.shop))]
    : nearby
        .filter((s) =>
          [s.store_name, s.location, ...s.items.map((i) => i.item_name)].some(
            (v) => v.toLowerCase().includes(filter),
          ),
        )
        .sort((a, b) => a.distance - b.distance);
  const store = all.find((s) => s._id === selected);
  const basket = all.find((s) => s.items.some((i) => cart[i._id]));
  const lines = basket?.items.filter((i) => cart[i._id]) || [];
  const count = lines.reduce((n, i) => n + cart[i._id], 0);
  const subtotal = lines.reduce((n, i) => n + cart[i._id] * i.price, 0);
  function change(i, d) {
    if (basket && i.store_id !== basket._id)
      return setError(
        "Your bag contains items from " +
          basket.store_name +
          ". Finish or clear that order first.",
      );
    setError("");
    setCart({ ...cart, [i._id]: Math.max(0, (cart[i._id] || 0) + d) });
  }
  function controls(i) {
    return cart[i._id] ? (
      <div className="row">
        <button onClick={() => change(i, -1)}>−</button>
        {cart[i._id]}
        <button
          disabled={cart[i._id] >= Math.min(i.stock, 99)}
          onClick={() => change(i, 1)}
        >
          +
        </button>
      </div>
    ) : (
      <button disabled={!i.stock} onClick={() => change(i, 1)}>
        {i.stock ? "Add +" : "Sold out"}
      </button>
    );
  }
  function open(s) {
    setSelected(s?._id || "");
    setError("");
    window.scrollTo(0, 0);
  }
  function show(p) {
    setPanel(p);
    setError("");
  }
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function history() {
    run(async () => {
      setOrders(await api("orders"));
      show("Orders");
    });
  }
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      data = Object.fromEntries(new FormData(form));
    run(async () => {
      if (["Sign in", "Register"].includes(panel)) {
        setUser(await api(panel === "Sign in" ? "login" : "register", data));
        show(count ? "Bag" : "");
      } else if (panel === "Bag") {
        const order = await api("orders", {
          address: data.address,
          lines: lines.map((i) => ({ id: i._id, quantity: cart[i._id] })),
        });
        setCart({});
        setOrders([order]);
        show("Order confirmed");
        await refresh();
      } else {
        for (const k of ["price", "stock", "lat", "lng"])
          if (k in data) data[k] = Number(data[k]);
        await api(
          "admin/" + (panel === "New store" ? "stores" : "items"),
          data,
        );
        form.reset();
        show("");
        await refresh();
      }
    });
  }
  function locate() {
    if (origin !== center) {
      setSmart(null);
      setOrigin(center);
      return;
    }
    if (!navigator.geolocation)
      return setError("Location unavailable. Showing Vellore.");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setSmart(null);
        setOrigin([p.coords.latitude, p.coords.longitude]);
        setError("");
      },
      () => setError("Location unavailable. Showing Vellore."),
      { timeout: 8000 },
    );
  }
  const alert = error && <p role="alert">{error}</p>;
  return (
    <>
      <header>
        <div className="wrap row">
          <button className="logo" onClick={() => open()}>
            <FaStore />
            LocalMart
          </button>
          <div className="row actions">
            {user ? (
              <>
                <button className="plain" onClick={history}>
                  Orders
                </button>
                <button
                  className="plain"
                  title="Sign out"
                  onClick={() =>
                    run(async () => {
                      await api("logout", {});
                      setUser(null);
                      setCart({});
                      setOrders([]);
                      open();
                    })
                  }
                >
                  <FiLogOut /> Sign out
                </button>
              </>
            ) : (
              <button className="plain" onClick={() => show("Sign in")}>
                <FiUser />
                Sign in
              </button>
            )}
            <button onClick={() => show("Bag")}>
              <FiShoppingBag /> Bag · {count}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {admin && (
          <div className="row tools">
            <b>Admin</b>
            <button onClick={() => show("New store")}>+ Store</button>
            {store && <button onClick={() => show("New item")}>+ Item</button>}
          </div>
        )}
        {!panel && alert}
        {!store ? (
          <>
            <section className="hero">
              <button className="place" onClick={locate}>
                <FiMapPin />
                {origin === center
                  ? "Vellore · Use my location"
                  : "My location · Reset to Vellore"}
              </button>
              <h1>Shop your neighbourhood.</h1>
              <div className="search">
                <FiSearch />
                <input
                  type="search"
                  aria-label="Search stores or products"
                  placeholder="Search stores or describe what you need"
                  value={query}
                  onChange={(e) => editQuery(e.target.value)}
                  maxLength={180}
                  disabled={searching || voiceBusy}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") smartSearch();
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  alignItems: "center",
                  marginTop: 14,
                  flexWrap: "wrap",
                }}
              >
                <button
                  style={{ background: "#ffdf90", color: "#153c32" }}
                  disabled={searching || voiceBusy || !filter}
                  onClick={() => smartSearch(false)}
                >
                  {searching ? "Searching…" : "Smart search"}
                </button>
                <button
                  style={{ background: "white", color: "#114836" }}
                  disabled={searching || voiceBusy || !filter}
                  onClick={() => smartSearch(true)}
                >
                  Ask Gemini
                </button>
                <VoiceInput
                  disabled={searching}
                  onBusy={setVoiceBusy}
                  onText={editQuery}
                />
                {ranked ? (
                  <button
                    style={{ border: "1px solid white" }}
                    onClick={() => setSmart(null)}
                  >
                    Use keywords
                  </button>
                ) : (
                  <span
                    style={{
                      fontSize: 14,
                      background: "#114836",
                      padding: 5,
                      borderRadius: 6,
                    }}
                  >
                    Try “something to charge my phone”
                  </span>
                )}
              </div>
              <div
                style={{
                  marginTop: 10,
                  fontSize: 13,
                  background: "#114836",
                  width: "fit-content",
                  padding: 5,
                  borderRadius: 6,
                }}
              >
                Ask Gemini sends your search text to Google. Smart search stays
                local.
              </div>
            </section>
            {ranked && (
              <p role="status">
                <b>{smart.plan.source}</b>
                {smart.plan.reason && " (" + smart.plan.reason + ")"}
                {" · " + (smart.plan.phrase || "All products")}
                {smart.plan.maxPrice !== null &&
                  " · List price " +
                    (smart.plan.strictPrice ? "<" : "≤") +
                    " ₹" +
                    smart.plan.maxPrice}
                {smart.plan.maxKm !== null &&
                  " · Distance " +
                    (smart.plan.strictKm ? "<" : "≤") +
                    " " +
                    smart.plan.maxKm +
                    " km"}
              </p>
            )}
            {searchError && <p role="alert">{searchError}</p>}
            <div className="row toolbar">
              <h2>
                {ranked && !map ? "Top matches" : "Nearby stores"}{" "}
                <small>
                  {ranked && !map ? results.length : visible.length}
                </small>
              </h2>
              <button className="plain" onClick={() => setMap(!map)}>
                {map ? (
                  <>
                    <FiGrid />
                    List view
                  </>
                ) : (
                  <>
                    <FiMap />
                    Map view
                  </>
                )}
              </button>
            </div>
            <div className="row filters">
              {[
                [radius, setRadius, "Distance", [1, 3, 5, 10], " km"],
                [rating, setRating, "Rating", [4, 4.5, 4.8], "★ +"],
                [discount, setDiscount, "Discount", [5, 10, 15, 20], "% off +"],
              ].map(([v, set, label, options, suffix]) => (
                <select
                  key={label}
                  aria-label={label}
                  value={v}
                  onChange={(e) => set(+e.target.value)}
                >
                  <option value="0">{label}</option>
                  {options.map((x) => (
                    <option key={x} value={x}>
                      {x}
                      {suffix}
                    </option>
                  ))}
                </select>
              ))}
              {radius || rating || discount || query ? (
                <button
                  className="plain"
                  onClick={() => {
                    editQuery("");
                    setRating(0);
                    setDiscount(0);
                    setRadius(0);
                  }}
                >
                  Clear
                </button>
              ) : null}
            </div>
            {loading ? (
              <p>Loading stores…</p>
            ) : ranked && !map ? (
              !results.length ? (
                <p>
                  No matching products. Try another phrase or clear the filters.
                </p>
              ) : (
                <div className="grid">
                  {results.map(({ shop, item }) => (
                    <article key={item._id}>
                      <strong>{item.item_name}</strong>
                      <p>{item.item_description}</p>
                      <button
                        className="plain"
                        style={{ paddingLeft: 0, textAlign: "left" }}
                        onClick={() => open(shop)}
                      >
                        {shop.store_name} · {shop.distance.toFixed(1)} km{" "}
                        <FiArrowRight />
                      </button>
                      <div className="row">
                        <b>{money(item.price)}</b>
                        {controls(item)}
                      </div>
                      {shop.discount > 0 && (
                        <small>{shop.discount}% off at checkout</small>
                      )}
                    </article>
                  ))}
                </div>
              )
            ) : !visible.length ? (
              <p>
                No matching stores. Try clearing filters or widening the
                distance.
              </p>
            ) : map ? (
              <ShopMap shops={visible} origin={origin} open={open} />
            ) : (
              <div className="grid">
                {visible.map((s) => (
                  <button className="card" key={s._id} onClick={() => open(s)}>
                    <Shopfront color={colors[s.index % 6]} index={s.index} />
                    {s.discount > 0 && (
                      <span className="badge">{s.discount}% off</span>
                    )}
                    <div className="pad">
                      <div className="row">
                        <strong>{s.store_name}</strong>
                        <span className="rating">
                          <FaStar /> {s.rating}
                        </span>
                      </div>
                      <div className="row meta">
                        {s.location} · {s.distance.toFixed(1)} km{" "}
                        <FiArrowRight />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <button className="plain back" onClick={() => open()}>
              <FiArrowLeft />
              All stores
            </button>
            <h1>{store.store_name}</h1>
            <p>
              {store.location} · {store.distance.toFixed(1)} km ·{" "}
              {store.discount}% off at checkout
            </p>
            {!store.items.length && <p>No products available yet.</p>}
            <div className="grid">
              {store.items.map((i) => (
                <article key={i._id}>
                  <strong>{i.item_name}</strong>
                  <p>
                    {i.item_description} · {i.stock} left
                  </p>
                  <div className="row">
                    <b>{money(i.price)}</b>
                    {controls(i)}
                  </div>
                  {admin && (
                    <form
                      className="row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const stock = +e.target.stock.value;
                        run(async () => {
                          await api("admin/items/" + i._id, { stock }, "PATCH");
                          await refresh();
                        });
                      }}
                    >
                      <Field
                        key={i.stock}
                        label="Stock"
                        name="stock"
                        type="number"
                        min="0"
                        defaultValue={i.stock}
                      />
                      <button>Save</button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
        <footer>
          LocalMart · Vellore &nbsp; / &nbsp; Demo stores · No real deliveries
        </footer>
      </main>
      {panel && (
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) show("");
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-label={panel}
            aria-modal="true"
          >
            <div className="row">
              <h2>{panel}</h2>
              <button
                className="plain"
                aria-label="Close"
                disabled={busy}
                onClick={() => show("")}
              >
                <FiX />
              </button>
            </div>
            {alert}
            {["Sign in", "Register"].includes(panel) && (
              <form key={panel} onSubmit={submit}>
                {panel === "Register" && (
                  <>
                    <Field
                      name="name"
                      label="First name"
                      minLength="3"
                      maxLength="20"
                    />
                    <Field name="address" label="Address" />
                  </>
                )}
                <Field name="email" label="Email" type="email" />
                <Field
                  name="password"
                  label="Password"
                  type="password"
                  minLength="8"
                />
                <button disabled={busy}>{panel}</button>
                <button
                  type="button"
                  className="plain"
                  onClick={() =>
                    show(panel === "Sign in" ? "Register" : "Sign in")
                  }
                >
                  {panel === "Sign in" ? "Create account" : "Back to sign in"}
                </button>
              </form>
            )}
            {panel === "Bag" &&
              (basket ? (
                <>
                  <b>{basket.store_name}</b>
                  {lines.map((i) => (
                    <div key={i._id} className="row line">
                      {i.item_name} {controls(i)}
                    </div>
                  ))}
                  <p>
                    Subtotal · {money(subtotal)} − {basket.discount}%
                  </p>
                  <h3>
                    Total · {money((subtotal * (100 - basket.discount)) / 100)}
                  </h3>
                  {user ? (
                    <form onSubmit={submit}>
                      <Field
                        name="address"
                        label="Delivery address"
                        defaultValue={user.address}
                      />
                      <button disabled={busy}>
                        Place order · Cash on delivery
                      </button>
                    </form>
                  ) : (
                    <button onClick={() => show("Sign in")}>
                      Sign in to order
                    </button>
                  )}
                  <button
                    className="plain"
                    disabled={busy}
                    onClick={() => {
                      setCart({});
                      show("");
                    }}
                  >
                    Clear bag
                  </button>
                </>
              ) : (
                <p>Your bag is empty.</p>
              ))}
            {["Orders", "Order confirmed"].includes(panel) &&
              (!orders.length ? (
                <p>No orders yet.</p>
              ) : (
                orders.map((o) => (
                  <article key={o._id}>
                    <div className="row">
                      <strong>{o.store}</strong>
                      <b>{o.status}</b>
                    </div>
                    <p>
                      {o.lines
                        .map((l) => l.quantity + " × " + l.name)
                        .join(", ")}
                    </p>
                    <p>{o.address}</p>
                    <b>{money(o.total)} · COD</b>
                    {admin && o.status !== "Delivered" && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            await api(
                              "admin/orders/" + o._id,
                              {
                                status:
                                  o.status === "Placed"
                                    ? "Packed"
                                    : "Delivered",
                              },
                              "PATCH",
                            );
                            setOrders(await api("orders"));
                          })
                        }
                      >
                        Mark {o.status === "Placed" ? "packed" : "delivered"}
                      </button>
                    )}
                  </article>
                ))
              ))}
            {panel === "New store" && (
              <form onSubmit={submit}>
                <Field name="name" label="Store name" />
                <Field name="address" label="Area" />
                <Field type="number" step="any" name="lat" label="Latitude" />
                <Field type="number" step="any" name="lng" label="Longitude" />
                <select name="category">
                  {[
                    "general",
                    "grocery",
                    "clothing",
                    "shoe",
                    "jewelry",
                    "appliance",
                  ].map((c) => (
                    <option key={c} value={c + "_store"}>
                      {c}
                    </option>
                  ))}
                </select>
                <button disabled={busy}>Create store</button>
              </form>
            )}
            {panel === "New item" && (
              <form onSubmit={submit}>
                <input type="hidden" name="storeId" value={selected} />
                <Field name="name" label="Product name" />
                <Field name="description" label="Description" />
                <Field
                  name="price"
                  label="Price in rupees"
                  type="number"
                  min="1"
                />
                <Field name="stock" label="Stock" type="number" min="0" />
                <button disabled={busy}>Add item</button>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function VoiceInput({ disabled, onText, onBusy }) {
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const active = useRef(null);
  function release(job) {
    clearTimeout(job.timer);
    job.stream?.getTracks().forEach((track) => track.stop());
    job.controller.abort();
  }
  useEffect(
    () => () => {
      const job = active.current;
      active.current = null;
      if (job) release(job);
    },
    [],
  );
  function finish(job, note) {
    if (active.current !== job) return;
    active.current = null;
    release(job);
    setStatus("");
    onBusy(false);
    setMessage(note);
  }
  async function start() {
    if (active.current) return;
    if (
      !navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder?.isTypeSupported("audio/webm;codecs=opus")
    ) {
      setMessage("Open LocalMart on localhost in Chrome or Edge to use voice.");
      return;
    }
    const job = { controller: new AbortController() };
    active.current = job;
    onBusy(true);
    setStatus("Waiting for microphone…");
    setMessage("");
    try {
      job.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (active.current !== job) {
        release(job);
        return;
      }
      const recorder = new MediaRecorder(job.stream, {
        mimeType: "audio/webm;codecs=opus",
      });
      job.recorder = recorder;
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onerror = () =>
        finish(job, "Recording failed. Please try again.");
      recorder.onstop = async () => {
        if (active.current !== job) return;
        clearTimeout(job.timer);
        job.stream.getTracks().forEach((track) => track.stop());
        setStatus("Transcribing locally…");
        try {
          const response = await fetch("/api/voice", {
            method: "POST",
            headers: { "Content-Type": "audio/webm", "X-LocalMart": "voice" },
            body: new Blob(chunks),
            signal: job.controller.signal,
          });
          if (!response.ok) {
            finish(
              job,
              response.status === 503
                ? "Start voice.py and try again."
                : response.status === 429
                  ? "Voice is busy. Try again shortly."
                  : "Couldn’t hear that. Try a short phrase.",
            );
            return;
          }
          const { text } = await response.json();
          if (active.current !== job) return;
          if (!text || text.length > 180) {
            finish(job, "Try a shorter request.");
            return;
          }
          onText(text);
          finish(job, "Review the text, then choose a search option.");
        } catch {
          finish(job, "Voice unavailable. Check the local servers.");
        }
      };
      recorder.start();
      setStatus("Listening…");
      job.timer = setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 15000);
    } catch {
      finish(job, "Check your microphone and browser permissions.");
    }
  }
  return (
    <>
      <button
        type="button"
        style={{
          background: status ? "#ffe1cc" : "#e8f5eb",
          color: "#153c32",
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
        disabled={disabled || (!!status && status !== "Listening…")}
        onClick={() => (status ? active.current.recorder.stop() : start())}
      >
        {status === "Listening…" ? (
          <>
            <FiSquare />
            Stop
          </>
        ) : (
          <>
            <FiMic />
            {status || "Voice search"}
          </>
        )}
      </button>
      {status && (
        <button
          type="button"
          onClick={() => finish(active.current, "Recording discarded.")}
        >
          Cancel
        </button>
      )}
      <span role="status">
        {status === "Listening…" ? "Listening locally · 15 s max" : message}
      </span>
    </>
  );
}
