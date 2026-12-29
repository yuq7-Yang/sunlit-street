import crypto from "node:crypto";
import { getDb, withTransaction } from "./db";
import {
  createDefaultFishingState,
  createIslandStarterGrid,
  CREDIT_SERVICES,
  FISHING_BOAT_LEVELS,
  FISHING_GROUNDS,
  getDemolishRefund,
  getFishingVoyageDurationMs,
  getIslandBuildingTrait,
  getIslandClearProgress,
  getPreviousIslandId,
  GRID_SIZE,
  ISLAND_ORDER,
  ISLANDS,
  isCellUnlocked,
  LAND_TIERS,
  MILESTONES,
  PRICING_TIERS,
  rollFishingHaul,
  TILES,
  TOWN_RANKS,
  TOWN_THEMES,
  WEATHERS,
  type CellState,
  type FishingGroundId,
  type FishingState,
  type IslandId,
  type IslandState,
  type PricingTier,
  type TileKind,
  type TownEvent,
  type TownThemeId,
  type WeatherId,
} from "./game-config";
import { spendUserCredits } from "./payment";

export interface CellAnalysis {
  cellIndex: number;
  unlocked: boolean;
  kind: TileKind | null;
  level: number;
  staff: number;
  pricing: PricingTier;
  connectedToRoad: boolean;
  comboTags: string[];
  comboBonusPct: number;
  dailyRent: number;
  dailyWages: number;
  capacity: number;
  projectedCustomers: number;
  crowded: boolean;
  projectedRevenue: number;
  projectedProfit: number;
  mood: "旺铺" | "正常" | "排队拥挤" | "偏贵" | "未通道路" | "景观";
}

export interface TownAnalysis {
  cells: CellAnalysis[];
  roadNetworkIndices: number[];
  totalVisitors: number;
  totalExpectedRevenue: number;
  totalDailyCost: number;
  totalExpectedProfit: number;
  connectedShops: number;
  townRank: (typeof TOWN_RANKS)[number];
}

function getOrthogonalNeighbors(idx: number): number[] {
  const r = Math.floor(idx / GRID_SIZE);
  const c = idx % GRID_SIZE;
  const res: number[] = [];
  if (r > 0) res.push((r - 1) * GRID_SIZE + c);
  if (r < GRID_SIZE - 1) res.push((r + 1) * GRID_SIZE + c);
  if (c > 0) res.push(r * GRID_SIZE + (c - 1));
  if (c < GRID_SIZE - 1) res.push(r * GRID_SIZE + (c + 1));
  return res;
}

function computeReachableRoadSet(grid: CellState[], landTier: number): Set<number> {
  const reachable = new Set<number>();
  const station = grid.find((c) => c.kind === "station");
  if (!station) return reachable;

  const queue: number[] = [station.cellIndex];
  reachable.add(station.cellIndex);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nb of getOrthogonalNeighbors(cur)) {
      if (reachable.has(nb) || !isCellUnlocked(nb, landTier)) continue;
      const k = grid[nb]?.kind;
      if (k === "road" || k === "station") {
        reachable.add(nb);
        queue.push(nb);
      }
    }
  }
  return reachable;
}

