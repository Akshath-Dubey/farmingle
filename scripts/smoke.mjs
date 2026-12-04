// End-to-end smoke test against a running Farmingle server.
const BASE = process.argv[2] ?? "http://localhost:3000";
const STAMP = Date.now().toString(36); // unique per run, so the suite can be re-run against the same DB
let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`);
  if (!cond) failures++;
};

async function req(path, { method = "GET", body, cookie } = {}) {
  const res = await fetch(BASE + path, {
    method,
    redirect: "manual",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, location: res.headers.get("location"), cookie: setCookie?.split(";")[0] };
}

const login = async (email) => (await req("/api/auth/login", { method: "POST", body: { email, password: "password123" } })).cookie;

// Wait for server
for (let i = 0; i < 60; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } }

for (const p of ["/", "/market", "/market?q=tomato&organic=1", "/farms", "/login", "/signup", "/cart", "/product/1"]) {
  const r = await req(p);
  check(r.status === 200, `GET ${p} -> ${r.status}`);
}
check((await req("/product/99999")).status === 404, "unknown product -> 404");
check((await req("/market")).text.includes("Tomatoes"), "market lists seeded products");

// Guards
const g = await req("/farmer");
check(g.status === 307 && g.location?.includes("/login"), `anon /farmer redirects to login (${g.status})`);
check((await req("/api/orders", { method: "POST", body: {} })).status === 401, "anon order API -> 401");

const bad = await req("/api/auth/login", { method: "POST", body: { email: "consumer@farmingle.dev", password: "wrong" } });
check(bad.status === 401, "wrong password -> 401");

const consumer = await login("consumer@farmingle.dev");
const farmer = await login("ramesh@farmingle.dev");
const farmer2 = await login("lakshmi@farmingle.dev");
const admin = await login("admin@farmingle.dev");
check(consumer && farmer && admin, "demo accounts can log in");

check((await req("/farmer", { cookie: consumer })).status === 307, "consumer blocked from /farmer");
check((await req("/admin", { cookie: farmer })).status === 307, "farmer blocked from /admin");
check((await req("/api/products", { method: "POST", cookie: consumer, body: {} })).status === 403, "consumer cannot create product (403)");

for (const [p, c] of [["/orders", consumer], ["/checkout", consumer], ["/farmer", farmer], ["/farmer/products", farmer], ["/farmer/orders", farmer], ["/farmer/profile", farmer], ["/farmer/products/new", farmer], ["/farmer/products/1/edit", farmer], ["/admin", admin]]) {
  const r = await req(p, { cookie: c });
  check(r.status === 200, `GET ${p} as role -> ${r.status}`);
}

// Signup
const email = `newfarmer${Date.now()}@test.dev`;
const su = await req("/api/auth/signup", { method: "POST", body: { name: "Test Farmer", email, password: "password123", role: "farmer", farmName: `Test Farm ${STAMP}`, location: "Nagpur" } });
check(su.status === 200 && su.cookie, "farmer signup works and sets session");
const dup = await req("/api/auth/signup", { method: "POST", body: { name: "X Y", email, password: "password123", role: "consumer" } });
check(dup.status === 409, "duplicate email -> 409");
const badSu = await req("/api/auth/signup", { method: "POST", body: { name: "X Y", email: "a@b.co", password: "short", role: "consumer" } });
check(badSu.status === 400, `validation error -> 400 (${badSu.json?.error})`);

// New farmer lists a product
const np = await req("/api/products", { method: "POST", cookie: su.cookie, body: { name: `Smoke Mangoes ${STAMP}`, category: "Fruits", description: "test", price: 150, unit: "kg", stock: 5, organic: true, emoji: "🥭" } });
check(np.status === 200 && np.json?.id, "farmer creates product");
const pid = np.json.id;
check((await req(`/api/products/${pid}`, { method: "PATCH", cookie: farmer, body: { stock: 1 } })).status === 403, "other farmer cannot edit product");
check((await req(`/api/products?q=${STAMP}`)).json?.products?.length === 1, "new product searchable via API");

// Checkout across two farms
const products = (await req("/api/products")).json.products;
const tomato = products.find((p) => p.name === "Tomatoes");
const order = await req("/api/orders", { method: "POST", cookie: consumer, body: { items: [{ productId: tomato.id, quantity: 2 }, { productId: pid, quantity: 2 }], address: "12 Smoke Street, Pune 411001", phone: "9876543210" } });
check(order.status === 200 && order.json?.orderIds?.length === 2, `multi-farm checkout splits into 2 orders (${order.status} ${order.json?.error ?? ""})`);
const over = await req("/api/orders", { method: "POST", cookie: consumer, body: { items: [{ productId: pid, quantity: 50 }], address: "12 Smoke Street, Pune 411001", phone: "9876543210" } });
check(over.status === 409, `overselling rejected -> ${over.status} (${over.json?.error})`);
check((await req(`/api/products?q=${STAMP}`)).json.products[0].stock === 3, "stock decremented 5 -> 3");

// Lifecycle on the mango order (owned by the new farmer)
const mine = (await req("/api/orders", { cookie: consumer })).json.orders;
const mangoOrder = mine.find((o) => o.items.some((i) => i.product_id === pid));
const tomatoOrder = mine.find((o) => o.items.some((i) => i.product_id === tomato.id) && o.status === "pending");
check((await req(`/api/orders/${mangoOrder.id}/status`, { method: "PATCH", cookie: farmer2, body: { status: "accepted" } })).status === 403, "wrong farmer cannot update order");
check((await req(`/api/orders/${mangoOrder.id}/status`, { method: "PATCH", cookie: su.cookie, body: { status: "delivered" } })).status === 409, "cannot skip to delivered");
for (const s of ["accepted", "packed", "out_for_delivery", "delivered"]) {
  const r = await req(`/api/orders/${mangoOrder.id}/status`, { method: "PATCH", cookie: su.cookie, body: { status: s } });
  check(r.status === 200 && r.json.order.status === s, `farmer moves order to ${s}`);
}
const rv = await req("/api/reviews", { method: "POST", cookie: consumer, body: { productId: pid, rating: 5, comment: "Great" } });
check(rv.status === 200, "consumer reviews delivered product");
check((await req(`/product/${pid}`)).text.includes("Great"), "review shows on product page");

// Consumer cancels pending tomato order -> restock
const before = (await req(`/api/products?q=Tomatoes`)).json.products[0].stock;
const cancel = await req(`/api/orders/${tomatoOrder.id}/status`, { method: "PATCH", cookie: consumer, body: { status: "cancelled" } });
check(cancel.status === 200, "consumer cancels pending order");
check((await req(`/api/products?q=Tomatoes`)).json.products[0].stock === before + 2, "cancelled items restocked");

// Admin verify
const farms = await req("/admin", { cookie: admin });
check(farms.text.includes(`Test Farm ${STAMP}`), "admin sees new farm");
const signupUserId = su.json.user.id;
const ver = await req(`/api/admin/farms/${signupUserId}/verify`, { method: "PATCH", cookie: admin, body: { verified: true } });
check(ver.status === 200, `admin verifies farm (${signupUserId})`);
check((await req(`/api/admin/farms/${signupUserId}/verify`, { method: "PATCH", cookie: farmer, body: { verified: true } })).status === 403, "non-admin cannot verify");

check((await req("/api/auth/logout", { method: "POST", cookie: consumer })).status === 200, "logout");

console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures ? 1 : 0);
