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
import type {
  CellAnalysisDTO,
  DayReportDTO,
  TownDTO,
} from "@/components/types";

type TownAnalysisDTO = TownDTO["analysis"];

export interface LocalLogEntry {
  id: string;
  day: number;
  summary: string;
  delta_cash: number;
}

export interface LocalSaveState {
  townName: string;
  motto?: string;
  activeIsland?: IslandId;
  islands?: Partial<Record<IslandId, IslandState>>;
  fishing?: FishingState;
  likedTownsToday?: string[];
  ownerName: string;
  day: number;
  cash: number;
  reputation: number;
  weather: WeatherId;
  landTier: number;
  festivalActive: boolean;
  monumentUnlocked: boolean;
  festivalTokens: number; // Earned purely via gameplay (compliant no-IAP H5 edition)
  activeTheme: TownThemeId;
  unlockedThemes: TownThemeId[];
  grid: CellState[];
  completedMilestones: string[];
  activeEvent: TownEvent | null;
  lastReport: DayReportDTO | null;
  logs: LocalLogEntry[];
  playSeconds: number;
  updatedAt: number;
}

const WEATHER_ORDER: WeatherId[] = [
  "sunny",
  "weekend_fair",
  "light_rain",
  "sakura_feast",
  "payday_boom",
];

const TOWN_NAMES = [
  "晴空一番街",
  "白鹭海滨街",
  "南风银杏街",
  "青石花巷",
  "望海钟楼街",
];

const LOCAL_EVENTS: TownEvent[] = [
  {
    id: "ev_blogger",
    title: "美食探店博主到访",
    description: "一位人气探店博主路过你的商店街，想拍摄一条短片推荐街区小店。",
    choices: [
      { id: "treat", label: "热情招待试吃 (-¥280)", summary: "口碑 +6，明日客流更旺" },
      { id: "natural", label: "保持自然营业", summary: "口碑 +2，不花额外预算" },
    ],
  },
  {
    id: "ev_street_music",
    title: "街头木吉他驻唱",
    description: "年轻乐队想在樱花喷泉旁举办一场午后小型音乐会，吸引路人驻足。",
    choices: [
      { id: "sponsor", label: "赞助舞台灯光 (-¥350)", summary: "口碑 +8，获赠 +5 庆典券" },
      { id: "welcome", label: "免费提供场地", summary: "口碑 +3，街区氛围更轻松" },
    ],
  },
  {
    id: "ev_clean_award",
    title: "整洁示范街评选",
    description: "街区委员会正在巡查各条商店街的环境与店铺服务质量。",
    choices: [
      { id: "upgrade", label: "翻新花坛与灯柱 (-¥300)", summary: "口碑 +7，奖金 +¥600" },
      { id: "keep", label: "维持日常保洁", summary: "稳健经营，奖金 +¥250" },
    ],
  },
];

export function createStarterGrid(): CellState[] {
  const grid: CellState[] = [];
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
    grid.push({
      cellIndex: i,
      kind: null,
      level: 0,
      staff: 0,
      pricing: "standard",
    });
  }
  const put = (r: number, c: number, kind: TileKind, level = 1, staff = 1) => {
    const idx = r * GRID_SIZE + c;
    grid[idx] = { cellIndex: idx, kind, level, staff, pricing: "standard" };
  };
  put(2, 4, "station", 1, 0);
  put(3, 4, "road", 1, 0);
  put(4, 4, "road", 1, 0);
  put(5, 4, "road", 1, 0);
  put(6, 4, "road", 1, 0);
  put(5, 3, "road", 1, 0);
  put(5, 5, "road", 1, 0);
  put(5, 6, "road", 1, 0);
  put(3, 3, "cafe", 1, 1);
  put(3, 5, "bakery", 1, 1);
  put(4, 5, "park", 1, 0);
  put(4, 3, "ramen", 1, 1);
  return grid;
}

export function createInitialLocalSave(): LocalSaveState {
  const townName = TOWN_NAMES[Math.floor(Math.random() * TOWN_NAMES.length)];
  const starterGrid = createStarterGrid();
  return {
    townName,
    motto: "海风晴空，好店常开！",
    activeIsland: "sunlit_main",
    islands: {
      sunlit_main: {
        id: "sunlit_main",
        name: townName,
        landTier: 0,
        grid: starterGrid,
      },
    },
    fishing: createDefaultFishingState(),
    likedTownsToday: [],
    ownerName: "晴空掌柜",
    day: 1,
    cash: 4200,
    reputation: 65,
    weather: "sunny",
    landTier: 0,
    festivalActive: false,
    monumentUnlocked: false,
    festivalTokens: 30,
    activeTheme: "daylight",
    unlockedThemes: ["daylight"],
    grid: starterGrid,
    completedMilestones: [],
    activeEvent: null,
    lastReport: null,
    logs: [],
    playSeconds: 0,
    updatedAt: Date.now(),
  };
}