export function computeTownAnalysis(params: {
  grid: CellState[];
  landTier: number;
  weather: WeatherId;
  reputation: number;
  festivalActive: boolean;
  netWorth: number;
  islandId?: IslandId;
  freshSupplyActive?: boolean;
}): TownAnalysis {
  const {
    grid,
    landTier,
    weather,
    reputation,
    festivalActive,
    netWorth,
    islandId = "sunlit_main",
    freshSupplyActive = false,
  } = params;
  const weatherDef = WEATHERS[weather] || WEATHERS.sunny;
  const reachableRoads = computeReachableRoadSet(grid, landTier);

  let townRank = TOWN_RANKS[0];
  for (const r of TOWN_RANKS) {
    if (netWorth >= r.minNetWorth) townRank = r;
  }

  let rawVisitors = 10 + townRank.bonusVisitors;
  let connectedShops = 0;

  const pre = grid.map((cell) => {
    const unlocked = isCellUnlocked(cell.cellIndex, landTier);
    if (!unlocked || !cell.kind || cell.level <= 0) {
      return {
        cell,
        unlocked,
        connected: false,
        comboBonus: 0,
        comboTags: [] as string[],
        weatherMult: 1,
        appeal: 0,
        capacity: 0,
        rent: 0,
        wages: 0,
      };
    }

    const def = TILES[cell.kind];
    const neighbors = getOrthogonalNeighbors(cell.cellIndex);
    const connected =
      !def.needsRoad || neighbors.some((n) => reachableRoads.has(n));

    if (connected) {
      rawVisitors += def.visitorAttraction * (1 + (cell.level - 1) * 0.45);
    }

    const nbKinds = neighbors
      .filter((n) => isCellUnlocked(n, landTier) && grid[n]?.kind)
      .map((n) => grid[n].kind as TileKind);

    let comboBonus = 0;
    const comboTags: string[] = [];

    if (def.isShop) {
      if (connected) connectedShops++;

      if (nbKinds.includes("park")) {
        comboBonus += 0.2;
        comboTags.push("花园旺铺 +20%");
      }
      if (nbKinds.includes("villa")) {
        comboBonus += 0.2;
        comboTags.push("社区常客 +20%");
      }
      if (nbKinds.includes("ferris")) {
        comboBonus += 0.3;
        comboTags.push("景点联动 +30%");
      }
      if (nbKinds.includes("onsen") && cell.kind !== "onsen") {
        comboBonus += 0.25;
        comboTags.push("温泉度假区 +25%");
      }
      if (nbKinds.includes("monument")) {
        comboBonus += 0.35;
        comboTags.push("钟楼地标 +35%");
      }
      if (
        (cell.kind === "cafe" && nbKinds.includes("bookstore")) ||
        (cell.kind === "bookstore" && nbKinds.includes("cafe"))
      ) {
        comboBonus += 0.25;
        comboTags.push("文艺街区 +25%");
      }
      if (
        (cell.kind === "ramen" &&
          (nbKinds.includes("bakery") || nbKinds.includes("cafe"))) ||
        (cell.kind === "bakery" && nbKinds.includes("ramen"))
      ) {
        comboBonus += 0.25;
        comboTags.push("美食一条街 +25%");
      }
      if (
        (cell.kind === "boutique" &&
          (nbKinds.includes("cinema") || nbKinds.includes("cafe"))) ||
        (cell.kind === "cinema" && nbKinds.includes("boutique"))
      ) {
        comboBonus += 0.25;
        comboTags.push("潮流商圈 +25%");
      }

      // Island-specific building architectural trait bonus!
      const trait = getIslandBuildingTrait(islandId, cell.kind);
      if (trait.bonusPct > 0) {
        comboBonus += trait.bonusPct / 100;
        comboTags.push(trait.bonusTag);
      }

      // Fresh seafood supply from deep-sea fishing boosts dining shops!
      if (
        freshSupplyActive &&
        (cell.kind === "ramen" || cell.kind === "cafe" || cell.kind === "bakery")
      ) {
        comboBonus += 0.15;
        comboTags.push("鲜鱼直供 +15%");
      }
    }

    let weatherMult = 1.0;
    if (
      weather === "light_rain" &&
      (cell.kind === "bookstore" || cell.kind === "cinema")
    ) {
      weatherMult = 1.35;
      comboTags.push("雨天室内 +35%");
    } else if (
      weather === "sakura_feast" &&
      (cell.kind === "cafe" || cell.kind === "bakery" || cell.kind === "ramen")
    ) {
      weatherMult = 1.4;
      comboTags.push("美食节 +40%");
    } else if (
      weather === "payday_boom" &&
      (cell.kind === "boutique" || cell.kind === "cinema")
    ) {
      weatherMult = 1.4;
      comboTags.push("消费潮 +40%");
    }

    const pricingDef = PRICING_TIERS[cell.pricing] || PRICING_TIERS.standard;
    const staffCount = def.isShop ? Math.max(1, cell.staff) : 0;
    const capacity = def.isShop
      ? Math.round(
          def.baseCapacityPerStaff *
            staffCount *
            (1 + (cell.level - 1) * 0.35)
        )
      : 0;

    const appeal =
      def.isShop && connected
        ? (10 + def.visitorAttraction + cell.level * 4) *
          pricingDef.demandMult *
          (1 + comboBonus) *
          weatherMult
        : 0;

    const rent = Math.round(def.dailyRent * (1 + (cell.level - 1) * 0.55));
    const wages = def.isShop ? staffCount * 45 : 0;

    return {
      cell,
      unlocked,
      connected,
      comboBonus,
      comboTags,
      weatherMult,
      appeal,
      capacity,
      rent,
      wages,
    };
  });

  const repFactor = 0.7 + reputation / 115;
  const islandVisitorMult = islandId === "golden_harbor" ? 1.25 : 1.0;
  const totalVisitors = Math.max(
    12,
    Math.round(
      rawVisitors *
        repFactor *
        weatherDef.visitorMult *
        islandVisitorMult *
        (festivalActive ? 1.85 : 1.0)
    )
  );

  const totalAppeal = pre.reduce((s, p) => s + p.appeal, 0);
  // Each strolling visitor stops at ~2.2 shops
  const visitPool = Math.round(totalVisitors * 2.2);

  let totalExpectedRevenue = 0;
  let totalDailyCost = 0;

  const cells: CellAnalysis[] = pre.map((p) => {
    const { cell, unlocked, connected, comboBonus, comboTags, weatherMult, appeal, capacity, rent, wages } = p;
    totalDailyCost += rent + wages;

    if (!unlocked || !cell.kind || cell.level <= 0) {
      return {
        cellIndex: cell.cellIndex,
        unlocked,
        kind: null,
        level: 0,
        staff: 0,
        pricing: "standard",
        connectedToRoad: false,
        comboTags: [],
        comboBonusPct: 0,
        dailyRent: 0,
        dailyWages: 0,
        capacity: 0,
        projectedCustomers: 0,
        crowded: false,
        projectedRevenue: 0,
        projectedProfit: 0,
        mood: "景观",
      };
    }

    const def = TILES[cell.kind];
    if (!def.isShop) {
      return {
        cellIndex: cell.cellIndex,
        unlocked,
        kind: cell.kind,
        level: cell.level,
        staff: 0,
        pricing: "standard",
        connectedToRoad: connected,
        comboTags,
        comboBonusPct: 0,
        dailyRent: rent,
        dailyWages: 0,
        capacity: 0,
        projectedCustomers: 0,
        crowded: false,
        projectedRevenue: 0,
        projectedProfit: -rent,
        mood: "景观",
      };
    }

    if (!connected) {
      return {
        cellIndex: cell.cellIndex,
        unlocked,
        kind: cell.kind,
        level: cell.level,
        staff: cell.staff,
        pricing: cell.pricing,
        connectedToRoad: false,
        comboTags,
        comboBonusPct: Math.round(comboBonus * 100),
        dailyRent: rent,
        dailyWages: wages,
        capacity,
        projectedCustomers: 0,
        crowded: false,
        projectedRevenue: 0,
        projectedProfit: -(rent + wages),
        mood: "未通道路",
      };
    }

    const pricingDef = PRICING_TIERS[cell.pricing] || PRICING_TIERS.standard;
    const rawDemand =
      totalAppeal > 0 ? Math.round((visitPool * appeal) / totalAppeal) : 0;
    const crowded = rawDemand > capacity;
    const served = Math.min(capacity, Math.max(1, rawDemand));

    const levelMult = 1 + (cell.level - 1) * 0.28;
    const revenue = Math.round(
      served *
        def.baseTicket *
        levelMult *
        pricingDef.priceMult *
        (1 + comboBonus) *
        weatherMult
    );
    totalExpectedRevenue += revenue;

    let mood: CellAnalysis["mood"] = "正常";
    if (
      cell.pricing === "premium" &&
      weather !== "payday_boom" &&
      reputation < 82
    ) {
      mood = "偏贵";
    } else if (crowded) {
      mood = "排队拥挤";
    } else if (comboBonus >= 0.2) {
      mood = "旺铺";
    }

    return {
      cellIndex: cell.cellIndex,
      unlocked,
      kind: cell.kind,
      level: cell.level,
      staff: cell.staff,
      pricing: cell.pricing,
      connectedToRoad: true,
      comboTags,
      comboBonusPct: Math.round(comboBonus * 100),
      dailyRent: rent,
      dailyWages: wages,
      capacity,
      projectedCustomers: served,
      crowded,
      projectedRevenue: revenue,
      projectedProfit: revenue - rent - wages,
      mood,
    };
  });

  return {
    cells,
    roadNetworkIndices: Array.from(reachableRoads),
    totalVisitors,
    totalExpectedRevenue,
    totalDailyCost,
    totalExpectedProfit: totalExpectedRevenue - totalDailyCost,
    connectedShops,
    townRank,
  };
}

function calculateGridAssetValue(grid: CellState[], landTier: number): number {
  let assets = landTier * 4000;
  for (const c of grid) {
    if (!c.kind || c.level <= 0) continue;
    const base = TILES[c.kind].buildCost;
    for (let lv = 1; lv <= c.level; lv++) {
      assets += Math.round(base * Math.pow(1.45, lv - 1) * 0.85);
    }
    if (c.kind === "monument") assets += 4500;
  }
  return assets;
}

function calculateNetWorth(
  grid: CellState[],
  landTier: number,
  cash: number,
  islands?: Partial<Record<IslandId, IslandState>>,
  activeIsland: IslandId = "sunlit_main"
): number {
  if (!islands) {
    return Math.round(cash + calculateGridAssetValue(grid, landTier));
  }
  let assets = 0;
  for (const id of ISLAND_ORDER) {
    if (id === activeIsland) {
      assets += calculateGridAssetValue(grid, landTier);
    } else if (islands[id]) {
      assets += calculateGridAssetValue(islands[id]!.grid, islands[id]!.landTier) + 3000;
    }
  }
  return Math.round(cash + assets);
}

function parseTownIslands(town: ReturnType<typeof getTownRow>): {
  activeIsland: IslandId;
  islands: Partial<Record<IslandId, IslandState>>;
} {
  const activeIsland: IslandId =
    town.active_island && ISLANDS[town.active_island as IslandId]
      ? (town.active_island as IslandId)
      : "sunlit_main";
  const curGrid = JSON.parse(town.grid_json) as CellState[];
  let islands: Partial<Record<IslandId, IslandState>> = {};
  if (town.islands_json) {
    try {
      islands = JSON.parse(town.islands_json) as Partial<Record<IslandId, IslandState>>;
    } catch {
      islands = {};
    }
  }
  if (!islands.sunlit_main) {
    islands.sunlit_main = {
      id: "sunlit_main",
      name: town.name || ISLANDS.sunlit_main.name,
      landTier: activeIsland === "sunlit_main" ? town.land_tier : 0,
      grid:
        activeIsland === "sunlit_main"
          ? curGrid
          : createIslandStarterGrid("sunlit_main"),
    };
  }
  islands[activeIsland] = {
    id: activeIsland,
    name: islands[activeIsland]?.name || town.name || ISLANDS[activeIsland].name,
    landTier: town.land_tier,
    grid: curGrid,
  };
  return { activeIsland, islands };
}

