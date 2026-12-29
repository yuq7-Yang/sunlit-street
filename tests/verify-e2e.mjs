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

  console.log("6. Testing settle_day, dynamic live sales, move/swap road & building, and 80% demolish coin refund...");
  const dayRes = await action(jar, { action: "settle_day" });
  assert.equal(dayRes.status, 200, dayRes.text);
  assert.equal(dayRes.json.snapshot.town.day, 2);
  assert.ok(dayRes.json.result.report.totalRevenue > 0);
  if (dayRes.json.snapshot.town.activeEvent) {
    const ch = dayRes.json.snapshot.town.activeEvent.choices[0].id;
    const ev = await action(jar, { action: "resolve_event", choiceId: ch });
    assert.equal(ev.status, 200, ev.text);
  }

  // Test real-time dynamic live sales persistence
  const beforeLiveCash = (await req("/api/game/state", {}, jar)).json.town.cash;
  const liveRes = await action(jar, { action: "collect_live_sales", amount: 185 });
  assert.equal(liveRes.status, 200, liveRes.text);
  assert.equal(liveRes.json.snapshot.town.cash, beforeLiveCash + 185);

  // Test moving a road tile to an empty unlocked cell (44 is road, 22 is unlocked empty)
  const moveRoad = await action(jar, { action: "move", fromIndex: 44, toIndex: 22 });
  assert.equal(moveRoad.status, 200, moveRoad.text);
  assert.equal(moveRoad.json.snapshot.town.analysis.cells[22].kind, "road");
  assert.equal(moveRoad.json.snapshot.town.analysis.cells[44].kind, null);
  // Move road back so connectivity remains intact
  const moveRoadBack = await action(jar, { action: "move", fromIndex: 22, toIndex: 44 });
  assert.equal(moveRoadBack.status, 200, moveRoadBack.text);

  // Test swapping two buildings (cafe at 33 with staff=2 & budget pricing <-> bookstore at 23)
  const swapBld = await action(jar, { action: "move", fromIndex: 33, toIndex: 23 });
  assert.equal(swapBld.status, 200, swapBld.text);
  assert.equal(swapBld.json.snapshot.town.analysis.cells[23].kind, "cafe");
  assert.equal(swapBld.json.snapshot.town.analysis.cells[23].staff, 2);
  assert.equal(swapBld.json.snapshot.town.analysis.cells[23].pricing, "budget");
  assert.equal(swapBld.json.snapshot.town.analysis.cells[33].kind, "bookstore");
  // Swap them back
  const swapBack = await action(jar, { action: "move", fromIndex: 23, toIndex: 33 });
  assert.equal(swapBack.status, 200, swapBack.text);

  // Test demolishing a road -> automatic 80% coin refund (60 * 0.8 = 48)
  const buildExtraRoad = await action(jar, { action: "build", cellIndex: 22, kind: "road" });
  assert.equal(buildExtraRoad.status, 200, buildExtraRoad.text);
  const cashBeforeDemo = buildExtraRoad.json.snapshot.town.cash;
  const demoRoad = await action(jar, { action: "demolish", cellIndex: 22 });
  assert.equal(demoRoad.status, 200, demoRoad.text);
  assert.equal(demoRoad.json.result.refund, 48);
  assert.equal(demoRoad.json.snapshot.town.cash, cashBeforeDemo + 48);
  assert.equal(demoRoad.json.snapshot.town.analysis.cells[22].kind, null);

  console.log("7. Testing strict per-account isolation & TapTap auth endpoint validation...");
  const jarB = {};
  const guestB = await req("/api/auth/guest", { method: "POST" }, jarB);
  assert.equal(guestB.status, 200, guestB.text);
  assert.notEqual(guestB.json.user.id, guest.json.user.id);
  // Account B must start completely clean (Day 1, landTier 0, bookstore cell 23 empty)
  assert.equal(guestB.json.snapshot.town.day, 1);
  assert.equal(guestB.json.snapshot.town.landTier, 0);
  assert.equal(guestB.json.snapshot.town.analysis.cells[23].kind, null);

  // Account A still has its own isolated Day 2, landTier 1, bookstore at cell 23
  const stateA = await req("/api/game/state", {}, jar);
  assert.equal(stateA.status, 200);
  assert.equal(stateA.json.town.day, 2);
  assert.equal(stateA.json.town.landTier, 1);
  assert.equal(stateA.json.town.analysis.cells[23].kind, "bookstore");

  // TapTap auth endpoint rejects missing code cleanly
  const badTap = await req("/api/auth/taptap", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "" }),
  });
  assert.equal(badTap.status, 400);

  console.log("8. Testing sequential island clearing, deep-sea fishing business, island traits & social...");
  // Give Account A ample cash via live sales
  for (let i = 0; i < 8; i++) {
    const ls = await action(jar, { action: "collect_live_sales", amount: 4500 });
    assert.equal(ls.status, 200, ls.text);
  }
  // Verify sequential clearing rule: cannot unlock Sakura Island before clearing Sunlit Main (10x10 + >=8 buildings)!
  const blockedUnlock = await action(jar, { action: "unlock_island", islandId: "sakura_onsen", useCredits: false });
  assert.equal(blockedUnlock.status, 400, "Should block unlocking island 2 before island 1 is cleared");

  // Clear Sunlit Main Island: expand to tier 2 (10x10) and build up to >= 8 non-road buildings
  const exp2 = await action(jar, { action: "expand_land", useCredits: false });
  assert.equal(exp2.status, 200, exp2.text);
  assert.equal(exp2.json.snapshot.town.landTier, 2);
  for (const [ci, kind] of [[11, "villa"], [12, "cafe"], [13, "bakery"], [14, "park"]]) {
    const b = await action(jar, { action: "build", cellIndex: ci, kind });
    assert.equal(b.status, 200, b.text);
  }
  // Now Sunlit Main is cleared -> unlocking Sakura Onsen Island succeeds!
  const unlockIsl = await action(jar, { action: "unlock_island", islandId: "sakura_onsen", useCredits: false });
  assert.equal(unlockIsl.status, 200, unlockIsl.text);
  assert.equal(unlockIsl.json.snapshot.town.activeIsland, "sakura_onsen");
  assert.equal(unlockIsl.json.snapshot.town.islands.filter((x) => x.unlocked).length, 2);
  // Switch back to sunlit_main and verify bookstore at cell 23 is still preserved with island trait!
  const swBack = await action(jar, { action: "switch_island", islandId: "sunlit_main" });
  assert.equal(swBack.status, 200, swBack.text);
  assert.equal(swBack.json.snapshot.town.activeIsland, "sunlit_main");
  assert.equal(swBack.json.snapshot.town.analysis.cells[23].kind, "bookstore");
  assert.ok(
    swBack.json.snapshot.town.analysis.cells[23].comboTags.some((t) => t.includes("海岛文创")),
    "Expected island-specific building trait tag on bookstore"
  );

  // Deep-Sea Fishing business: upgrade boat to Lv.2 & dispatch fishing voyage
  const upBoat = await action(jar, { action: "upgrade_fishing_boat" });
  assert.equal(upBoat.status, 200, upBoat.text);
  assert.equal(upBoat.json.snapshot.town.fishing.boatLevel, 2);
  const sailRes = await action(jar, { action: "dispatch_fishing", groundId: "sakura_reef" });
  assert.equal(sailRes.status, 200, sailRes.text);
  assert.equal(sailRes.json.snapshot.town.fishing.activeVoyage.groundId, "sakura_reef");

  // Interactive VIP + Balloon reward
  const vipRes = await action(jar, {
    action: "interact_reward",
    kind: "vip",
    cashDelta: 450,
    repDelta: 2,
    creditDelta: 1,
    label: "招待金冠VIP",
  });
  assert.equal(vipRes.status, 200, vipRes.text);
  assert.equal(vipRes.json.result.cashDelta, 450);

  // Custom motto & town name
  const profRes = await action(jar, {
    action: "update_town_profile",
    name: "海风梦想岛",
    motto: "欢迎来喝手冲咖啡！",
  });
  assert.equal(profRes.status, 200, profRes.text);
  assert.equal(profRes.json.snapshot.town.name, "海风梦想岛");
  assert.equal(profRes.json.snapshot.town.motto, "欢迎来喝手冲咖啡！");

  // Mutual-visit rival town liking (+¥150 once per day)
  const like1 = await action(jar, { action: "like_rival_town", targetKey: "浅草晴空步行街" });
  assert.equal(like1.status, 200, like1.text);
  const likeDup = await action(jar, { action: "like_rival_town", targetKey: "浅草晴空步行街" });
  assert.equal(likeDup.status, 400);

  console.log("ALL 8 SUNLIT STREET E2E SCENARIOS PASSED!");
}

run().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