function getNormalizedIslands(state: LocalSaveState): {
  activeIsland: IslandId;
  islands: Partial<Record<IslandId, IslandState>>;
} {
  const activeIsland: IslandId =
    state.activeIsland && ISLANDS[state.activeIsland]
      ? state.activeIsland
      : "sunlit_main";
  const islands: Partial<Record<IslandId, IslandState>> = {
    ...(state.islands || {}),
  };
  if (!islands.sunlit_main) {
    islands.sunlit_main = {
      id: "sunlit_main",
      name: state.townName || ISLANDS.sunlit_main.name,
      landTier: activeIsland === "sunlit_main" ? state.landTier : 0,
      grid:
        activeIsland === "sunlit_main"
          ? state.grid
          : createIslandStarterGrid("sunlit_main"),
    };
  }
  islands[activeIsland] = {
    id: activeIsland,
    name: islands[activeIsland]?.name || state.townName || ISLANDS[activeIsland].name,
    landTier: state.landTier,
    grid: state.grid,
  };
  return { activeIsland, islands };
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
  const queue = [station.cellIndex];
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

function computeGridAssetValue(grid: CellState[], landTier: number): number {
  let assetValue = landTier * 4000;
  for (const cell of grid) {
    if (!cell.kind || cell.level <= 0) continue;
    const def = TILES[cell.kind];
    assetValue += def.buildCost * cell.level;
    if (cell.kind === "monument") assetValue += 4500;
  }
  return assetValue;
}

export function computeNetWorth(state: LocalSaveState): number {
  const { activeIsland, islands } = getNormalizedIslands(state);
  let assetValue = 0;
  for (const id of ISLAND_ORDER) {
    if (id === activeIsland) {
      assetValue += computeGridAssetValue(state.grid, state.landTier);
    } else if (islands[id]) {
      assetValue +=
        computeGridAssetValue(islands[id]!.grid, islands[id]!.landTier) + 3000;
    }
  }
  return Math.round(state.cash + assetValue);
}

export function analyzeLocalTown(
  state: LocalSaveState,
  overrideIsland?: { id: IslandId; grid: CellState[]; landTier: number }
): TownAnalysisDTO {
  const islandId: IslandId =
    overrideIsland?.id || state.activeIsland || "sunlit_main";
  const grid = overrideIsland?.grid || state.grid;
  const landTier = overrideIsland?.landTier ?? state.landTier;
  const weatherDef = WEATHERS[state.weather] || WEATHERS.sunny;
  const reachableRoads = computeReachableRoadSet(grid, landTier);
  const netWorth = computeNetWorth(state);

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
    const connected = !def.needsRoad || neighbors.some((n) => reachableRoads.has(n));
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
        (cell.kind === "ramen" && (nbKinds.includes("bakery") || nbKinds.includes("cafe"))) ||
        (cell.kind === "bakery" && nbKinds.includes("ramen"))
      ) {
        comboBonus += 0.25;
        comboTags.push("美食一条街 +25%");
      }
      if (
        (cell.kind === "boutique" && (nbKinds.includes("cinema") || nbKinds.includes("cafe"))) ||
        (cell.kind === "cinema" && nbKinds.includes("boutique"))
      ) {
        comboBonus += 0.25;
        comboTags.push("潮流商圈 +25%");
      }

      const trait = getIslandBuildingTrait(islandId, cell.kind);
      if (trait.bonusPct > 0) {
        comboBonus += trait.bonusPct / 100;
        comboTags.push(trait.bonusTag);
      }

      if (
        (state.fishing?.freshSupplyUntilDay || 0) >= state.day &&
        (cell.kind === "ramen" || cell.kind === "cafe" || cell.kind === "bakery")
      ) {
        comboBonus += 0.15;
        comboTags.push("鲜鱼直供 +15%");
      }
    }

    let weatherMult = 1.0;
    if (state.weather === "light_rain" && (cell.kind === "bookstore" || cell.kind === "cinema")) {
      weatherMult = 1.35;
      comboTags.push("雨天室内 +35%");
    } else if (
      state.weather === "sakura_feast" &&
      (cell.kind === "cafe" || cell.kind === "bakery" || cell.kind === "ramen")
    ) {
      weatherMult = 1.4;
      comboTags.push("美食节 +40%");
    } else if (
      state.weather === "payday_boom" &&
      (cell.kind === "boutique" || cell.kind === "cinema")
    ) {
      weatherMult = 1.4;
      comboTags.push("购物潮 +40%");
    }

    const pricingDef = PRICING_TIERS[cell.pricing] || PRICING_TIERS.standard;
    const staffCount = def.isShop ? Math.max(1, cell.staff) : 0;
    const capacity = def.isShop
      ? Math.round(def.baseCapacityPerStaff * staffCount * (1 + (cell.level - 1) * 0.35))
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

  const repFactor = 0.7 + state.reputation / 115;
  const islandVisitorMult = islandId === "golden_harbor" ? 1.25 : 1.0;
  const totalVisitors = Math.max(
    12,
    Math.round(
      rawVisitors *
        repFactor *
        weatherDef.visitorMult *
        islandVisitorMult *
        (state.festivalActive ? 1.85 : 1.0)
    )
  );
  const totalAppeal = pre.reduce((s, p) => s + p.appeal, 0);
  const visitPool = Math.round(totalVisitors * 2.2);

  let totalExpectedRevenue = 0;
  let totalDailyCost = 0;

  const cells: CellAnalysisDTO[] = pre.map((p) => {
    totalDailyCost += p.rent + p.wages;
    if (!p.unlocked || !p.cell.kind || p.cell.level <= 0) {
      return {
        cellIndex: p.cell.cellIndex,
        unlocked: p.unlocked,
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
        mood: "正常",
      };
    }

    const def = TILES[p.cell.kind];
    if (!def.isShop) {
      return {
        cellIndex: p.cell.cellIndex,
        unlocked: p.unlocked,
        kind: p.cell.kind,
        level: p.cell.level,
        staff: 0,
        pricing: "standard",
        connectedToRoad: p.connected,
        comboTags: p.comboTags,
        comboBonusPct: 0,
        dailyRent: p.rent,
        dailyWages: 0,
        capacity: 0,
        projectedCustomers: 0,
        crowded: false,
        projectedRevenue: 0,
        projectedProfit: -p.rent,
        mood: "景观",
      };
    }

    if (!p.connected) {
      return {
        cellIndex: p.cell.cellIndex,
        unlocked: p.unlocked,
        kind: p.cell.kind,
        level: p.cell.level,
        staff: Math.max(1, p.cell.staff),
        pricing: p.cell.pricing,
        connectedToRoad: false,
        comboTags: p.comboTags,
        comboBonusPct: Math.round(p.comboBonus * 100),
        dailyRent: p.rent,
        dailyWages: p.wages,
        capacity: p.capacity,
        projectedCustomers: 0,
        crowded: false,
        projectedRevenue: 0,
        projectedProfit: -(p.rent + p.wages),
        mood: "未通道路",
      };
    }

    const rawDemand = totalAppeal > 0 ? Math.round((visitPool * p.appeal) / totalAppeal) : 0;
    const served = Math.min(rawDemand, p.capacity);
    const crowded = rawDemand > p.capacity + 2;
    const pricingDef = PRICING_TIERS[p.cell.pricing] || PRICING_TIERS.standard;
    const ticket = def.baseTicket * pricingDef.priceMult * (1 + (p.cell.level - 1) * 0.35);
    const rev = Math.round(served * ticket * (1 + p.comboBonus) * p.weatherMult);
    totalExpectedRevenue += rev;

    let mood: CellAnalysisDTO["mood"] = "正常";
    if (crowded) mood = "排队拥挤";
    else if (p.cell.pricing === "premium" && state.weather !== "payday_boom" && state.reputation < 75)
      mood = "偏贵";
    else if (p.comboBonus >= 0.2 || rev >= 700) mood = "旺铺";

    return {
      cellIndex: p.cell.cellIndex,
      unlocked: p.unlocked,
      kind: p.cell.kind,
      level: p.cell.level,
      staff: Math.max(1, p.cell.staff),
      pricing: p.cell.pricing,
      connectedToRoad: true,
      comboTags: p.comboTags,
      comboBonusPct: Math.round(p.comboBonus * 100),
      dailyRent: p.rent,
      dailyWages: p.wages,
      capacity: p.capacity,
      projectedCustomers: rawDemand,
      crowded,
      projectedRevenue: rev,
      projectedProfit: rev - p.rent - p.wages,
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

export function buildTownDTO(state: LocalSaveState): TownDTO {
  const { activeIsland, islands } = getNormalizedIslands(state);
  const fishing: FishingState = {
    ...createDefaultFishingState(),
    ...(state.fishing || {}),
    discoveredSpecies: Array.isArray(state.fishing?.discoveredSpecies)
      ? state.fishing!.discoveredSpecies
      : [],
  };
  const analysis = analyzeLocalTown(state);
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
    const a =
      id === activeIsland
        ? analysis
        : analyzeLocalTown(state, { id, grid: st.grid, landTier: st.landTier });
    const clearProg = getIslandClearProgress(st);
    return {
      id,
      name: st.name || ISLANDS[id].name,
      unlocked: true,
      landTier: st.landTier,
      shopCount: a.connectedShops,
      buildingCount: clearProg.buildingCount,
      cleared: clearProg.cleared,
      canUnlock: false,
      prereqIslandName: prevName,
      projectedProfit: a.totalExpectedProfit,
      grid: st.grid,
    };
  });

  return {
    id: "local_town",
    name: islands[activeIsland]?.name || state.townName,
    motto: state.motto || "海风晴空，好店常开！",
    activeIsland,
    islands: islandSummaries,
    fishing,
    likedTownsToday: state.likedTownsToday || [],
    day: state.day,
    cash: state.cash,
    reputation: state.reputation,
    weather: state.weather,
    landTier: state.landTier,
    festivalActive: state.festivalActive,
    monumentUnlocked: state.monumentUnlocked,
    netWorth: computeNetWorth(state),
    grid: state.grid,
    completedMilestones: state.completedMilestones,
    unlockedThemes: state.unlockedThemes,
    activeEvent: state.activeEvent,
    lastReport: state.lastReport,
    analysis,
  };
}

function checkMilestones(
  state: LocalSaveState,
  lastNetProfit = 0
): { id: string; title: string; rewardCash: number; rewardTokens: number }[] {
  const analysis = analyzeLocalTown(state);
  const done = new Set(state.completedMilestones);
  const newly: { id: string; title: string; rewardCash: number; rewardTokens: number }[] = [];

  const grant = (id: string, title: string, rewardCash: number, rewardTokens: number) => {
    if (done.has(id)) return;
    done.add(id);
    state.completedMilestones.push(id);
    state.cash += rewardCash;
    state.festivalTokens += rewardTokens;
    newly.push({ id, title, rewardCash, rewardTokens });
  };

  if (analysis.connectedShops >= 5) {
    const m = MILESTONES[0];
    grant(m.id, m.title, m.rewardCash, 8);
  }
  if (state.grid.some((c) => c.kind && TILES[c.kind].isShop && c.staff >= 2)) {
    const m = MILESTONES[1];
    grant(m.id, m.title, m.rewardCash, 8);
  }
  if (state.day >= 2) {
    const m = MILESTONES[2];
    grant(m.id, m.title, m.rewardCash, 10);
  }
  if (state.landTier >= 1) {
    const m = MILESTONES[3];
    grant(m.id, m.title, m.rewardCash, 12);
  }
  if (state.landTier >= 2) {
    grant("ms_expand_2", "扩建街区至 10×10 全岛都会", 3500, 15);
  }
  if (lastNetProfit >= 2500) {
    const m = MILESTONES[4];
    grant(m.id, m.title, m.rewardCash, 15);
  }

  return newly;
}

export interface ActionOutcome {
  next: LocalSaveState;
  report?: DayReportDTO;
  newlyCompleted: { id: string; title: string; rewardCash: number; rewardTokens: number }[];
  error?: string;
}

export function applyLocalAction(
  prev: LocalSaveState,
  payload: Record<string, unknown>
): ActionOutcome {
  const { activeIsland: curIslandId, islands: curIslands } = getNormalizedIslands(prev);
  const clonedIslands: Partial<Record<IslandId, IslandState>> = {};
  for (const k of ISLAND_ORDER) {
    if (curIslands[k]) {
      clonedIslands[k] = {
        ...curIslands[k]!,
        grid: curIslands[k]!.grid.map((c) => ({ ...c })),
      };
    }
  }
  const next: LocalSaveState = {
    ...prev,
    activeIsland: curIslandId,
    islands: clonedIslands,
    motto: prev.motto || "海风晴空，好店常开！",
    likedTownsToday: [...(prev.likedTownsToday || [])],
    grid: prev.grid.map((c) => ({ ...c })),
    completedMilestones: [...prev.completedMilestones],
    unlockedThemes: [...prev.unlockedThemes],
    logs: [...prev.logs],
    updatedAt: Date.now(),
  };

  const syncCurIsland = () => {
    const cur = next.activeIsland || "sunlit_main";
    if (!next.islands) next.islands = {};
    next.islands[cur] = {
      id: cur,
      name: next.islands[cur]?.name || next.townName || ISLANDS[cur].name,
      landTier: next.landTier,
      grid: next.grid.map((c) => ({ ...c })),
    };
  };

  const pushLog = (summary: string, delta_cash = 0) => {
    next.logs.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      day: next.day,
      summary,
      delta_cash,
    });
    if (next.logs.length > 40) next.logs.length = 40;
  };

  const action = String(payload.action || "");

  if (action === "build") {
    const idx = Number(payload.cellIndex);
    const kind = String(payload.kind) as TileKind;
    if (!Number.isInteger(idx) || idx < 0 || idx >= GRID_SIZE * GRID_SIZE) {
      return { next: prev, newlyCompleted: [], error: "无效地块" };
    }
    if (!isCellUnlocked(idx, next.landTier)) {
      return { next: prev, newlyCompleted: [], error: "该区域尚未扩建开放" };
    }
    const def = TILES[kind];
    if (!def || kind === "station") {
      return { next: prev, newlyCompleted: [], error: "无法建造该建筑" };
    }
    if (kind === "monument" && !next.monumentUnlocked) {
      return { next: prev, newlyCompleted: [], error: "请先在庆典店解锁晴空钟楼" };
    }

    const cell = next.grid[idx];
    if (!cell.kind) {
      if (next.cash < def.buildCost) {
        return { next: prev, newlyCompleted: [], error: `资金不足，需要 ¥${def.buildCost}` };
      }
      next.cash -= def.buildCost;
      next.grid[idx] = {
        cellIndex: idx,
        kind,
        level: 1,
        staff: def.isShop ? 1 : 0,
        pricing: "standard",
      };
      pushLog(`新建 ${def.name}`, -def.buildCost);
    } else if (cell.kind === kind) {
      if (cell.level >= def.maxLevel) {
        return { next: prev, newlyCompleted: [], error: "已达到最高等级" };
      }
      const upCost = Math.round(def.buildCost * Math.pow(1.45, cell.level));
      if (next.cash < upCost) {
        return { next: prev, newlyCompleted: [], error: `资金不足，升级需要 ¥${upCost}` };
      }
      next.cash -= upCost;
      cell.level += 1;
      pushLog(`升级 ${def.name} 至 Lv.${cell.level}`, -upCost);
    } else {
      return { next: prev, newlyCompleted: [], error: "该地块已有建筑" };
    }

    const newly = checkMilestones(next);
    return { next, newlyCompleted: newly };
  }

  if (action === "demolish") {
    const idx = Number(payload.cellIndex);
    const cell = next.grid[idx];
    if (!cell?.kind || cell.kind === "station") {
      return { next: prev, newlyCompleted: [], error: "巴士站不可拆除" };
    }
    const def = TILES[cell.kind];
    const refund = getDemolishRefund(cell.kind, cell.level);
    next.cash += refund;
    next.grid[idx] = { cellIndex: idx, kind: null, level: 0, staff: 0, pricing: "standard" };
    pushLog(`拆除 ${def.name}，自动换成金币 +¥${refund}`, refund);
    return { next, newlyCompleted: [] };
  }

  if (action === "move") {
    const fromIndex = Number(payload.fromIndex);
    const toIndex = Number(payload.toIndex);
    if (
      !Number.isInteger(fromIndex) ||
      !Number.isInteger(toIndex) ||
      fromIndex < 0 ||
      fromIndex >= GRID_SIZE * GRID_SIZE ||
      toIndex < 0 ||
      toIndex >= GRID_SIZE * GRID_SIZE
    ) {
      return { next: prev, newlyCompleted: [], error: "无效地块" };
    }
    if (
      !isCellUnlocked(fromIndex, next.landTier) ||
      !isCellUnlocked(toIndex, next.landTier)
    ) {
      return { next: prev, newlyCompleted: [], error: "目标区域尚未扩建开放" };
    }
    if (fromIndex === toIndex) {
      return { next: prev, newlyCompleted: [] };
    }
    const src = next.grid[fromIndex];
    const dst = next.grid[toIndex];
    if (!src?.kind) {
      return { next: prev, newlyCompleted: [], error: "起始位置为空" };
    }
    const swapped = Boolean(dst?.kind);
    next.grid[toIndex] = { ...src, cellIndex: toIndex };
    next.grid[fromIndex] = swapped
      ? { ...dst, cellIndex: fromIndex }
      : { cellIndex: fromIndex, kind: null, level: 0, staff: 0, pricing: "standard" };
    pushLog(
      swapped
        ? `互换 ${TILES[src.kind].shortName} 与 ${TILES[dst.kind!].shortName} 位置`
        : `搬迁 ${TILES[src.kind].shortName} 到新位置`,
      0
    );
    return { next, newlyCompleted: [] };
  }

  if (action === "live_sale") {
    const amount = Math.min(5000, Math.max(0, Math.round(Number(payload.amount || 0))));
    if (amount > 0) {
      next.cash += amount;
    }
    return { next, newlyCompleted: [] };
  }

  if (action === "hire_staff") {
    const idx = Number(payload.cellIndex);
    const cell = next.grid[idx];
    if (!cell?.kind || !TILES[cell.kind].isShop) {
      return { next: prev, newlyCompleted: [], error: "只能为营业店铺招募店员" };
    }
    if (cell.staff >= 3) {
      return { next: prev, newlyCompleted: [], error: "店员已满编" };
    }
    const cost = 350 * cell.staff;
    if (next.cash < cost) {
      return { next: prev, newlyCompleted: [], error: `资金不足，招人需要 ¥${cost}` };
    }
    next.cash -= cost;
    cell.staff += 1;
    pushLog(`${TILES[cell.kind].shortName} 招入第 ${cell.staff} 名店员`, -cost);
    const newly = checkMilestones(next);
    return { next, newlyCompleted: newly };
  }

  if (action === "set_pricing") {
    const idx = Number(payload.cellIndex);
    const pricing = String(payload.pricing) as PricingTier;
    const cell = next.grid[idx];
    if (!cell?.kind || !TILES[cell.kind].isShop || !PRICING_TIERS[pricing]) {
      return { next: prev, newlyCompleted: [], error: "无法调整定价" };
    }
    cell.pricing = pricing;
    return { next, newlyCompleted: [] };
  }

  if (action === "expand_land") {
    if (next.landTier >= LAND_TIERS.length - 1) {
      return { next: prev, newlyCompleted: [], error: "已扩建至最大全岛" };
    }
    const spec = LAND_TIERS[next.landTier + 1];
    const useTokens = Boolean(payload.useCredits);
    if (useTokens) {
      if (next.festivalTokens < spec.costCredits) {
        return {
          next: prev,
          newlyCompleted: [],
          error: `庆典券不足（需要 ${spec.costCredits} 券，完成街区目标即可获取）`,
        };
      }
      next.festivalTokens -= spec.costCredits;
      pushLog(`使用庆典券扩建至 ${spec.name}`, 0);
    } else {
      if (next.cash < spec.costCash) {
        return { next: prev, newlyCompleted: [], error: `资金不足，需要 ¥${spec.costCash}` };
      }
      next.cash -= spec.costCash;
      pushLog(`现金扩建至 ${spec.name}`, -spec.costCash);
    }
    next.landTier += 1;
    const newly = checkMilestones(next);
    return { next, newlyCompleted: newly };
  }

  if (action === "emergency_loan") {
    if (next.cash >= 500) {
      return { next: prev, newlyCompleted: [], error: "当前资金充裕，无需借款" };
    }
    next.cash += 2000;
    next.reputation = Math.max(20, next.reputation - 3);
    pushLog("领取街区周转借款", 2000);
    return { next, newlyCompleted: [] };
  }

  if (action === "festival_fireworks") {
    if (next.festivalActive) {
      return { next: prev, newlyCompleted: [], error: "烟花祭已开启" };
    }
    const cost = CREDIT_SERVICES.festival_fireworks.costCredits;
    if (next.festivalTokens < cost) {
      return { next: prev, newlyCompleted: [], error: `庆典券不足，需要 ${cost} 券` };
    }
    next.festivalTokens -= cost;
    next.festivalActive = true;
    pushLog("开启晴空烟花祭（今日游客翻倍）", 0);
    return { next, newlyCompleted: [] };
  }

  if (action === "unlock_monument") {
    if (next.monumentUnlocked) {
      return { next: prev, newlyCompleted: [], error: "已解锁晴空钟楼" };
    }
    const cost = CREDIT_SERVICES.unlock_monument.costCredits;
    if (next.festivalTokens < cost) {
      return { next: prev, newlyCompleted: [], error: `庆典券不足，需要 ${cost} 券` };
    }
    next.festivalTokens -= cost;
    next.monumentUnlocked = true;
    pushLog("解锁限定地标「晴空钟楼」", 0);
    return { next, newlyCompleted: [] };
  }

  if (action === "unlock_theme") {
    const themeId = String(payload.themeId) as TownThemeId;
    if (!TOWN_THEMES[themeId]) {
      return { next: prev, newlyCompleted: [], error: "未知天色主题" };
    }
    if (!next.unlockedThemes.includes(themeId)) {
      const cost = CREDIT_SERVICES.unlock_theme.costCredits;
      if (next.festivalTokens < cost) {
        return { next: prev, newlyCompleted: [], error: `庆典券不足，需要 ${cost} 券` };
      }
      next.festivalTokens -= cost;
      next.unlockedThemes.push(themeId);
    }
    next.activeTheme = themeId;
    return { next, newlyCompleted: [] };
  }

  if (action === "resolve_event") {
    const choiceId = String(payload.choiceId || "");
    if (!next.activeEvent) {
      return { next: prev, newlyCompleted: [], error: "当前无待处理事件" };
    }
    if (choiceId === "treat") {
      next.cash = Math.max(0, next.cash - 280);
      next.reputation = Math.min(100, next.reputation + 6);
      pushLog("招待探店博主（口碑 +6）", -280);
    } else if (choiceId === "natural") {
      next.reputation = Math.min(100, next.reputation + 2);
    } else if (choiceId === "sponsor") {
      next.cash = Math.max(0, next.cash - 350);
      next.reputation = Math.min(100, next.reputation + 8);
      next.festivalTokens += 5;
      pushLog("赞助街头音乐会（口碑 +8，获赠 5 庆典券）", -350);
    } else if (choiceId === "welcome") {
      next.reputation = Math.min(100, next.reputation + 3);
    } else if (choiceId === "upgrade") {
      next.cash = Math.max(0, next.cash - 300) + 600;
      next.reputation = Math.min(100, next.reputation + 7);
      pushLog("获得整洁示范街奖金", 300);
    } else {
      next.cash += 250;
      pushLog("获得街区保洁鼓励金", 250);
    }
    next.activeEvent = null;
    return { next, newlyCompleted: [] };
  }

  if (action === "unlock_island") {
    const islandId = String(payload.islandId) as IslandId;
    const spec = ISLANDS[islandId];
    if (!spec) {
      return { next: prev, newlyCompleted: [], error: "未知岛屿" };
    }
    if (next.islands?.[islandId]) {
      return { next: prev, newlyCompleted: [], error: `「${spec.name}」已经开放` };
    }
    const prevId = getPreviousIslandId(islandId);
    if (prevId) {
      const prog = getIslandClearProgress(next.islands?.[prevId]);
      if (!prog.cleared) {
        const prevName = next.islands?.[prevId]?.name || ISLANDS[prevId].name;
        return {
          next: prev,
          newlyCompleted: [],
          error: `请先打通上一座岛屿「${prevName}」（需扩建满 10×10 且建成 ≥ ${prog.requiredBuildings} 座建筑，当前 ${prog.landTier === 2 ? "10×10 已满" : "未扩满"} · 建筑 ${prog.buildingCount}/${prog.requiredBuildings}）`,
        };
      }
    }
    const useTokens = Boolean(payload.useCredits);
    let cashCost = 0;
    if (useTokens) {
      if (next.festivalTokens < spec.unlockCredits) {
        return {
          next: prev,
          newlyCompleted: [],
          error: `庆典券不足（需要 ${spec.unlockCredits} 券）`,
        };
      }
      next.festivalTokens -= spec.unlockCredits;
    } else {
      cashCost = spec.unlockCash;
      if (next.cash < cashCost) {
        return {
          next: prev,
          newlyCompleted: [],
          error: `资金不足，开辟「${spec.name}」需要 ¥${cashCost}`,
        };
      }
      next.cash -= cashCost;
    }
    syncCurIsland();
    const newGrid = createIslandStarterGrid(islandId);
    next.islands![islandId] = {
      id: islandId,
      name: spec.name,
      landTier: 0,
      grid: newGrid,
    };
    next.activeIsland = islandId;
    next.grid = newGrid.map((c) => ({ ...c }));
    next.landTier = 0;
    if (!next.unlockedThemes.includes(spec.defaultTheme)) {
      next.unlockedThemes.push(spec.defaultTheme);
    }
    next.activeTheme = spec.defaultTheme;
    pushLog(`开辟全新海岛「${spec.name}」并顺利登岛！`, -cashCost);
    return { next, newlyCompleted: [] };
  }

  if (action === "switch_island") {
    const islandId = String(payload.islandId) as IslandId;
    const spec = ISLANDS[islandId];
    if (!spec || !next.islands?.[islandId]) {
      return { next: prev, newlyCompleted: [], error: "该岛屿尚未开发" };
    }
    syncCurIsland();
    const target = next.islands[islandId]!;
    next.activeIsland = islandId;
    next.grid = target.grid.map((c) => ({ ...c }));
    next.landTier = target.landTier;
    next.activeTheme = spec.defaultTheme;
    return { next, newlyCompleted: [] };
  }

  if (action === "interact_reward") {
    const safeCash = Math.min(1200, Math.max(0, Math.round(Number(payload.cashDelta || 0))));
    const safeRep = Math.min(3, Math.max(0, Math.round(Number(payload.repDelta || 0))));
    const safeCredits = Math.min(3, Math.max(0, Math.round(Number(payload.creditDelta || 0))));
    const label = String(payload.label || "街区互动奖励");
    next.cash += safeCash;
    next.reputation = Math.min(100, next.reputation + safeRep);
    next.festivalTokens += safeCredits;
    if (safeCash >= 150 || safeCredits > 0) {
      pushLog(label, safeCash);
    }
    return { next, newlyCompleted: [] };
  }

  if (action === "update_town_profile") {
    const cleanName = String(payload.name || "").trim().slice(0, 14);
    const cleanMotto = String(payload.motto || "").trim().slice(0, 24);
    if (!cleanName) {
      return { next: prev, newlyCompleted: [], error: "岛屿名称不能为空" };
    }
    const cur = next.activeIsland || "sunlit_main";
    if (next.islands?.[cur]) {
      next.islands[cur] = { ...next.islands[cur]!, name: cleanName };
    }
    if (cur === "sunlit_main") next.townName = cleanName;
    next.motto = cleanMotto || "海风晴空，好店常开！";
    return { next, newlyCompleted: [] };
  }

  if (action === "like_rival_town") {
    const key = String(payload.targetKey || "").trim();
    if (!key) return { next: prev, newlyCompleted: [], error: "无效街区" };
    if (next.likedTownsToday?.includes(key)) {
      return { next: prev, newlyCompleted: [], error: "今天已经送过花啦，明天再来吧！" };
    }
    next.likedTownsToday = [...(next.likedTownsToday || []), key];
    next.cash += 150;
    next.reputation = Math.min(100, next.reputation + 1);
    pushLog(`拜访并点赞「${key}」，收获邻街互访礼 +¥150`, 150);
    return { next, newlyCompleted: [] };
  }

  if (action === "dispatch_fishing") {
    const groundId = String(payload.groundId || "nearshore") as FishingGroundId;
    const ground = FISHING_GROUNDS.find((g) => g.id === groundId);
    if (!ground) return { next: prev, newlyCompleted: [], error: "未知渔场" };
    const fishing: FishingState = {
      ...createDefaultFishingState(),
      ...(next.fishing || {}),
    };
    if (fishing.activeVoyage) {
      return { next: prev, newlyCompleted: [], error: "渔船正在海上捕捞中，请先等待返航或收网" };
    }
    if (fishing.boatLevel < ground.minBoatLevel) {
      return {
        next: prev,
        newlyCompleted: [],
        error: `前往「${ground.name}」需要渔船达到 Lv.${ground.minBoatLevel}`,
      };
    }
    if (next.cash < ground.costCash) {
      return {
        next: prev,
        newlyCompleted: [],
        error: `资金不足，出海补给需要 ¥${ground.costCash}`,
      };
    }
    const nowMs = Date.now();
    const durationMs = getFishingVoyageDurationMs(ground.id, fishing.boatLevel);
    fishing.activeVoyage = {
      groundId: ground.id,
      startedAt: nowMs,
      endsAt: nowMs + durationMs,
      cost: ground.costCash,
    };
    next.cash -= ground.costCash;
    next.fishing = fishing;
    pushLog(`派出渔船前往「${ground.name}」出海捕鱼`, -ground.costCash);
    return { next, newlyCompleted: [] };
  }

  if (action === "claim_fishing") {
    const safeBonusPct = Math.max(
      0,
      Math.min(50, Math.round(Number(payload.skillBonusPct || 0)))
    );
    const fishing: FishingState = {
      ...createDefaultFishingState(),
      ...(next.fishing || {}),
      discoveredSpecies: [...(next.fishing?.discoveredSpecies || [])],
    };
    if (!fishing.activeVoyage) {
      return { next: prev, newlyCompleted: [], error: "当前没有可收网的渔船" };
    }
    const nowMs = Date.now();
    const allowEarly =
      safeBonusPct >= 30 && nowMs - fishing.activeVoyage.startedAt >= 5000;
    if (!allowEarly && nowMs + 800 < fishing.activeVoyage.endsAt) {
      const remain = Math.ceil((fishing.activeVoyage.endsAt - nowMs) / 1000);
      return { next: prev, newlyCompleted: [], error: `渔船仍在捕捞中，还需 ${remain} 秒返航` };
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
    const disc = new Set(fishing.discoveredSpecies);
    for (const it of boostedItems) disc.add(it.speciesId);

    fishing.activeVoyage = null;
    fishing.totalTrips += 1;
    fishing.totalEarned += finalTotalValue;
    fishing.totalScore = (fishing.totalScore || 0) + finalTotalScore;
    fishing.freshSupplyUntilDay = next.day + 1;
    fishing.discoveredSpecies = Array.from(disc);
    fishing.lastCatch = {
      groundName: ground.name,
      items: boostedItems,
      totalValue: finalTotalValue,
      totalScore: finalTotalScore,
      repBonus: haul.repBonus + (safeBonusPct >= 35 ? 1 : 0),
      claimedAt: nowMs,
    };
    next.cash += finalTotalValue;
    next.reputation = Math.min(100, next.reputation + fishing.lastCatch.repBonus);
    next.fishing = fishing;
    pushLog(
      `「${ground.name}」满载归港，渔获售得 +¥${finalTotalValue}${safeBonusPct > 0 ? `（含手动撒网 +${safeBonusPct}%）` : ""}`,
      finalTotalValue
    );
    return { next, newlyCompleted: [] };
  }

  if (action === "upgrade_fishing_boat") {
    const fishing: FishingState = {
      ...createDefaultFishingState(),
      ...(next.fishing || {}),
    };
    if (fishing.boatLevel >= FISHING_BOAT_LEVELS.length) {
      return { next: prev, newlyCompleted: [], error: "渔船已达满级 Lv.5" };
    }
    const spec = FISHING_BOAT_LEVELS[fishing.boatLevel];
    if (next.cash < spec.upgradeCost) {
      return {
        next: prev,
        newlyCompleted: [],
        error: `资金不足，升级至「${spec.name}」需要 ¥${spec.upgradeCost}`,
      };
    }
    next.cash -= spec.upgradeCost;
    fishing.boatLevel = spec.level;
    next.fishing = fishing;
    pushLog(`升级渔船至 Lv.${spec.level}「${spec.name}」`, -spec.upgradeCost);
    return { next, newlyCompleted: [] };
  }

  if (action === "settle_day") {
    if (next.activeEvent) {
      return { next: prev, newlyCompleted: [], error: "请先处理当前街区见闻" };
    }
    syncCurIsland();
    const analysis = analyzeLocalTown(next);
    let totalRevenue = analysis.totalExpectedRevenue;
    let totalCost = analysis.totalDailyCost;
    let totalVisitors = analysis.totalVisitors;

    for (const id of ISLAND_ORDER) {
      if (id === (next.activeIsland || "sunlit_main") || !next.islands?.[id]) continue;
      const st = next.islands[id]!;
      const oa = analyzeLocalTown(next, { id, grid: st.grid, landTier: st.landTier });
      totalRevenue += oa.totalExpectedRevenue;
      totalCost += oa.totalDailyCost;
      totalVisitors += oa.totalVisitors;
    }

    const netProfit = totalRevenue - totalCost;

    let repDelta = 1;
    for (const c of analysis.cells) {
      if (!c.kind || !TILES[c.kind].isShop) continue;
      if (c.mood === "偏贵") repDelta -= 1;
      if (c.mood === "排队拥挤") repDelta -= 1;
      if (c.pricing === "budget" && c.connectedToRoad) repDelta += 1;
    }
    if (analysis.cells.some((c) => c.kind === "park")) repDelta += 1;
    if (next.festivalActive) repDelta += 3;

    const settledDay = next.day;
    const weatherName = (WEATHERS[next.weather] || WEATHERS.sunny).name;
    next.cash += netProfit;
    next.reputation = Math.max(10, Math.min(100, next.reputation + repDelta));
    next.day += 1;
    next.festivalActive = false;
    next.likedTownsToday = [];
    // Small daily token reward for active play (100% free & compliant)
    next.festivalTokens += 2;
    next.weather = WEATHER_ORDER[(next.day - 1) % WEATHER_ORDER.length];

    if (next.day % 3 === 0) {
      next.activeEvent = LOCAL_EVENTS[(next.day / 3 - 1) % LOCAL_EVENTS.length];
    }

    const newly = checkMilestones(next, netProfit);
    const report: DayReportDTO = {
      day: settledDay,
      weatherName,
      totalVisitors,
      totalRevenue,
      totalCost,
      netProfit,
      repDelta,
      shopEarnings: analysis.cells
        .filter((c) => c.kind && TILES[c.kind].isShop && c.projectedRevenue > 0)
        .map((c) => ({
          cellIndex: c.cellIndex,
          name: TILES[c.kind!].shortName,
          revenue: c.projectedRevenue,
          mood: c.mood,
        })),
      newlyCompleted: newly.map((m) => ({
        id: m.id,
        title: m.title,
        rewardCash: m.rewardCash,
      })),
    };
    next.lastReport = report;
    pushLog(
      `第 ${settledDay} 天营业结算（群岛共 ${totalVisitors} 人逛街）`,
      netProfit
    );

    return { next, report, newlyCompleted: newly };
  }

  return { next: prev, newlyCompleted: [], error: "不支持的操作" };
}