function getTownRow(db: ReturnType<typeof getDb>, userId: string) {
  const town = db
    .prepare("SELECT * FROM towns WHERE user_id = ?")
    .get(userId) as
    | {
        id: string;
        user_id: string;
        name: string;
        day: number;
        cash: number;
        reputation: number;
        weather: WeatherId;
        land_tier: number;
        festival_active: number;
        monument_unlocked: number;
        grid_json: string;
        completed_milestones_json: string;
        unlocked_themes_json: string;
        active_event_json: string | null;
        last_report_json: string | null;
        net_worth: number;
        active_island?: string | null;
        islands_json?: string | null;
        motto?: string | null;
        liked_towns_json?: string | null;
        fishing_json?: string | null;
      }
    | undefined;
  if (!town) throw new Error("未找到商店街存档");
  return town;
}

function parseFishingState(raw?: string | null): FishingState {
  if (!raw) return createDefaultFishingState();
  try {
    const parsed = JSON.parse(raw) as Partial<FishingState>;
    return {
      ...createDefaultFishingState(),
      ...parsed,
      discoveredSpecies: Array.isArray(parsed.discoveredSpecies)
        ? parsed.discoveredSpecies
        : [],
    };
  } catch {
    return createDefaultFishingState();
  }
}

function evaluateMilestones(
  db: ReturnType<typeof getDb>,
  townId: string,
  state: {
    day: number;
    landTier: number;
    lastProfit: number;
    grid: CellState[];
    connectedShops: number;
    completedIds: string[];
  }
) {
  const done = new Set(state.completedIds);
  const newlyCompleted: { id: string; title: string; rewardCash: number }[] = [];
  let totalReward = 0;

  const hasTwoStaff = state.grid.some((c) => c.kind && TILES[c.kind].isShop && c.staff >= 2);

  const checks: Record<string, boolean> = {
    ms_shops_5: state.connectedShops >= 5,
    ms_staff_hire: hasTwoStaff,
    ms_day_2: state.day >= 2,
    ms_expand_1: state.landTier >= 1,
    ms_profit_2500: state.lastProfit >= 2500,
  };

  const now = new Date().toISOString();
  for (const m of MILESTONES) {
    if (!done.has(m.id) && checks[m.id]) {
      done.add(m.id);
      newlyCompleted.push(m);
      totalReward += m.rewardCash;
      db.prepare(
        "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'milestone', ?, ?, ?)"
      ).run(
        `log_${crypto.randomBytes(6).toString("hex")}`,
        townId,
        state.day,
        `达成目标「${m.title}」，发放奖金 +¥${m.rewardCash}`,
        m.rewardCash,
        now
      );
    }
  }

  if (newlyCompleted.length > 0) {
    db.prepare(
      "UPDATE towns SET completed_milestones_json = ? WHERE id = ?"
    ).run(JSON.stringify(Array.from(done)), townId);
  }
  return { newlyCompleted, totalReward };
}

export function getFullGameSnapshot(userId: string) {
  const db = getDb();
  const user = db
    .prepare(
      "SELECT id, username, email, role, credits, active_theme FROM users WHERE id = ?"
    )
    .get(userId) as {
    id: string;
    username: string;
    email: string;
    role: "player" | "admin";
    credits: number;
    active_theme: TownThemeId;
  };
  if (!user) throw new Error("用户不存在");

  const town = getTownRow(db, userId);
  const { activeIsland, islands } = parseTownIslands(town);
  const fishing = parseFishingState(town.fishing_json);
  const freshSupplyActive = fishing.freshSupplyUntilDay >= town.day;
  const grid = islands[activeIsland]!.grid;
  const analysis = computeTownAnalysis({
    grid,
    landTier: town.land_tier,
    weather: town.weather,
    reputation: town.reputation,
    festivalActive: Boolean(town.festival_active),
    netWorth: town.net_worth,
    islandId: activeIsland,
    freshSupplyActive,
  });

  const islandSummaries = ISLAND_ORDER.map((id) => {
    const st = islands[id];
    const prevId = getPreviousIslandId(id);
    const prevCleared = prevId ? getIslandClearProgress(islands[prevId]).cleared : true;
    const prevName = prevId ? islands[prevId]?.name || ISLANDS[prevId].name : null;

    if (!st) {
      return {
        id,
        name: ISLANDS[id].name,
        unlocked: false,
        landTier: 0,
        shopCount: 0,
        buildingCount: 0,
        cleared: false,
        canUnlock: prevCleared,
        prereqIslandName: prevName,
        projectedProfit: 0,
        grid: [],
      };
    }
    const islAnalysis =
      id === activeIsland
        ? analysis
        : computeTownAnalysis({
            grid: st.grid,
            landTier: st.landTier,
            weather: town.weather,
            reputation: town.reputation,
            festivalActive: Boolean(town.festival_active),
            netWorth: town.net_worth,
            islandId: id,
            freshSupplyActive,
          });
    const clearProg = getIslandClearProgress(st);
    return {
      id,
      name: st.name || ISLANDS[id].name,
      unlocked: true,
      landTier: st.landTier,
      shopCount: islAnalysis.connectedShops,
      buildingCount: clearProg.buildingCount,
      cleared: clearProg.cleared,
      canUnlock: false,
      prereqIslandName: prevName,
      projectedProfit: islAnalysis.totalExpectedProfit,
      grid: st.grid,
    };
  });

  const likedTownsToday = town.liked_towns_json
    ? (JSON.parse(town.liked_towns_json) as string[])
    : [];

  const packages = db
    .prepare(
      "SELECT * FROM credit_packages WHERE active = 1 ORDER BY price_cents ASC"
    )
    .all();

  const recentLogs = db
    .prepare(
      "SELECT * FROM action_logs WHERE town_id = ? ORDER BY created_at DESC LIMIT 20"
    )
    .all(town.id);

  const creditLedger = db
    .prepare(
      "SELECT * FROM credit_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 20"
    )
    .all(user.id);

  const orders = db
    .prepare(
      "SELECT o.*, p.name as package_name FROM orders o LEFT JOIN credit_packages p ON o.package_id = p.id WHERE o.user_id = ? ORDER BY o.created_at DESC LIMIT 15"
    )
    .all(user.id);

  const leaderboard = db
    .prepare(
      `SELECT t.name as town_name, u.username, t.day, t.reputation, t.net_worth, t.land_tier
       FROM towns t
       JOIN users u ON u.id = t.user_id
       ORDER BY t.net_worth DESC
       LIMIT 15`
    )
    .all();

  return {
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      credits: user.credits,
      activeTheme: user.active_theme,
    },
    town: {
      id: town.id,
      name: islands[activeIsland]?.name || town.name,
      motto: town.motto || "海风晴空，好店常开！",
      activeIsland,
      islands: islandSummaries,
      fishing,
      likedTownsToday,
      day: town.day,
      cash: Math.round(town.cash),
      reputation: town.reputation,
      weather: town.weather,
      landTier: town.land_tier,
      festivalActive: Boolean(town.festival_active),
      monumentUnlocked: Boolean(town.monument_unlocked),
      completedMilestones: JSON.parse(
        town.completed_milestones_json
      ) as string[],
      unlockedThemes: JSON.parse(town.unlocked_themes_json) as TownThemeId[],
      activeEvent: town.active_event_json
        ? (JSON.parse(town.active_event_json) as TownEvent)
        : null,
      lastReport: town.last_report_json
        ? JSON.parse(town.last_report_json)
        : null,
      netWorth: Math.round(town.net_worth),
      grid,
      analysis,
    },
    packages,
    recentLogs,
    creditLedger,
    orders,
    leaderboard,
  };
}

