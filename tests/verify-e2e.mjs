import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3099";

async function req(path, opts = {}, cookieJar = {}) {
  const headers = { ...(opts.headers || {}) };
  const cookieHeader = Object.entries(cookieJar)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
  if (cookieHeader) headers.cookie = cookieHeader;

  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  const setCookie = res.headers.getSetCookie?.() || [];
  for (const sc of setCookie) {
    const [pair] = sc.split(";");
    const eqIdx = pair.indexOf("=");
    if (eqIdx > 0) {
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (val) cookieJar[name] = val;
      else delete cookieJar[name];
    }
  }
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // ignore
  }
  return { status: res.status, json, text };
}

async function action(jar, payload) {
  return req(
    "/api/game/action",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    jar
  );
}

async function run() {
  console.log("1. Testing public /api/game/state preview...");
  const pub = await req("/api/game/state");
  assert.equal(pub.status, 200);
  assert.equal(pub.json.authenticated, false);
  assert.equal(pub.json.packages.length, 3);

  console.log("2. Testing zero-login guest entry (6x6 starter town + 50 credits)...");
  const jar = {};
  const guest = await req("/api/auth/guest", { method: "POST" }, jar);
  assert.equal(guest.status, 200, guest.text);
  assert.equal(guest.json.snapshot.authenticated, true);
  assert.equal(guest.json.user.credits, 50);
  assert.equal(guest.json.snapshot.town.landTier, 0);
  assert.equal(guest.json.snapshot.town.analysis.connectedShops, 3);

  console.log("3. Testing road BFS connectivity & District Combo (Bookstore next to Cafe & Road)...");
  // Locked tile (0,0) must fail before expansion!
  const lockedBuild = await action(jar, {
    action: "build",
    cellIndex: 0,
    kind: "cafe",
  });
  assert.equal(lockedBuild.status, 400);

  // Build bookstore at (2,3) -> adjacent to cafe (3,3) AND station (2,4) -> Literary District +25% & connected!
  const bBook = await action(jar, {
    action: "build",
    cellIndex: 23,
    kind: "bookstore",
  });
  assert.equal(bBook.status, 200, bBook.text);
  const c23 = bBook.json.snapshot.town.analysis.cells[23];
  assert.equal(c23.connectedToRoad, true);
  assert.ok(c23.comboTags.some((t) => t.includes("文艺街区")));

  console.log("4. Testing staff hiring, pricing tiers & upgrade...");
  const hire = await action(jar, { action: "hire_staff", cellIndex: 33 }); // cafe at (3,3)
  assert.equal(hire.status, 200, hire.text);
  assert.equal(hire.json.snapshot.town.analysis.cells[33].staff, 2);
  assert.ok(
    hire.json.snapshot.town.completedMilestones.includes("ms_staff_hire")
  );

  const pr = await action(jar, {
    action: "set_pricing",
    cellIndex: 33,
    pricing: "budget",
  });
  assert.equal(pr.status, 200, pr.text);
  assert.equal(pr.json.snapshot.town.analysis.cells[33].pricing, "budget");

  console.log("5. Testing Credits services: Fireworks (-5), Fast Land Expansion 8x8 (-15), Monument (-15), Theme (-15)...");
  const fw = await action(jar, { action: "festival_fireworks" });
  assert.equal(fw.status, 200, fw.text);
  assert.equal(fw.json.snapshot.user.credits, 45);
  assert.equal(fw.json.snapshot.town.festivalActive, true);

  const exp = await action(jar, { action: "expand_land", useCredits: true });
  assert.equal(exp.status, 200, exp.text);
  assert.equal(exp.json.snapshot.town.landTier, 1); // 8x8 unlocked!
  assert.equal(exp.json.snapshot.user.credits, 30);
  // Tile (1,1) = index 11 is now unlocked!
  assert.equal(exp.json.snapshot.town.analysis.cells[11].unlocked, true);

  const mon = await action(jar, { action: "unlock_monument" });
  assert.equal(mon.status, 200, mon.text);
  assert.equal(mon.json.snapshot.town.monumentUnlocked, true);
  assert.equal(mon.json.snapshot.user.credits, 15);

  const th = await action(jar, { action: "unlock_theme", themeId: "sunset" });
  assert.equal(th.status, 200, th.text);
  assert.equal(th.json.snapshot.user.credits, 0);

  console.log("6. Testing settle_day & event handling...");
  const dayRes = await action(jar, { action: "settle_day" });
  assert.equal(dayRes.status, 200, dayRes.text);
  assert.equal(dayRes.json.snapshot.town.day, 2);
  assert.ok(dayRes.json.result.report.totalRevenue > 0);
  if (dayRes.json.snapshot.town.activeEvent) {
    const ch = dayRes.json.snapshot.town.activeEvent.choices[0].id;
    const ev = await action(jar, { action: "resolve_event", choiceId: ch });
    assert.equal(ev.status, 200, ev.text);
  }

  console.log("7. Testing Checkout -> HMAC Webhook -> Idempotency & Admin Revenue Dashboard...");
  const co = await req(
    "/api/billing/checkout",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packageId: "pkg_starter", provider: "sandbox" }),
    },
    jar
  );
  assert.equal(co.status, 200, co.text);
  const { orderId, webhookSignature, creditsToGrant } = co.json.checkout;

  const badHook = await req("/api/billing/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-aether-signature": "0".repeat(64),
    },
    body: JSON.stringify({ orderId, event: "payment.succeeded" }),
  });
  assert.equal(badHook.status, 403);

  const goodHook = await req("/api/billing/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-aether-signature": webhookSignature,
    },
    body: JSON.stringify({ orderId, event: "payment.succeeded" }),
  });
  assert.equal(goodHook.status, 200, goodHook.text);
  assert.equal(goodHook.json.newBalance, creditsToGrant);

  const replay = await req("/api/billing/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-aether-signature": webhookSignature,
    },
    body: JSON.stringify({ orderId, event: "payment.succeeded" }),
  });
  assert.equal(replay.json.alreadyPaid, true);

  const adminJar = {};
  const adminLogin = await req(
    "/api/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        account: "founder@aetherport.io",
        password: "admin123",
      }),
    },
    adminJar
  );
  assert.equal(adminLogin.status, 200);

  const metrics = await req("/api/admin/metrics", {}, adminJar);
  assert.equal(metrics.status, 200, metrics.text);
  assert.ok(metrics.json.metrics.paidOrders >= 2);

  console.log("ALL 7 SUNLIT STREET E2E SCENARIOS PASSED!");
}

run().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