export function buildOrUpgradeCell(params: {
  userId: string;
  cellIndex: number;
  kind: TileKind;
}) {
  return withTransaction((db) => {
    const town = getTownRow(db, params.userId);
    if (params.cellIndex < 0 || params.cellIndex >= GRID_SIZE * GRID_SIZE) {
      throw new Error("无效的地块坐标");
    }
    if (!isCellUnlocked(params.cellIndex, town.land_tier)) {
      throw new Error("该地块尚未解锁，请先扩建土地");
    }
    if (params.kind === "station") {
      throw new Error("巴士站为固定入口建筑");
    }
    if (params.kind === "monument" && !town.monument_unlocked) {
      throw new Error("请先在点券商城解锁「晴空钟楼地标」");
    }

    const def = TILES[params.kind];
    if (!def) throw new Error("未知建筑类型");

    const grid = JSON.parse(town.grid_json) as CellState[];
    const cell = grid[params.cellIndex];
    let cost = 0;
    let label = "";

    if (!cell.kind) {
      if (params.kind === "monument" && grid.some((c) => c.kind === "monument")) {
        throw new Error("整条商店街最多建造 1 座晴空钟楼地标");
      }
      cost = def.buildCost;
      if (town.cash < cost) {
        throw new Error(`资金不足，建造「${def.name}」需要 ¥${cost}`);
      }
      grid[params.cellIndex] = {
        cellIndex: params.cellIndex,
        kind: params.kind,
        level: 1,
        staff: def.isShop ? 1 : 0,
        pricing: "standard",
      };
      label = `新建「${def.name}」`;
    } else if (cell.kind === params.kind) {
      if (cell.level >= def.maxLevel) {
        throw new Error(`「${def.name}」已达最高等级 Lv.${def.maxLevel}`);
      }
      cost = Math.round(def.buildCost * Math.pow(1.45, cell.level));
      if (town.cash < cost) {
        throw new Error(`资金不足，升级「${def.name}」需要 ¥${cost}`);
      }
      grid[params.cellIndex] = { ...cell, level: cell.level + 1 };
      label = `扩建升级「${def.name}」至 Lv.${cell.level + 1}`;
    } else {
      throw new Error("该地块已有建筑，请先拆除");
    }

    const { activeIsland, islands } = parseTownIslands(town);
    const analysis = computeTownAnalysis({
      grid,
      landTier: town.land_tier,
      weather: town.weather,
      reputation: town.reputation,
      festivalActive: Boolean(town.festival_active),
      netWorth: town.net_worth,
      islandId: activeIsland,
    });

    const ms = evaluateMilestones(db, town.id, {
      day: town.day,
      landTier: town.land_tier,
      lastProfit: 0,
      grid,
      connectedShops: analysis.connectedShops,
      completedIds: JSON.parse(town.completed_milestones_json),
    });

    const newCash = town.cash - cost + ms.totalReward;
    const newRep = Math.min(100, town.reputation + (params.kind === "park" ? 2 : 0));
    const now = new Date().toISOString();
    islands[activeIsland] = { ...islands[activeIsland]!, grid, landTier: town.land_tier };

    db.prepare(
      "UPDATE towns SET grid_json = ?, islands_json = ?, cash = ?, reputation = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      JSON.stringify(grid),
      JSON.stringify(islands),
      newCash,
      newRep,
      calculateNetWorth(grid, town.land_tier, newCash, islands, activeIsland),
      now,
      town.id
    );

    if (cost > 0) {
      db.prepare(
        "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'build', ?, ?, ?)"
      ).run(
        `log_${crypto.randomBytes(6).toString("hex")}`,
        town.id,
        town.day,
        label,
        -cost,
        now
      );
    }

    return { newlyCompleted: ms.newlyCompleted };
  });
}

export function demolishCell(userId: string, cellIndex: number) {
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const grid = JSON.parse(town.grid_json) as CellState[];
    const cell = grid[cellIndex];
    if (!cell || !cell.kind) throw new Error("该地块为空");
    if (cell.kind === "station") throw new Error("巴士站不可拆除");

    const def = TILES[cell.kind];
    const refund = getDemolishRefund(cell.kind, cell.level);
    grid[cellIndex] = {
      cellIndex,
      kind: null,
      level: 0,
      staff: 0,
      pricing: "standard",
    };

    const newCash = town.cash + refund;
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE towns SET grid_json = ?, cash = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      JSON.stringify(grid),
      newCash,
      calculateNetWorth(grid, town.land_tier, newCash),
      now,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'demolish', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `拆除 ${def.name}，自动返还金币 +¥${refund}`,
      refund,
      now
    );
    return { refund, kind: def.kind, name: def.name };
  });
}

export function moveOrSwapCell(
  userId: string,
  fromIndex: number,
  toIndex: number
) {
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    if (
      !Number.isInteger(fromIndex) ||
      !Number.isInteger(toIndex) ||
      fromIndex < 0 ||
      fromIndex >= GRID_SIZE * GRID_SIZE ||
      toIndex < 0 ||
      toIndex >= GRID_SIZE * GRID_SIZE
    ) {
      throw new Error("无效的地块坐标");
    }
    if (fromIndex === toIndex) {
      return { moved: false, swapped: false };
    }
    if (
      !isCellUnlocked(fromIndex, town.land_tier) ||
      !isCellUnlocked(toIndex, town.land_tier)
    ) {
      throw new Error("目标区域尚未扩建开放");
    }

    const grid = JSON.parse(town.grid_json) as CellState[];
    const src = grid[fromIndex];
    const dst = grid[toIndex];
    if (!src || !src.kind) throw new Error("起始地块为空，无法移动");

    const swapped = Boolean(dst?.kind);
    grid[toIndex] = { ...src, cellIndex: toIndex };
    grid[fromIndex] = swapped
      ? { ...dst, cellIndex: fromIndex }
      : {
          cellIndex: fromIndex,
          kind: null,
          level: 0,
          staff: 0,
          pricing: "standard",
        };

    const now = new Date().toISOString();
    db.prepare(
      "UPDATE towns SET grid_json = ?, updated_at = ? WHERE id = ?"
    ).run(JSON.stringify(grid), now, town.id);

    return {
      moved: true,
      swapped,
      fromIndex,
      toIndex,
      movedName: TILES[src.kind].shortName,
    };
  });
}

export function collectLiveSales(userId: string, amount: number) {
  const clean = Math.min(5000, Math.max(0, Math.round(amount)));
  if (clean <= 0) return { credited: 0 };
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const grid = JSON.parse(town.grid_json) as CellState[];
    const newCash = town.cash + clean;
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE towns SET cash = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      calculateNetWorth(grid, town.land_tier, newCash),
      now,
      town.id
    );
    return { credited: clean, cash: newCash };
  });
}

export function hireStaff(userId: string, cellIndex: number) {
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const grid = JSON.parse(town.grid_json) as CellState[];
    const cell = grid[cellIndex];
    if (!cell || !cell.kind || !TILES[cell.kind].isShop) {
      throw new Error("只能为营业店铺雇佣店员");
    }
    if (cell.staff >= 3) throw new Error("该店铺已满编 3 名店员");

    const hireCost = 350 * cell.staff;
    if (town.cash < hireCost) {
      throw new Error(`资金不足，招募店员需要培训费 ¥${hireCost}`);
    }

    grid[cellIndex] = { ...cell, staff: cell.staff + 1 };
    const analysis = computeTownAnalysis({
      grid,
      landTier: town.land_tier,
      weather: town.weather,
      reputation: town.reputation,
      festivalActive: Boolean(town.festival_active),
      netWorth: town.net_worth,
    });
    const ms = evaluateMilestones(db, town.id, {
      day: town.day,
      landTier: town.land_tier,
      lastProfit: 0,
      grid,
      connectedShops: analysis.connectedShops,
      completedIds: JSON.parse(town.completed_milestones_json),
    });

    const newCash = town.cash - hireCost + ms.totalReward;
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE towns SET grid_json = ?, cash = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      JSON.stringify(grid),
      newCash,
      calculateNetWorth(grid, town.land_tier, newCash),
      now,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'staff', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `为「${TILES[cell.kind].name}」招募第 ${cell.staff + 1} 名店员`,
      -hireCost,
      now
    );

    return { newlyCompleted: ms.newlyCompleted };
  });
}

export function setCellPricing(
  userId: string,
  cellIndex: number,
  pricing: PricingTier
) {
  if (!PRICING_TIERS[pricing]) throw new Error("无效定价档位");
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const grid = JSON.parse(town.grid_json) as CellState[];
    const cell = grid[cellIndex];
    if (!cell || !cell.kind || !TILES[cell.kind].isShop) {
      throw new Error("该地块不是营业店铺");
    }
    grid[cellIndex] = { ...cell, pricing };
    db.prepare(
      "UPDATE towns SET grid_json = ?, updated_at = ? WHERE id = ?"
    ).run(JSON.stringify(grid), new Date().toISOString(), town.id);
  });
}

export function expandLand(userId: string, useCredits = false) {
  const dbCheck = getDb();
  const townCheck = getTownRow(dbCheck, userId);
  const nextTier = townCheck.land_tier + 1;
  if (nextTier >= LAND_TIERS.length) {
    throw new Error("商店街已扩建至最大 10×10 全岛规模！");
  }
  const tierSpec = LAND_TIERS[nextTier];

  if (useCredits) {
    spendUserCredits({
      userId,
      amount: tierSpec.costCredits,
      reasonCode: "fast_expand",
      description: `使用特许证扩建至 ${tierSpec.name}`,
    });
  }

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const grid = JSON.parse(town.grid_json) as CellState[];
    let cashCost = 0;
    if (!useCredits) {
      cashCost = tierSpec.costCash;
      if (town.cash < cashCost) {
        throw new Error(`资金不足，扩建至 ${tierSpec.name} 需要 ¥${cashCost}`);
      }
    }

    const { activeIsland, islands } = parseTownIslands(town);
    const analysis = computeTownAnalysis({
      grid,
      landTier: nextTier,
      weather: town.weather,
      reputation: town.reputation,
      festivalActive: Boolean(town.festival_active),
      netWorth: town.net_worth,
      islandId: activeIsland,
    });
    const ms = evaluateMilestones(db, town.id, {
      day: town.day,
      landTier: nextTier,
      lastProfit: 0,
      grid,
      connectedShops: analysis.connectedShops,
      completedIds: JSON.parse(town.completed_milestones_json),
    });

    const newCash = town.cash - cashCost + ms.totalReward;
    const now = new Date().toISOString();
    islands[activeIsland] = { ...islands[activeIsland]!, grid, landTier: nextTier };
    db.prepare(
      "UPDATE towns SET land_tier = ?, islands_json = ?, cash = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      nextTier,
      JSON.stringify(islands),
      newCash,
      calculateNetWorth(grid, nextTier, newCash, islands, activeIsland),
      now,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'expand', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `扩建土地至 ${tierSpec.name}（共 ${tierSpec.tiles} 块地）`,
      -cashCost,
      now
    );

    return { nextTier, newlyCompleted: ms.newlyCompleted };
  });
}

function rollNextWeather(nextDay: number): WeatherId {
  const order: WeatherId[] = [
    "sunny",
    "weekend_fair",
    "sakura_feast",
    "light_rain",
    "payday_boom",
  ];
  if (nextDay <= 5) return order[(nextDay - 1) % order.length];
  return order[Math.floor(Math.random() * order.length)];
}

function rollTownEvent(day: number): TownEvent | null {
  if (day % 3 !== 0 && Math.random() > 0.3) return null;
  const events: TownEvent[] = [
    {
      id: "magazine_feature",
      title: "城市生活杂志专访邀约",
      description:
        "一家人气杂志想把你的晴空商店街印在周末封面，需要配合布置一笔 ¥500 街景花艺。",
      choices: [
        {
          id: "accept",
          label: "布置花艺上封面（-¥500 / 口碑 +6）",
          summary: "知名度飙升，之后每天来逛街的游客更多",
        },
        {
          id: "pass",
          label: "婉拒花艺费，自然口碑发酵（口碑 +1）",
          summary: "省下现金留作扩地资金",
        },
      ],
    },
    {
      id: "weekend_band",
      title: "独立乐队申请街头驻唱",
      description:
        "一支口碑很棒的木吉他乐队想在樱花公园旁开一场小型落日音乐会。",
      choices: [
        {
          id: "host",
          label: "出资 ¥400 举办免费音乐会（-¥400 / 口碑 +5）",
          summary: "氛围感拉满，行人满意度大幅上涨",
        },
        {
          id: "ticket",
          label: "合作售票分成（+¥850 / 口碑 -2）",
          summary: "立刻收获一笔可观现金",
        },
      ],
    },
    {
      id: "supplier_bulk",
      title: "烘焙与咖啡原料产地直供",
      description:
        "合作农场送来一批当季鲜豆与面粉，可选择低价囤货赚差价或升级出品品质。",
      choices: [
        {
          id: "quality",
          label: "升级手工现磨品质（-¥450 / 口碑 +5）",
          summary: "店铺好评度持续攀升",
        },
        {
          id: "margin",
          label: "压低进货成本（+¥700）",
          summary: "稳稳落袋一笔运营现金",
        },
      ],
    },
  ];
  return events[Math.floor(Math.random() * events.length)];
}

export function resolveTownEvent(userId: string, choiceId: string) {
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    if (!town.active_event_json) throw new Error("当前没有待处理事件");
    const ev = JSON.parse(town.active_event_json) as TownEvent;
    let deltaCash = 0;
    let deltaRep = 0;
    let text = "";

    if (ev.id === "magazine_feature") {
      if (choiceId === "accept") {
        deltaCash = -500;
        deltaRep = 6;
        text = "商店街登上周末杂志封面，口碑 +6！";
      } else {
        deltaRep = 1;
        text = "婉拒布置费，保持稳健现金流。";
      }
    } else if (ev.id === "weekend_band") {
      if (choiceId === "host") {
        deltaCash = -400;
        deltaRep = 5;
        text = "落日音乐会人气爆棚，口碑 +5！";
      } else {
        deltaCash = 850;
        deltaRep = -2;
        text = "合作演出售票分成进账 +¥850。";
      }
    } else if (ev.id === "supplier_bulk") {
      if (choiceId === "quality") {
        deltaCash = -450;
        deltaRep = 5;
        text = "食材品质升级，顾客赞不绝口，口碑 +5！";
      } else {
        deltaCash = 700;
        text = "直供采购节流增收 +¥700。";
      }
    }

    const grid = JSON.parse(town.grid_json) as CellState[];
    const newCash = town.cash + deltaCash;
    const newRep = Math.max(10, Math.min(100, town.reputation + deltaRep));
    const now = new Date().toISOString();

    db.prepare(
      "UPDATE towns SET cash = ?, reputation = ?, active_event_json = NULL, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      newRep,
      calculateNetWorth(grid, town.land_tier, newCash),
      now,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'event', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `[${ev.title}] ${text}`,
      deltaCash,
      now
    );

    return { text };
  });
}

export function settleBusinessDay(userId: string) {
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    if (town.active_event_json) {
      throw new Error("请先处理街区事件，再结算今日营业");
    }

    const { activeIsland, islands } = parseTownIslands(town);
    const grid = JSON.parse(town.grid_json) as CellState[];
    const analysis = computeTownAnalysis({
      grid,
      landTier: town.land_tier,
      weather: town.weather,
      reputation: town.reputation,
      festivalActive: Boolean(town.festival_active),
      netWorth: town.net_worth,
      islandId: activeIsland,
    });

    let totalRevenue = 0;
    let totalCost = analysis.totalDailyCost;
    let repDelta = 0;
    const shopEarnings: {
      cellIndex: number;
      name: string;
      revenue: number;
      mood: string;
    }[] = [];

    for (const c of analysis.cells) {
      if (!c.kind) continue;
      if (c.kind === "park" || c.kind === "monument") {
        repDelta += 1;
        continue;
      }
      if (!TILES[c.kind].isShop || !c.connectedToRoad) continue;
      const actualRev = Math.round(
        c.projectedRevenue * (0.95 + Math.random() * 0.11)
      );
      totalRevenue += actualRev;
      shopEarnings.push({
        cellIndex: c.cellIndex,
        name: TILES[c.kind].shortName,
        revenue: actualRev,
        mood: c.mood,
      });

      if (c.pricing === "budget") repDelta += 1;
      else if (c.mood === "偏贵" || c.crowded) repDelta -= 1;
    }

    // Other unlocked islands passively earn revenue & pay rent every day!
    let otherIslandsVisitors = 0;
    for (const id of ISLAND_ORDER) {
      if (id === activeIsland || !islands[id]) continue;
      const other = islands[id]!;
      const oa = computeTownAnalysis({
        grid: other.grid,
        landTier: other.landTier,
        weather: town.weather,
        reputation: town.reputation,
        festivalActive: Boolean(town.festival_active),
        netWorth: town.net_worth,
        islandId: id,
      });
      totalRevenue += oa.totalExpectedRevenue;
      totalCost += oa.totalDailyCost;
      otherIslandsVisitors += oa.totalVisitors;
    }

    repDelta = Math.max(-4, Math.min(5, repDelta));
    const netProfit = totalRevenue - totalCost;
    const nextDay = town.day + 1;
    const nextWeather = rollNextWeather(nextDay);
    const nextRep = Math.max(10, Math.min(100, town.reputation + repDelta));
    const nextEvent = rollTownEvent(nextDay);

    const ms = evaluateMilestones(db, town.id, {
      day: nextDay,
      landTier: town.land_tier,
      lastProfit: netProfit,
      grid,
      connectedShops: analysis.connectedShops,
      completedIds: JSON.parse(town.completed_milestones_json),
    });

    const newCash = town.cash + netProfit + ms.totalReward;
    const now = new Date().toISOString();
    const allVisitors = analysis.totalVisitors + otherIslandsVisitors;
    const report = {
      day: town.day,
      weatherName: WEATHERS[town.weather].name,
      totalVisitors: allVisitors,
      totalRevenue,
      totalCost,
      netProfit,
      repDelta,
      shopEarnings,
      newlyCompleted: ms.newlyCompleted,
    };

    db.prepare(
      `UPDATE towns
       SET day = ?, cash = ?, reputation = ?, weather = ?, festival_active = 0,
           active_event_json = ?, last_report_json = ?, liked_towns_json = '[]',
           net_worth = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      nextDay,
      newCash,
      nextRep,
      nextWeather,
      nextEvent ? JSON.stringify(nextEvent) : null,
      JSON.stringify(report),
      calculateNetWorth(grid, town.land_tier, newCash, islands, activeIsland),
      now,
      town.id
    );

    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'day', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `第 ${town.day} 天结算（群岛共 ${allVisitors} 位游客）：营收 +¥${totalRevenue}，成本 -¥${totalCost}，净赚 ${netProfit >= 0 ? `+¥${netProfit}` : `-¥${Math.abs(netProfit)}`}`,
      netProfit,
      now
    );

    // Grant free daily gameplay festival tokens (zero recharge required!)
    const dailyTokens = 2 + ms.newlyCompleted.length * 8;
    db.prepare("UPDATE users SET credits = credits + ? WHERE id = ?").run(
      dailyTokens,
      userId
    );

    return { report, nextEvent };
  });
}

export function requestEmergencyLoan(userId: string) {
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    if (town.cash >= 500) {
      throw new Error("仅当现金低于 ¥500 时可申请街区扶持贷款");
    }
    const grid = JSON.parse(town.grid_json) as CellState[];
    const newCash = town.cash + 2000;
    const newRep = Math.max(10, town.reputation - 4);
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE towns SET cash = ?, reputation = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      newRep,
      calculateNetWorth(grid, town.land_tier, newCash),
      now,
      town.id
    );
    return { loanAmount: 2000 };
  });
}

// ==========================================
// Credits Pay-As-You-Go Services
// ==========================================

export function launchFireworksFestival(userId: string) {
  const dbCheck = getDb();
  const tCheck = getTownRow(dbCheck, userId);
  if (tCheck.festival_active) {
    throw new Error("今日已开启晴空烟花祭，尽情迎接双倍客流吧！");
  }

  const newBalance = spendUserCredits({
    userId,
    amount: CREDIT_SERVICES.festival_fireworks.costCredits,
    reasonCode: "festival_fireworks",
    description: "举办晴空烟花祭庆典（全街游客×1.85）",
  });

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    db.prepare(
      "UPDATE towns SET festival_active = 1, updated_at = ? WHERE id = ?"
    ).run(new Date().toISOString(), town.id);
    return { newBalance };
  });
}

export function unlockMonumentLandmark(userId: string) {
  const dbCheck = getDb();
  const tCheck = getTownRow(dbCheck, userId);
  if (tCheck.monument_unlocked) {
    throw new Error("你已经解锁「晴空钟楼地标」，直接在底部建筑栏即可免费摆放！");
  }

  const newBalance = spendUserCredits({
    userId,
    amount: CREDIT_SERVICES.unlock_monument.costCredits,
    reasonCode: "unlock_monument",
    description: "永久解锁「晴空钟楼地标」",
  });

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    db.prepare(
      "UPDATE towns SET monument_unlocked = 1, updated_at = ? WHERE id = ?"
    ).run(new Date().toISOString(), town.id);
    return { newBalance };
  });
}

export function unlockOrEquipTownTheme(userId: string, themeId: TownThemeId) {
  if (!TOWN_THEMES[themeId]) throw new Error("未知天色主题");

  const dbCheck = getDb();
  const town = getTownRow(dbCheck, userId);
  const unlocked = JSON.parse(town.unlocked_themes_json) as TownThemeId[];

  let newBalance: number | null = null;
  if (!unlocked.includes(themeId)) {
    newBalance = spendUserCredits({
      userId,
      amount: CREDIT_SERVICES.unlock_theme.costCredits,
      reasonCode: "unlock_theme",
      description: `永久解锁天色主题「${TOWN_THEMES[themeId].name}」`,
    });
    unlocked.push(themeId);
  }

  return withTransaction((db) => {
    db.prepare(
      "UPDATE towns SET unlocked_themes_json = ? WHERE id = ?"
    ).run(JSON.stringify(unlocked), town.id);
    db.prepare("UPDATE users SET active_theme = ? WHERE id = ?").run(
      themeId,
      userId
    );
    const u = db
      .prepare("SELECT credits FROM users WHERE id = ?")
      .get(userId) as { credits: number };
    return { newBalance: newBalance ?? u.credits, activeTheme: themeId };
  });
}

// ==========================================
// Multi-Island Archipelago & Interactive Features
// ==========================================

export function unlockIsland(
  userId: string,
  islandId: IslandId,
  useCredits = false
) {
  const spec = ISLANDS[islandId];
  if (!spec) throw new Error("未知岛屿");

  const dbCheck = getDb();
  const townCheck = getTownRow(dbCheck, userId);
  const { islands: checkIslands } = parseTownIslands(townCheck);
  if (checkIslands[islandId]) {
    throw new Error(`「${spec.name}」已经开发开放，直接登岛即可`);
  }

  // Sequential archipelago clearing rule: previous island must be fully cleared first!
  const prevId = getPreviousIslandId(islandId);
  if (prevId) {
    const prog = getIslandClearProgress(checkIslands[prevId]);
    if (!prog.cleared) {
      const prevName = checkIslands[prevId]?.name || ISLANDS[prevId].name;
      throw new Error(
        `请先打通上一座岛屿「${prevName}」（需扩建满 10×10 且建成 ≥ ${prog.requiredBuildings} 座建筑，当前 ${prog.landTier === 2 ? "10×10 已满" : "未扩满"} · 建筑 ${prog.buildingCount}/${prog.requiredBuildings}）`
      );
    }
  }

  if (useCredits && spec.unlockCredits > 0) {
    spendUserCredits({
      userId,
      amount: spec.unlockCredits,
      reasonCode: "unlock_island",
      description: `使用庆典券开辟新岛「${spec.name}」`,
    });
  }

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const { activeIsland, islands } = parseTownIslands(town);

    let cashCost = 0;
    if (!useCredits) {
      cashCost = spec.unlockCash;
      if (town.cash < cashCost) {
        throw new Error(`资金不足，开辟「${spec.name}」需要 ¥${cashCost}`);
      }
    }

    const newGrid = createIslandStarterGrid(islandId);
    islands[islandId] = {
      id: islandId,
      name: spec.name,
      landTier: 0,
      grid: newGrid,
    };

    const unlockedThemes = JSON.parse(town.unlocked_themes_json) as TownThemeId[];
    if (!unlockedThemes.includes(spec.defaultTheme)) {
      unlockedThemes.push(spec.defaultTheme);
    }

    const newCash = town.cash - cashCost;
    const now = new Date().toISOString();
    const nextNetWorth = calculateNetWorth(
      newGrid,
      0,
      newCash,
      islands,
      islandId
    );

    db.prepare(
      `UPDATE towns
       SET active_island = ?, islands_json = ?, grid_json = ?, land_tier = 0,
           cash = ?, unlocked_themes_json = ?, net_worth = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      islandId,
      JSON.stringify(islands),
      JSON.stringify(newGrid),
      newCash,
      JSON.stringify(unlockedThemes),
      nextNetWorth,
      now,
      town.id
    );
    db.prepare("UPDATE users SET active_theme = ? WHERE id = ?").run(
      spec.defaultTheme,
      userId
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'island', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `开辟全新海岛「${spec.name}」并顺利启航登岛！`,
      -cashCost,
      now
    );

    return { unlockedIsland: islandId, prevIsland: activeIsland };
  });
}

export function switchIsland(userId: string, islandId: IslandId) {
  const spec = ISLANDS[islandId];
  if (!spec) throw new Error("未知岛屿");

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const { islands } = parseTownIslands(town);
    const target = islands[islandId];
    if (!target) {
      throw new Error(`「${spec.name}」尚未开发，请先解锁开岛`);
    }
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE towns
       SET active_island = ?, islands_json = ?, grid_json = ?, land_tier = ?,
           net_worth = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      islandId,
      JSON.stringify(islands),
      JSON.stringify(target.grid),
      target.landTier,
      calculateNetWorth(target.grid, target.landTier, town.cash, islands, islandId),
      now,
      town.id
    );
    db.prepare("UPDATE users SET active_theme = ? WHERE id = ?").run(
      spec.defaultTheme,
      userId
    );
    return { activeIsland: islandId, name: target.name };
  });
}

export function claimInteractReward(
  userId: string,
  params: {
    kind: string;
    cashDelta: number;
    repDelta: number;
    creditDelta: number;
    label: string;
  }
) {
  const safeCash = Math.min(1200, Math.max(0, Math.round(params.cashDelta)));
  const safeRep = Math.min(3, Math.max(0, Math.round(params.repDelta)));
  const safeCredits = Math.min(3, Math.max(0, Math.round(params.creditDelta)));

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const { activeIsland, islands } = parseTownIslands(town);
    const grid = islands[activeIsland]!.grid;
    const newCash = town.cash + safeCash;
    const newRep = Math.min(100, town.reputation + safeRep);
    const now = new Date().toISOString();

    db.prepare(
      "UPDATE towns SET cash = ?, reputation = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      newRep,
      calculateNetWorth(grid, town.land_tier, newCash, islands, activeIsland),
      now,
      town.id
    );
    if (safeCredits > 0) {
      db.prepare("UPDATE users SET credits = credits + ? WHERE id = ?").run(
        safeCredits,
        userId
      );
    }
    if (safeCash >= 150 || safeCredits > 0) {
      db.prepare(
        "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'interact', ?, ?, ?)"
      ).run(
        `log_${crypto.randomBytes(6).toString("hex")}`,
        town.id,
        town.day,
        params.label || `街区互动奖励（${params.kind}）`,
        safeCash,
        now
      );
    }
    return {
      cashDelta: safeCash,
      repDelta: safeRep,
      creditDelta: safeCredits,
    };
  });
}

export function updateTownProfile(userId: string, name: string, motto: string) {
  const cleanName = name.trim().slice(0, 14);
  const cleanMotto = motto.trim().slice(0, 24);
  if (!cleanName) throw new Error("岛屿名称不能为空");

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const { activeIsland, islands } = parseTownIslands(town);
    islands[activeIsland] = {
      ...islands[activeIsland]!,
      name: cleanName,
    };
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE towns SET name = ?, motto = ?, islands_json = ?, updated_at = ? WHERE id = ?"
    ).run(
      activeIsland === "sunlit_main" ? cleanName : town.name,
      cleanMotto || "海风晴空，好店常开！",
      JSON.stringify(islands),
      now,
      town.id
    );
    return { name: cleanName, motto: cleanMotto || "海风晴空，好店常开！" };
  });
}

export function likeRivalTown(userId: string, targetKey: string) {
  const key = targetKey.trim();
  if (!key) throw new Error("无效街区");

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const liked = town.liked_towns_json
      ? (JSON.parse(town.liked_towns_json) as string[])
      : [];
    if (liked.includes(key)) {
      throw new Error("今天已经给这家商店街送过花啦，明天再来吧！");
    }
    liked.push(key);
    const { activeIsland, islands } = parseTownIslands(town);
    const grid = islands[activeIsland]!.grid;
    const rewardCash = 150;
    const newCash = town.cash + rewardCash;
    const newRep = Math.min(100, town.reputation + 1);
    const now = new Date().toISOString();

    db.prepare(
      "UPDATE towns SET cash = ?, reputation = ?, liked_towns_json = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      newRep,
      JSON.stringify(liked),
      calculateNetWorth(grid, town.land_tier, newCash, islands, activeIsland),
      now,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'social', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `拜访并点赞「${key}」，收获邻街互访礼 +¥${rewardCash}`,
      rewardCash,
      now
    );
    return { rewardCash, likedCount: liked.length };
  });
}

// ==========================================
// Deep-Sea Fishing Business Actions
// ==========================================

export function dispatchFishingVoyage(userId: string, groundId: FishingGroundId) {
  const ground = FISHING_GROUNDS.find((g) => g.id === groundId);
  if (!ground) throw new Error("未知渔场");

  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const fishing = parseFishingState(town.fishing_json);
    if (fishing.activeVoyage) {
      throw new Error("渔船正在海上捕捞中，请等待返航或先起网收鱼");
    }
    if (fishing.boatLevel < ground.minBoatLevel) {
      throw new Error(
        `前往「${ground.name}」需要渔船达到 Lv.${ground.minBoatLevel}，请先升级渔船`
      );
    }
    if (town.cash < ground.costCash) {
      throw new Error(`资金不足，本次出海补给需 ¥${ground.costCash}`);
    }

    const nowMs = Date.now();
    const durationMs = getFishingVoyageDurationMs(ground.id, fishing.boatLevel);
    fishing.activeVoyage = {
      groundId: ground.id,
      startedAt: nowMs,
      endsAt: nowMs + durationMs,
      cost: ground.costCash,
    };

    const { activeIsland, islands } = parseTownIslands(town);
    const grid = islands[activeIsland]!.grid;
    const newCash = town.cash - ground.costCash;
    const nowIso = new Date().toISOString();

    db.prepare(
      "UPDATE towns SET cash = ?, fishing_json = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      JSON.stringify(fishing),
      calculateNetWorth(grid, town.land_tier, newCash, islands, activeIsland),
      nowIso,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'fishing', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `派出渔船前往「${ground.name}」出海捕鱼（航程 ${Math.round(durationMs / 1000)} 秒）`,
      -ground.costCash,
      nowIso
    );

    return { voyage: fishing.activeVoyage, groundName: ground.name };
  });
}

export function claimFishingHaul(userId: string, skillBonusPct = 0) {
  const safeBonusPct = Math.max(0, Math.min(50, Math.round(Number(skillBonusPct) || 0)));
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const fishing = parseFishingState(town.fishing_json);
    if (!fishing.activeVoyage) {
      throw new Error("当前没有返航的渔船可收网");
    }
    const nowMs = Date.now();
    // Allow early harvest if player actively caught fish via sonar net (skillBonusPct >= 30), else require voyage timer
    const allowEarly = safeBonusPct >= 30 && nowMs - fishing.activeVoyage.startedAt >= 5000;
    if (!allowEarly && nowMs + 800 < fishing.activeVoyage.endsAt) {
      const remain = Math.ceil((fishing.activeVoyage.endsAt - nowMs) / 1000);
      throw new Error(`渔船仍在海上作业，还需约 ${remain} 秒返航`);
    }

    const ground =
      FISHING_GROUNDS.find((g) => g.id === fishing.activeVoyage!.groundId) ||
      FISHING_GROUNDS[0];
    const haul = rollFishingHaul(ground.id, fishing.boatLevel);
    const bonusMult = 1 + safeBonusPct / 100;
    const boostedItems = haul.items.map((it) => ({
      ...it,
      totalValue: Math.round(it.totalValue * bonusMult),
    }));
    const finalTotalValue = boostedItems.reduce((sum, it) => sum + it.totalValue, 0);
    const finalTotalScore = Math.round(haul.totalScore * bonusMult);
    const discovered = new Set(fishing.discoveredSpecies);
    for (const it of boostedItems) discovered.add(it.speciesId);

    fishing.activeVoyage = null;
    fishing.totalTrips += 1;
    fishing.totalEarned += finalTotalValue;
    fishing.totalScore = (fishing.totalScore || 0) + finalTotalScore;
    fishing.freshSupplyUntilDay = town.day + 1;
    fishing.discoveredSpecies = Array.from(discovered);
    fishing.lastCatch = {
      groundName: ground.name,
      items: boostedItems,
      totalValue: finalTotalValue,
      totalScore: finalTotalScore,
      repBonus: haul.repBonus + (safeBonusPct >= 35 ? 1 : 0),
      claimedAt: nowMs,
    };

    const { activeIsland, islands } = parseTownIslands(town);
    const grid = islands[activeIsland]!.grid;
    const newCash = town.cash + finalTotalValue;
    const newRep = Math.min(100, town.reputation + fishing.lastCatch.repBonus);
    const nowIso = new Date().toISOString();

    db.prepare(
      "UPDATE towns SET cash = ?, reputation = ?, fishing_json = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      newRep,
      JSON.stringify(fishing),
      calculateNetWorth(grid, town.land_tier, newCash, islands, activeIsland),
      nowIso,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'fishing', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `「${ground.name}」满载归港！渔获售得 +¥${finalTotalValue}${safeBonusPct > 0 ? `（含手动撒网 +${safeBonusPct}%）` : ""}，全岛餐饮「鲜鱼直供 +15%」`,
      finalTotalValue,
      nowIso
    );

    return { haul: fishing.lastCatch, skillBonusPct: safeBonusPct };
  });
}

export function upgradeFishingBoat(userId: string) {
  return withTransaction((db) => {
    const town = getTownRow(db, userId);
    const fishing = parseFishingState(town.fishing_json);
    if (fishing.boatLevel >= FISHING_BOAT_LEVELS.length) {
      throw new Error("你的远洋捕鱼舰队已达最高等级 Lv.5！");
    }
    const nextSpec = FISHING_BOAT_LEVELS[fishing.boatLevel];
    if (town.cash < nextSpec.upgradeCost) {
      throw new Error(
        `资金不足，升级至「${nextSpec.name}」需要 ¥${nextSpec.upgradeCost}`
      );
    }

    fishing.boatLevel = nextSpec.level;
    const { activeIsland, islands } = parseTownIslands(town);
    const grid = islands[activeIsland]!.grid;
    const newCash = town.cash - nextSpec.upgradeCost;
    const nowIso = new Date().toISOString();

    db.prepare(
      "UPDATE towns SET cash = ?, fishing_json = ?, net_worth = ?, updated_at = ? WHERE id = ?"
    ).run(
      newCash,
      JSON.stringify(fishing),
      calculateNetWorth(grid, town.land_tier, newCash, islands, activeIsland),
      nowIso,
      town.id
    );
    db.prepare(
      "INSERT INTO action_logs (id, town_id, day, type, summary, delta_cash, created_at) VALUES (?, ?, ?, 'fishing', ?, ?, ?)"
    ).run(
      `log_${crypto.randomBytes(6).toString("hex")}`,
      town.id,
      town.day,
      `船坞升级渔船至 Lv.${nextSpec.level}「${nextSpec.name}」`,
      -nextSpec.upgradeCost,
      nowIso
    );

    return { boatLevel: nextSpec.level, boatName: nextSpec.name };
  });
}
