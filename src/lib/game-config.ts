export type TileKind =
  | "road"
  | "station"
  | "villa"
  | "cafe"
  | "bakery"
  | "ramen"
  | "bookstore"
  | "park"
  | "boutique"
  | "cinema"
  | "onsen"
  | "ferris"
  | "monument";

export type ZoneCategory = "道路" | "居民区" | "商业区" | "景点区" | "公园";

export const ZONE_TABS: ("全部" | ZoneCategory)[] = [
  "全部",
  "道路",
  "居民区",
  "商业区",
  "景点区",
  "公园",
];

export type PricingTier = "budget" | "standard" | "premium";

export type WeatherId =
  | "sunny"
  | "weekend_fair"
  | "light_rain"
  | "sakura_feast"
  | "payday_boom";

export type TownThemeId = "daylight" | "sunset" | "sakura";

export type IslandId = "sunlit_main" | "sakura_onsen" | "golden_harbor";

export interface IslandSpec {
  id: IslandId;
  name: string;
  subtitle: string;
  defaultTheme: TownThemeId;
  unlockCash: number;
  unlockCredits: number;
  buffTitle: string;
  buffDesc: string;
  accentColor: string;
  cliffLeft: string;
  cliffRight: string;
}

export const ISLAND_ORDER: IslandId[] = [
  "sunlit_main",
  "sakura_onsen",
  "golden_harbor",
];

export const ISLANDS: Record<IslandId, IslandSpec> = {
  sunlit_main: {
    id: "sunlit_main",
    name: "晴空主岛",
    subtitle: "碧海晴空 · 经典起航商圈",
    defaultTheme: "daylight",
    unlockCash: 0,
    unlockCredits: 0,
    buffTitle: "文艺晴风 +15%",
    buffDesc: "咖啡馆与独立书店营收额外 +15%，最适合稳扎稳打起家。",
    accentColor: "#0EA5E9",
    cliffLeft: "#BD936B",
    cliffRight: "#9E7652",
  },
  sakura_onsen: {
    id: "sakura_onsen",
    name: "樱花温泉岛",
    subtitle: "粉樱飘雪 · 美食治愈度假岛",
    defaultTheme: "sakura",
    unlockCash: 12000,
    unlockCredits: 20,
    buffTitle: "樱宴美食 +25%",
    buffDesc: "拉面屋、面包房与咖啡馆营收额外 +25%，岛上自带樱花飘瓣与游客高额小费。",
    accentColor: "#EC4899",
    cliffLeft: "#C8958B",
    cliffRight: "#AA7870",
  },
  golden_harbor: {
    id: "golden_harbor",
    name: "黄金港湾岛",
    subtitle: "橘子夕阳 · 旗舰都会不夜港",
    defaultTheme: "sunset",
    unlockCash: 26000,
    unlockCredits: 35,
    buffTitle: "旗舰港湾 +30%",
    buffDesc: "潮流百货与电影院营收额外 +30%，全岛进街客流额外 +25%，冲榜最强主战场。",
    accentColor: "#F59E0B",
    cliffLeft: "#C68B59",
    cliffRight: "#A36D40",
  },
};

export interface IslandState {
  id: IslandId;
  name: string;
  landTier: number;
  grid: CellState[];
}

export function createIslandStarterGrid(islandId: IslandId): CellState[] {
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
  const put = (
    r: number,
    c: number,
    kind: CellState["kind"],
    level = 1,
    staff = 1
  ) => {
    const idx = r * GRID_SIZE + c;
    grid[idx] = { cellIndex: idx, kind, level, staff, pricing: "standard" };
  };

  if (islandId === "sakura_onsen") {
    put(2, 4, "station", 1, 0);
    for (let r = 3; r <= 6; r++) put(r, 4, "road", 1, 0);
    put(4, 3, "road", 1, 0);
    put(4, 5, "road", 1, 0);
    put(5, 3, "road", 1, 0);
    put(5, 5, "road", 1, 0);
    put(3, 3, "ramen", 1, 1);
    put(3, 5, "bakery", 1, 1);
    put(4, 2, "park", 1, 0);
    put(4, 6, "park", 1, 0);
    return grid;
  }

  if (islandId === "golden_harbor") {
    put(2, 4, "station", 1, 0);
    for (let r = 3; r <= 6; r++) put(r, 4, "road", 1, 0);
    for (let c = 3; c <= 6; c++) put(5, c, "road", 1, 0);
    put(3, 3, "boutique", 1, 1);
    put(3, 5, "cafe", 1, 1);
    put(4, 5, "park", 1, 0);
    put(6, 5, "bookstore", 1, 1);
    return grid;
  }

  // sunlit_main starter layout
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

export const GRID_SIZE = 10; // 10x10 full island (100 tiles)

export interface TileDef {
  kind: TileKind;
  name: string;
  shortName: string;
  category: ZoneCategory;
  buildCost: number;
  dailyRent: number;
  maxLevel: number;
  isShop: boolean;
  needsRoad: boolean;
  baseTicket: number;
  baseCapacityPerStaff: number;
  visitorAttraction: number;
  comboHint: string;
  description: string;
}

export const BUILDING_LEVEL_NAMES: Partial<Record<TileKind, [string, string, string]>> = {
  villa: ["海景居民小屋", "双拼花园洋房", "碧海观景豪宅区"],
  cafe: ["街角咖啡馆", "双层露台咖啡洋馆", "皇家臻选咖啡殿堂"],
  bakery: ["手作面包房", "暖窑烘焙工坊", "金牌欧风烘焙总店"],
  ramen: ["和风拉面屋", "灯笼和风拉面馆", "名门豚骨拉面总本店"],
  bookstore: ["独立书店", "藤蔓花园书社", "晴空穹顶藏书阁"],
  boutique: ["潮流百货", "霓虹橱窗精品馆", "晴空皇冠旗舰百货"],
  cinema: ["复古电影院", "红毯星光影城", "黄金大剧院"],
  onsen: ["山泉汤屋", "樱庭温泉馆", "皇家秘境汤殿"],
  ferris: ["观海摩天轮", "星光摩天轮", "晴空天际摩天轮"],
};

export function getBuildingStageName(kind: TileKind, level: number): string {
  const stages = BUILDING_LEVEL_NAMES[kind];
  if (!stages) return TILES[kind].name;
  const idx = Math.max(0, Math.min(2, (level || 1) - 1));
  return stages[idx];
}

export const LEVEL_VISUAL_PREVIEW: Record<number, string> = {
  2: "升阶外观：石阶高台底座 + 庆典彩旗 + 暖光角灯，建筑更宏伟",
  3: "满级旗舰：双层金边大理石露台 + 专属屋顶旗帜/探照灯与星辉特效",
};

export function getDemolishRefund(kind: TileKind, level: number): number {
  if (kind === "station") return 0;
  if (kind === "monument") return 1200;
  const def = TILES[kind];
  let invested = def.buildCost;
  for (let lv = 1; lv < Math.max(1, level); lv++) {
    invested += Math.round(def.buildCost * Math.pow(1.45, lv));
  }
  return Math.round(invested * 0.8);
}

export const TILES: Record<TileKind, TileDef> = {
  road: {
    kind: "road",
    name: "石板步行街",
    shortName: "步行街",
    category: "道路",
    buildCost: 60,
    dailyRent: 0,
    maxLevel: 1,
    isShop: false,
    needsRoad: false,
    baseTicket: 0,
    baseCapacityPerStaff: 0,
    visitorAttraction: 0,
    comboHint: "连接巴士站与各家店铺，让行人顺畅逛街",
    description: "铺设温暖的石板路，店铺紧邻步行街才能迎来客人。",
  },
  station: {
    kind: "station",
    name: "晴空巴士站",
    shortName: "巴士站",
    category: "道路",
    buildCost: 0,
    dailyRent: 0,
    maxLevel: 1,
    isShop: false,
    needsRoad: false,
    baseTicket: 0,
    baseCapacityPerStaff: 0,
    visitorAttraction: 18,
    comboHint: "商店街入口，定期有巴士送来大批新游客",
    description: "连接城区与商店街的复古巴士站，不可拆除。",
  },
  villa: {
    kind: "villa",
    name: "海景居民洋房",
    shortName: "居民洋房",
    category: "居民区",
    buildCost: 900,
    dailyRent: 25,
    maxLevel: 3,
    isShop: false,
    needsRoad: true,
    baseTicket: 0,
    baseCapacityPerStaff: 0,
    visitorAttraction: 18,
    comboHint: "为岛屿带来稳定常住客流，紧邻【公园】额外引流，给周边商铺 +20% 社区常客营收",
    description: "红瓦白墙的海景花园洋房，打造温馨宜居的海岛居民区。",
  },
  cafe: {
    kind: "cafe",
    name: "街角咖啡馆",
    shortName: "咖啡馆",
    category: "商业区",
    buildCost: 650,
    dailyRent: 55,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 38,
    baseCapacityPerStaff: 26,
    visitorAttraction: 5,
    comboHint: "紧邻【独立书店】组成文艺街区 +25%，紧邻【公园/居民区】再 +20%",
    description: "条纹遮阳棚与露天咖啡座，街区人气常青树。",
  },
  bakery: {
    kind: "bakery",
    name: "手作面包房",
    shortName: "面包房",
    category: "商业区",
    buildCost: 750,
    dailyRent: 65,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 46,
    baseCapacityPerStaff: 26,
    visitorAttraction: 5,
    comboHint: "紧邻【和风拉面屋】组成美食街 +25%，紧邻【居民洋房】社区常客 +20%",
    description: "烟囱飘着麦香的暖黄窑烤面包屋，回头客极多。",
  },
  ramen: {
    kind: "ramen",
    name: "和风拉面屋",
    shortName: "拉面屋",
    category: "商业区",
    buildCost: 980,
    dailyRent: 85,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 60,
    baseCapacityPerStaff: 28,
    visitorAttraction: 7,
    comboHint: "紧邻【面包房】或【咖啡馆】美食联动 +25%，紧邻【温泉馆】更火爆",
    description: "红灯笼暖帘的深夜豚骨拉面馆，客单与翻台率俱佳。",
  },
  bookstore: {
    kind: "bookstore",
    name: "独立书店",
    shortName: "独立书店",
    category: "商业区",
    buildCost: 1200,
    dailyRent: 95,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 76,
    baseCapacityPerStaff: 25,
    visitorAttraction: 6,
    comboHint: "紧邻【街角咖啡馆】触发文艺街区 +25%，雨天人气 +35%",
    description: "绿瓦橱窗与安静灯火，提升整条街的文化格调与口碑。",
  },
  park: {
    kind: "park",
    name: "樱花喷泉公园",
    shortName: "樱花公园",
    category: "公园",
    buildCost: 600,
    dailyRent: 35,
    maxLevel: 1,
    isShop: false,
    needsRoad: false,
    baseTicket: 0,
    baseCapacityPerStaff: 0,
    visitorAttraction: 8,
    comboHint: "给上下左右 4 格商铺 +20% 营业额，毗邻【居民洋房】打造宜居花苑",
    description: "摇曳樱树与清凉喷泉，逛累的行人最爱在这里打卡歇脚。",
  },
  boutique: {
    kind: "boutique",
    name: "潮流百货",
    shortName: "潮流百货",
    category: "商业区",
    buildCost: 2200,
    dailyRent: 175,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 132,
    baseCapacityPerStaff: 30,
    visitorAttraction: 10,
    comboHint: "紧邻【复古影院】或【摩天轮】形成繁华商圈 +25%~30%",
    description: "两层玻璃橱窗与彩旗楼顶，商店街的营收支柱。",
  },
  cinema: {
    kind: "cinema",
    name: "复古电影院",
    shortName: "电影院",
    category: "商业区",
    buildCost: 3200,
    dailyRent: 235,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 188,
    baseCapacityPerStaff: 34,
    visitorAttraction: 14,
    comboHint: "紧邻【潮流百货】或【摩天轮】+25%~30%，雨天/周末场场爆满",
    description: "霓虹跑马灯招牌与红毯门廊，带来全街最高客单与巨量人流。",
  },
  onsen: {
    kind: "onsen",
    name: "秘境温泉馆",
    shortName: "温泉馆",
    category: "景点区",
    buildCost: 1800,
    dailyRent: 95,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 118,
    baseCapacityPerStaff: 30,
    visitorAttraction: 18,
    comboHint: "人气度假景点！给周围商铺 +25% 景点联动，在樱花温泉岛额外 +25%",
    description: "雾气氤氲的露天岩石汤池与和风木构汤屋，吸引全岛游客慕名打卡。",
  },
  ferris: {
    kind: "ferris",
    name: "海滨摩天轮",
    shortName: "摩天轮",
    category: "景点区",
    buildCost: 2600,
    dailyRent: 120,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 152,
    baseCapacityPerStaff: 36,
    visitorAttraction: 24,
    comboHint: "核心观光景点！大幅引流 +24 游客，给周边商铺 +30% 黄金景点联动",
    description: "缓缓旋转的海滨观景摩天轮，俯瞰整座晴空群岛的必打卡地标。",
  },
  monument: {
    kind: "monument",
    name: "晴空钟楼地标",
    shortName: "晴空钟楼",
    category: "景点区",
    buildCost: 0, // unlocked & placed via Credits or once unlocked buildable
    dailyRent: 0,
    maxLevel: 1,
    isShop: false,
    needsRoad: false,
    baseTicket: 0,
    baseCapacityPerStaff: 0,
    visitorAttraction: 16,
    comboHint: "限定地标！免租金，给四周店铺 +35% 营业额并额外引流 +16 游客",
    description: "整座小镇的黄金钟楼地标，象征顶级繁华商店街。",
  },
};

export const BUILDABLE_KINDS: TileKind[] = [
  "road",
  "villa",
  "cafe",
  "bakery",
  "ramen",
  "bookstore",
  "park",
  "boutique",
  "cinema",
  "onsen",
  "ferris",
];

export const LAND_TIERS = [
  {
    tier: 0,
    name: "初始街区 (6×6)",
    min: 2,
    max: 7,
    tiles: 36,
    costCash: 0,
    costCredits: 0,
  },
  {
    tier: 1,
    name: "扩建商圈 (8×8)",
    min: 1,
    max: 8,
    tiles: 64,
    costCash: 4500,
    costCredits: 15,
  },
  {
    tier: 2,
    name: "都会全岛 (10×10)",
    min: 0,
    max: 9,
    tiles: 100,
    costCash: 12000,
    costCredits: 25,
  },
] as const;

export function isCellUnlocked(cellIndex: number, landTier: number): boolean {
  const row = Math.floor(cellIndex / GRID_SIZE);
  const col = cellIndex % GRID_SIZE;
  const spec = LAND_TIERS[Math.min(2, Math.max(0, landTier))];
  return row >= spec.min && row <= spec.max && col >= spec.min && col <= spec.max;
}

export const PRICING_TIERS: Record<
  PricingTier,
  {
    id: PricingTier;
    label: string;
    priceMult: number;
    demandMult: number;
    repDelta: number;
    hint: string;
  }
> = {
  budget: {
    id: "budget",
    label: "亲民平价",
    priceMult: 0.85,
    demandMult: 1.25,
    repDelta: 1,
    hint: "薄利多销，客流 +25%，稳步积累好评",
  },
  standard: {
    id: "standard",
    label: "标准定价",
    priceMult: 1.0,
    demandMult: 1.0,
    repDelta: 0,
    hint: "口碑与利润最均衡",
  },
  premium: {
    id: "premium",
    label: "精品高价",
    priceMult: 1.32,
    demandMult: 0.8,
    repDelta: -1,
    hint: "单价 +32%，高口碑或消费旺季时暴赚",
  },
};

export const WEATHERS: Record<
  WeatherId,
  {
    id: WeatherId;
    name: string;
    visitorMult: number;
    summary: string;
    tip: string;
  }
> = {
  sunny: {
    id: "sunny",
    name: "晴空微风",
    visitorMult: 1.05,
    summary: "微风晴朗，适合散步逛街",
    tip: "趁着好天气多铺几段步行街，添两家新店",
  },
  weekend_fair: {
    id: "weekend_fair",
    name: "周末市集",
    visitorMult: 1.3,
    summary: "周末出游人潮，街区游客 +30%",
    tip: "热门小店容易排长队，记得加派店员",
  },
  light_rain: {
    id: "light_rain",
    name: "午后小雨",
    visitorMult: 0.92,
    summary: "室外略凉，书店与影院人气 +35%",
    tip: "雨天适合看书看电影，书店和影院可以调高档位",
  },
  sakura_feast: {
    id: "sakura_feast",
    name: "樱花美食节",
    visitorMult: 1.28,
    summary: "咖啡馆、面包房与拉面屋营收 +40%",
    tip: "吃货扎堆的日子，餐饮店人手别落下",
  },
  payday_boom: {
    id: "payday_boom",
    name: "假日购物潮",
    visitorMult: 1.22,
    summary: "消费热情高涨，百货与影院 +40%",
    tip: "精品高价今天不掉口碑，大店正好冲一波营业额",
  },
};

export const TOWN_RANKS = [
  { level: 1, title: "微风小巷", minNetWorth: 0, bonusVisitors: 0 },
  { level: 2, title: "人气商街", minNetWorth: 14000, bonusVisitors: 12 },
  { level: 3, title: "繁华商圈", minNetWorth: 30000, bonusVisitors: 26 },
  { level: 4, title: "都会名街", minNetWorth: 60000, bonusVisitors: 45 },
  { level: 5, title: "群岛商王", minNetWorth: 140000, bonusVisitors: 75 },
];

export interface TownMilestone {
  id: string;
  title: string;
  rewardCash: number;
}

export const MILESTONES: TownMilestone[] = [
  { id: "ms_shops_5", title: "在街边开满 5 家店铺", rewardCash: 800 },
  { id: "ms_staff_hire", title: "为任意小店招入第 2 名店员", rewardCash: 900 },
  { id: "ms_day_2", title: "完成第 1 个营业日结算", rewardCash: 1000 },
  { id: "ms_expand_1", title: "将街区扩建至 8×8 地块", rewardCash: 2000 },
  { id: "ms_profit_2500", title: "单日净赚突破 ¥2,500", rewardCash: 2800 },
];

export const CREDIT_SERVICES = {
  festival_fireworks: {
    id: "festival_fireworks",
    name: "晴空烟花祭",
    costCredits: 5,
    description: "夜空绽放夏日烟花，当日进街游客直接翻倍（×1.85）。",
  },
  fast_expand: {
    id: "fast_expand",
    name: "特许扩地令",
    costCredits: 15,
    description: "免除大额现金门槛，立刻开放下一圈草地（8×8 或 10×10）。",
  },
  unlock_monument: {
    id: "unlock_monument",
    name: "晴空大钟楼",
    costCredits: 15,
    description: "解锁限定钟楼地标：免租金、四周店铺 +35% 营收、额外引流 16 人。",
  },
  unlock_theme: {
    id: "unlock_theme",
    name: "限定天色氛围",
    costCredits: 15,
    description: "永久解锁「橘子海黄昏」或「春日樱花季」街区光影。",
  },
} as const;

export const TOWN_THEMES: Record<
  TownThemeId,
  { id: TownThemeId; name: string; skyTop: string; skyBottom: string; grassA: string; grassB: string }
> = {
  daylight: {
    id: "daylight",
    name: "晴空初夏（默认）",
    skyTop: "#7DD3FC",
    skyBottom: "#E0F2FE",
    grassA: "#86C97D",
    grassB: "#78BD70",
  },
  sunset: {
    id: "sunset",
    name: "橘子海黄昏",
    skyTop: "#FB923C",
    skyBottom: "#FDE68A",
    grassA: "#9DC06E",
    grassB: "#8FB361",
  },
  sakura: {
    id: "sakura",
    name: "春日樱花季",
    skyTop: "#F9A8D4",
    skyBottom: "#FEF3C7",
    grassA: "#9BD18B",
    grassB: "#8CC47C",
  },
};

export interface CellState {
  cellIndex: number;
  kind: TileKind | null;
  level: number;
  staff: number; // 1..3 for shops
  pricing: PricingTier;
}

export interface TownEventChoice {
  id: string;
  label: string;
  summary: string;
}

export interface TownEvent {
  id: string;
  title: string;
  description: string;
  choices: TownEventChoice[];
}

// ==========================================
// Sequential Island Clearing Progression
// ==========================================

export const ISLAND_CLEAR_REQUIREMENTS = {
  minLandTier: 2, // Full 10x10 island opened
  minBuildings: 8, // At least 8 non-road, non-station buildings built
} as const;

export function getPreviousIslandId(islandId: IslandId): IslandId | null {
  const idx = ISLAND_ORDER.indexOf(islandId);
  return idx > 0 ? ISLAND_ORDER[idx - 1] : null;
}

export function countIslandBuildings(grid: CellState[]): number {
  return grid.filter(
    (c) => Boolean(c.kind && c.kind !== "road" && c.kind !== "station" && c.level > 0)
  ).length;
}

export function getIslandClearProgress(island: IslandState | undefined): {
  cleared: boolean;
  landTier: number;
  requiredLandTier: number;
  buildingCount: number;
  requiredBuildings: number;
} {
  if (!island) {
    return {
      cleared: false,
      landTier: 0,
      requiredLandTier: ISLAND_CLEAR_REQUIREMENTS.minLandTier,
      buildingCount: 0,
      requiredBuildings: ISLAND_CLEAR_REQUIREMENTS.minBuildings,
    };
  }
  const buildingCount = countIslandBuildings(island.grid);
  const cleared =
    island.landTier >= ISLAND_CLEAR_REQUIREMENTS.minLandTier &&
    buildingCount >= ISLAND_CLEAR_REQUIREMENTS.minBuildings;
  return {
    cleared,
    landTier: island.landTier,
    requiredLandTier: ISLAND_CLEAR_REQUIREMENTS.minLandTier,
    buildingCount,
    requiredBuildings: ISLAND_CLEAR_REQUIREMENTS.minBuildings,
  };
}

// ==========================================
// Island-Specific Architectural Characteristics for Every Building
// ==========================================

export interface IslandBuildingTrait {
  localName: string;
  shortName: string;
  specialty: string;
  bonusPct: number;
  bonusTag: string;
  accentColor: string;
}

export const ISLAND_BUILDING_TRAITS: Record<
  IslandId,
  Record<TileKind, IslandBuildingTrait>
> = {
  sunlit_main: {
    road: {
      localName: "晴空白石步行街",
      shortName: "白石步街",
      specialty: "海滨淡彩花岗岩铺装，清爽明亮",
      bonusPct: 0,
      bonusTag: "海滨白石道",
      accentColor: "#0EA5E9",
    },
    station: {
      localName: "晴空海滨巴士站",
      shortName: "海滨车站",
      specialty: "蓝白海风遮棚与阳光候车广场",
      bonusPct: 0,
      bonusTag: "晴空门户",
      accentColor: "#0284C7",
    },
    villa: {
      localName: "白墙海景洋房",
      shortName: "海景洋房",
      specialty: "蔚蓝窗框与海风天竺葵阳台，稳定常客源",
      bonusPct: 0,
      bonusTag: "晴空海景居",
      accentColor: "#0284C7",
    },
    cafe: {
      localName: "海风海盐咖啡馆",
      shortName: "海盐咖啡",
      specialty: "招牌蓝天海盐拿铁，露天海风座人气旺",
      bonusPct: 12,
      bonusTag: "海盐特调 +12%",
      accentColor: "#0EA5E9",
    },
    bakery: {
      localName: "阳光麦香烘焙屋",
      shortName: "阳光烘焙",
      specialty: "海盐碱水结与现烤可颂，飘香整条街",
      bonusPct: 8,
      bonusTag: "海盐现烤 +8%",
      accentColor: "#D97706",
    },
    ramen: {
      localName: "渔港鲜鱼拉面屋",
      shortName: "鲜鱼拉面",
      specialty: "每日渔船直供海鱼清汤，鲜掉眉毛",
      bonusPct: 10,
      bonusTag: "海港鲜汤 +10%",
      accentColor: "#0369A1",
    },
    bookstore: {
      localName: "蔚蓝灯塔书屋",
      shortName: "灯塔书屋",
      specialty: "海岛明信片与航海绘本，文艺打卡地",
      bonusPct: 12,
      bonusTag: "海岛文创 +12%",
      accentColor: "#0284C7",
    },
    park: {
      localName: "晴空喷泉广场",
      shortName: "晴空广场",
      specialty: "白色大理石海鸥喷泉，街区休闲核心",
      bonusPct: 0,
      bonusTag: "海风喷泉",
      accentColor: "#16A34A",
    },
    boutique: {
      localName: "海风度假选物馆",
      shortName: "海风选物",
      specialty: "草编帽与蓝白亚麻度假穿搭，游客必买",
      bonusPct: 8,
      bonusTag: "海岛潮品 +8%",
      accentColor: "#0284C7",
    },
    cinema: {
      localName: "海滨复古影院",
      shortName: "海滨影院",
      specialty: "夏日经典海洋电影季，清凉避暑好去处",
      bonusPct: 8,
      bonusTag: "夏日影展 +8%",
      accentColor: "#2563EB",
    },
    onsen: {
      localName: "海盐水疗汤屋",
      shortName: "海盐水疗",
      specialty: "天然海盐矿物泡池，面向蔚蓝海平线",
      bonusPct: 10,
      bonusTag: "海盐水疗 +10%",
      accentColor: "#0EA5E9",
    },
    ferris: {
      localName: "碧海晴空摩天轮",
      shortName: "晴空摩天轮",
      specialty: "纯白海景轿厢，360° 俯瞰晴空群岛",
      bonusPct: 12,
      bonusTag: "碧海全景 +12%",
      accentColor: "#0284C7",
    },
    monument: {
      localName: "晴空航海钟楼",
      shortName: "航海钟楼",
      specialty: "整点奏响海风钟声，群岛旗舰起点地标",
      bonusPct: 0,
      bonusTag: "航海钟声",
      accentColor: "#D97706",
    },
  },
  sakura_onsen: {
    road: {
      localName: "樱瓣青石参道",
      shortName: "樱石参道",
      specialty: "京都青石板撒满粉樱花瓣与竹边石灯",
      bonusPct: 0,
      bonusTag: "京都参道",
      accentColor: "#EC4899",
    },
    station: {
      localName: "樱花岚电驿站",
      shortName: "樱花驿站",
      specialty: "朱红廊柱与粉樱木棚，和风观光起点",
      bonusPct: 0,
      bonusTag: "樱岚驿站",
      accentColor: "#DB2777",
    },
    villa: {
      localName: "和风樱庭町屋",
      shortName: "樱庭町屋",
      specialty: "木格障子与枯山水庭院，常客钟爱温泉慢生活",
      bonusPct: 0,
      bonusTag: "京都町屋",
      accentColor: "#EC4899",
    },
    cafe: {
      localName: "京都樱花抹茶寮",
      shortName: "樱花茶寮",
      specialty: "宇治手打抹茶配樱花羊羹，高口碑高客单",
      bonusPct: 16,
      bonusTag: "樱花茶道 +16%",
      accentColor: "#EC4899",
    },
    bakery: {
      localName: "樱饼和果子工坊",
      shortName: "和果子坊",
      specialty: "现蒸盐渍樱饼与抹茶生吐司，伴手礼爆款",
      bonusPct: 16,
      bonusTag: "和风伴手礼 +16%",
      accentColor: "#F43F5E",
    },
    ramen: {
      localName: "汤泉柚子拉面馆",
      shortName: "柚子拉面",
      specialty: "秘制温泉流心蛋配清香柚子盐豚骨汤",
      bonusPct: 18,
      bonusTag: "温泉柚子汤 +18%",
      accentColor: "#E11D48",
    },
    bookstore: {
      localName: "浮世绘纸伞书庵",
      shortName: "和风书庵",
      specialty: "手账和纸、浮世绘画册与竹林茶席阅读",
      bonusPct: 12,
      bonusTag: "和纸雅集 +12%",
      accentColor: "#BE185D",
    },
    park: {
      localName: "垂樱枯山水庭园",
      shortName: "垂樱庭园",
      specialty: "满树垂樱配石灯笼锦鲤池，治愈氛围拉满",
      bonusPct: 0,
      bonusTag: "垂樱枯山水",
      accentColor: "#EC4899",
    },
    boutique: {
      localName: "京友禅和服吴服馆",
      shortName: "和服吴服",
      specialty: "限定樱花浴衣租赁与京都工艺漆器",
      bonusPct: 14,
      bonusTag: "浴衣打卡 +14%",
      accentColor: "#DB2777",
    },
    cinema: {
      localName: "昭和樱夜映画馆",
      shortName: "樱夜映画",
      specialty: "红灯笼复古映画厅，放映经典治愈物语",
      bonusPct: 12,
      bonusTag: "昭和映画 +12%",
      accentColor: "#BE185D",
    },
    onsen: {
      localName: "御神山秘境名汤",
      shortName: "御神名汤",
      specialty: "火山源头碳酸美肌温泉，本岛王牌吸金景点",
      bonusPct: 24,
      bonusTag: "火山源泉 +24%",
      accentColor: "#EC4899",
    },
    ferris: {
      localName: "粉樱夜览摩天轮",
      shortName: "樱夜摩天轮",
      specialty: "俯瞰漫山樱花雨与雾气氤氲的火山温泉谷",
      bonusPct: 16,
      bonusTag: "夜樱全景 +16%",
      accentColor: "#F43F5E",
    },
    monument: {
      localName: "樱花祈愿大钟阁",
      shortName: "樱愿钟阁",
      specialty: "朱红金顶祈愿阁，敲钟祈福客流云集",
      bonusPct: 0,
      bonusTag: "樱愿钟声",
      accentColor: "#E11D48",
    },
  },
  golden_harbor: {
    road: {
      localName: "黄金大理石港道",
      shortName: "金石港道",
      specialty: "地中海蜜金石灰石镶拼，映衬日落余晖",
      bonusPct: 0,
      bonusTag: "金石港道",
      accentColor: "#D97706",
    },
    station: {
      localName: "黄金游艇港驿站",
      shortName: "港湾驿站",
      specialty: "黄铜拱廊与夕阳游艇码头入口",
      bonusPct: 0,
      bonusTag: "游艇门户",
      accentColor: "#B45309",
    },
    villa: {
      localName: "阿马尔菲崖顶别墅",
      shortName: "崖顶别墅",
      specialty: "金红陶瓦露台与柠檬庭院，云集高端常客",
      bonusPct: 0,
      bonusTag: "崖顶豪邸",
      accentColor: "#D97706",
    },
    cafe: {
      localName: "日落意式浓缩吧",
      shortName: "日落咖啡",
      specialty: "西西里柑橘美式与夕阳海景露台",
      bonusPct: 14,
      bonusTag: "夕阳特调 +14%",
      accentColor: "#D97706",
    },
    bakery: {
      localName: "地中海石窑披萨坊",
      shortName: "石窑烘焙",
      specialty: "橄榄油佛卡夏与黄金柑橘派，香气扑鼻",
      bonusPct: 14,
      bonusTag: "石窑金烤 +14%",
      accentColor: "#EA580C",
    },
    ramen: {
      localName: "金枪鱼海鲜面馆",
      shortName: "海鲜面馆",
      specialty: "远洋蓝鳍金枪鱼与龙虾高汤，顶级高客单",
      bonusPct: 18,
      bonusTag: "远洋海鲜 +18%",
      accentColor: "#D97706",
    },
    bookstore: {
      localName: "大航海古籍画廊",
      shortName: "航海画廊",
      specialty: "限量古海图、油画与黄金港口典藏书店",
      bonusPct: 14,
      bonusTag: "典藏画廊 +14%",
      accentColor: "#B45309",
    },
    park: {
      localName: "橘子海柏树花园",
      shortName: "柏树花园",
      specialty: "托斯卡纳柏树与黄金夕阳雕塑喷泉",
      bonusPct: 0,
      bonusTag: "日落花苑",
      accentColor: "#CA8A04",
    },
    boutique: {
      localName: "黄金港免税旗舰店",
      shortName: "港湾旗舰",
      specialty: "珍珠珠宝与高定礼服，全群岛顶级奢华商圈",
      bonusPct: 22,
      bonusTag: "免税高定 +22%",
      accentColor: "#D97706",
    },
    cinema: {
      localName: "黄金港星光大剧院",
      shortName: "星光剧院",
      specialty: "红毯首映歌剧与海港露天巨幕，场场爆满",
      bonusPct: 22,
      bonusTag: "红毯首映 +22%",
      accentColor: "#B45309",
    },
    onsen: {
      localName: "罗马黄金海景浴场",
      shortName: "黄金浴场",
      specialty: "拱门大理石恒温海景浴池，贵族级度假体验",
      bonusPct: 16,
      bonusTag: "罗马海浴 +16%",
      accentColor: "#D97706",
    },
    ferris: {
      localName: "橘子海夕阳摩天轮",
      shortName: "夕阳摩天轮",
      specialty: "在漫天橘红晚霞中仰望灯塔与远洋船队",
      bonusPct: 20,
      bonusTag: "橘海晚霞 +20%",
      accentColor: "#EA580C",
    },
    monument: {
      localName: "黄金灯塔大钟楼",
      shortName: "黄金钟楼",
      specialty: "镀金穹顶指引远洋船队，商王荣耀象征",
      bonusPct: 0,
      bonusTag: "商王金穹",
      accentColor: "#D97706",
    },
  },
};

export function getIslandBuildingTrait(
  islandId: IslandId,
  kind: TileKind
): IslandBuildingTrait {
  return (
    ISLAND_BUILDING_TRAITS[islandId]?.[kind] ||
    ISLAND_BUILDING_TRAITS.sunlit_main[kind]
  );
}

// ==========================================
// Deep-Sea Fishing Business System (24 Species · 5 Grades · Real Odds & Scores)
// ==========================================

export type FishingGroundId = "nearshore" | "sakura_reef" | "deep_ocean";
export type FishGrade = "D" | "C" | "B" | "A" | "S";
export type FishRarity = "常见" | "良品" | "稀罕" | "珍宝" | "传世";
export type FishBodyShape =
  | "slim"
  | "round"
  | "giant"
  | "ribbon"
  | "crab"
  | "lobster"
  | "octopus"
  | "shell";

export const FISH_GRADE_META: Record<
  FishGrade,
  {
    grade: FishGrade;
    label: FishRarity;
    badgeBg: string;
    badgeText: string;
    glow: string;
  }
> = {
  D: {
    grade: "D",
    label: "常见",
    badgeBg: "bg-slate-200/20",
    badgeText: "text-slate-200",
    glow: "rgba(203, 213, 225, 0.25)",
  },
  C: {
    grade: "C",
    label: "良品",
    badgeBg: "bg-sky-300/20",
    badgeText: "text-sky-200",
    glow: "rgba(125, 211, 252, 0.38)",
  },
  B: {
    grade: "B",
    label: "稀罕",
    badgeBg: "bg-emerald-300/20",
    badgeText: "text-emerald-200",
    glow: "rgba(110, 231, 183, 0.45)",
  },
  A: {
    grade: "A",
    label: "珍宝",
    badgeBg: "bg-violet-300/25",
    badgeText: "text-violet-200",
    glow: "rgba(196, 181, 253, 0.56)",
  },
  S: {
    grade: "S",
    label: "传世",
    badgeBg: "bg-amber-300/30",
    badgeText: "text-amber-200",
    glow: "rgba(253, 224, 71, 0.78)",
  },
};

export interface FishingGroundSpec {
  id: FishingGroundId;
  name: string;
  subtitle: string;
  costCash: number;
  baseDurationSec: number;
  minBoatLevel: number;
  accentColor: string;
  previewSpecies: string[];
  description: string;
}

export const FISHING_GROUNDS: FishingGroundSpec[] = [
  {
    id: "nearshore",
    name: "近海浅滩",
    subtitle: "沙丁 · 青花 · 银鲳",
    costCash: 120,
    baseDurationSec: 15,
    minBoatLevel: 1,
    accentColor: "#7DD3FC",
    previewSpecies: ["mackerel", "yellow_croaker_s", "silver_pomfret"],
    description: "水深二十米内的阳光浅滩。",
  },
  {
    id: "sakura_reef",
    name: "樱湾深礁",
    subtitle: "真鲷 · 石斑 · 龙虾",
    costCash: 350,
    baseDurationSec: 25,
    minBoatLevel: 2,
    accentColor: "#F9A8D4",
    previewSpecies: ["red_snapper", "sakura_shrimp", "ise_lobster"],
    description: "樱花岛外侧火山岩礁暖流带。",
  },
  {
    id: "deep_ocean",
    name: "黄金远洋",
    subtitle: "旗鱼 · 帝王蟹 · 金枪鱼",
    costCash: 750,
    baseDurationSec: 35,
    minBoatLevel: 3,
    accentColor: "#FDE047",
    previewSpecies: ["golden_marlin", "king_crab", "bluefin_king"],
    description: "外海深蓝洋流区，传世鱼王出没。",
  },
];

export interface FishingBoatLevelSpec {
  level: number;
  name: string;
  upgradeCost: number;
  yieldMult: number;
  rareBonusPct: number;
  speedMult: number;
  maxBoxes: number;
}

export const FISHING_BOAT_LEVELS: FishingBoatLevelSpec[] = [
  {
    level: 1,
    name: "木壳渔船",
    upgradeCost: 0,
    yieldMult: 1.0,
    rareBonusPct: 0,
    speedMult: 1.0,
    maxBoxes: 4,
  },
  {
    level: 2,
    name: "近海机动船",
    upgradeCost: 1400,
    yieldMult: 1.32,
    rareBonusPct: 16,
    speedMult: 1.15,
    maxBoxes: 5,
  },
  {
    level: 3,
    name: "深礁拖网船",
    upgradeCost: 3200,
    yieldMult: 1.72,
    rareBonusPct: 32,
    speedMult: 1.3,
    maxBoxes: 6,
  },
  {
    level: 4,
    name: "声呐远洋船",
    upgradeCost: 6500,
    yieldMult: 2.2,
    rareBonusPct: 50,
    speedMult: 1.5,
    maxBoxes: 7,
  },
  {
    level: 5,
    name: "旗舰远洋队",
    upgradeCost: 12000,
    yieldMult: 2.85,
    rareBonusPct: 72,
    speedMult: 1.75,
    maxBoxes: 8,
  },
];

export interface FishSpeciesSpec {
  id: string;
  name: string;
  grade: FishGrade;
  rarity: FishRarity;
  score: number;
  basePrice: number;
  weight: number; // Relative natural spawn weight inside its ground pool
  bodyShape: FishBodyShape;
  primaryColor: string;
  accentColor: string;
  grounds: FishingGroundId[];
  note: string;
}

export const FISH_SPECIES: FishSpeciesSpec[] = [
  // D 级 · 常见海产（6种）
  { id: "sardine", name: "远东沙丁鱼", grade: "D", rarity: "常见", score: 10, basePrice: 65, weight: 32, bodyShape: "slim", primaryColor: "#CBD5E1", accentColor: "#64748B", grounds: ["nearshore"], note: "成群巡游于表层水域，银鳞细密。" },
  { id: "mackerel", name: "晴空青花鱼", grade: "D", rarity: "常见", score: 14, basePrice: 85, weight: 28, bodyShape: "slim", primaryColor: "#93C5FD", accentColor: "#1E3A8A", grounds: ["nearshore"], note: "背部带深蓝波纹，近岸最稳妥的日常渔获。" },
  { id: "saury", name: "秋刀鱼", grade: "D", rarity: "常见", score: 15, basePrice: 92, weight: 25, bodyShape: "slim", primaryColor: "#E2E8F0", accentColor: "#334155", grounds: ["nearshore", "sakura_reef"], note: "身形修长如银刃，炭烤时脂香四溢。" },
  { id: "hairtail", name: "银带鱼", grade: "D", rarity: "常见", score: 18, basePrice: 108, weight: 22, bodyShape: "ribbon", primaryColor: "#E2E8F0", accentColor: "#94A3B8", grounds: ["nearshore", "sakura_reef"], note: "通体如锡箔反光，在日光水柱下格外醒目。" },
  { id: "yellow_croaker_s", name: "近海小黄鱼", grade: "D", rarity: "常见", score: 18, basePrice: 112, weight: 24, bodyShape: "round", primaryColor: "#FDE68A", accentColor: "#B45309", grounds: ["nearshore"], note: "腹侧泛着淡金光泽，蒜瓣肉质细嫩。" },
  { id: "sea_bass", name: "海鲈鱼", grade: "D", rarity: "常见", score: 22, basePrice: 126, weight: 20, bodyShape: "round", primaryColor: "#BAE6FD", accentColor: "#475569", grounds: ["nearshore", "sakura_reef"], note: "常出没于入海口与岩礁边，肉质紧实。" },

  // C 级 · 良品海鲜（6种）
  { id: "silver_pomfret", name: "晴空银鲳", grade: "C", rarity: "良品", score: 35, basePrice: 185, weight: 16, bodyShape: "round", primaryColor: "#F1F5F9", accentColor: "#38BDF8", grounds: ["nearshore", "sakura_reef"], note: "体扁如玉盘，清蒸即得鲜甜本味。" },
  { id: "turbot", name: "深水多宝鱼", grade: "C", rarity: "良品", score: 40, basePrice: 210, weight: 14, bodyShape: "round", primaryColor: "#D6C5A9", accentColor: "#785D42", grounds: ["nearshore", "sakura_reef"], note: "潜伏在细沙海底，裙边胶质丰厚。" },
  { id: "sakura_shrimp", name: "樱海甜虾", grade: "C", rarity: "良品", score: 45, basePrice: 240, weight: 15, bodyShape: "lobster", primaryColor: "#FBCFE8", accentColor: "#F472B6", grounds: ["sakura_reef"], note: "外壳透粉晶莹，入口微甜柔糯。" },
  { id: "sea_urchin", name: "太阳海星", grade: "C", rarity: "良品", score: 48, basePrice: 255, weight: 12, bodyShape: "shell", primaryColor: "#F59E0B", accentColor: "#FBBF24", grounds: ["nearshore", "sakura_reef"], note: "礁底多腕金橙海星。" },
  { id: "red_snapper", name: "樱湾真鲷", grade: "C", rarity: "良品", score: 52, basePrice: 288, weight: 14, bodyShape: "round", primaryColor: "#FCA5A5", accentColor: "#DC2626", grounds: ["nearshore", "sakura_reef"], note: "鱼鳞呈绯红色，海市极受欢迎的喜庆鱼种。" },
  { id: "grouper", name: "青斑石斑鱼", grade: "C", rarity: "良品", score: 58, basePrice: 315, weight: 12, bodyShape: "round", primaryColor: "#6EE7B7", accentColor: "#065F46", grounds: ["sakura_reef", "deep_ocean"], note: "隐匿于珊瑚洞穴，肉质爽滑弹牙。" },

  // B 级 · 稀罕海味（5种）
  { id: "king_mackerel", name: "蓝点马鲛鱼", grade: "B", rarity: "稀罕", score: 85, basePrice: 420, weight: 9, bodyShape: "slim", primaryColor: "#7DD3FC", accentColor: "#0369A1", grounds: ["sakura_reef", "deep_ocean"], note: "泳速极快的洄游猎手，鱼肉洁白肥厚。" },
  { id: "octopus", name: "长鳍鱿鱼", grade: "B", rarity: "稀罕", score: 92, basePrice: 455, weight: 8.5, bodyShape: "octopus", primaryColor: "#FB923C", accentColor: "#9A3412", grounds: ["sakura_reef", "deep_ocean"], note: "深海透明赤色长鳍鱿鱼。" },
  { id: "tiger_prawn", name: "深礁九节虾", grade: "B", rarity: "稀罕", score: 105, basePrice: 510, weight: 8, bodyShape: "lobster", primaryColor: "#FDBA74", accentColor: "#7C2D12", grounds: ["sakura_reef", "deep_ocean"], note: "体节斑纹清晰，个体硕大饱满。" },
  { id: "hairy_crab", name: "寒流红毛蟹", grade: "B", rarity: "稀罕", score: 118, basePrice: 580, weight: 7.5, bodyShape: "crab", primaryColor: "#F87171", accentColor: "#991B1B", grounds: ["sakura_reef", "deep_ocean"], note: "深礁低温带的珍味蟹种，蟹膏甘醇。" },
  { id: "big_croaker", name: "野生大黄鱼", grade: "B", rarity: "稀罕", score: 135, basePrice: 675, weight: 6.5, bodyShape: "round", primaryColor: "#FCD34D", accentColor: "#B45309", grounds: ["nearshore", "sakura_reef", "deep_ocean"], note: "通身鎏金，近海已极为罕见的珍贵鱼群。" },

  // A 级 · 珍宝海产（4种）
  { id: "ise_lobster", name: "伊势大龙虾", grade: "A", rarity: "珍宝", score: 210, basePrice: 890, weight: 4.5, bodyShape: "lobster", primaryColor: "#EF4444", accentColor: "#FDE047", grounds: ["sakura_reef", "deep_ocean"], note: "身披暗红甲壳与长须，宴席上的压轴海珍。" },
  { id: "black_abalone", name: "深礁黑金鲍", grade: "A", rarity: "珍宝", score: 245, basePrice: 1020, weight: 4.0, bodyShape: "shell", primaryColor: "#334155", accentColor: "#38BDF8", grounds: ["sakura_reef", "deep_ocean"], note: "吸附于深海岩壁十年以上，壳内泛虹彩。" },
  { id: "pearl_oyster", name: "南洋金珠贝", grade: "A", rarity: "珍宝", score: 280, basePrice: 1180, weight: 3.6, bodyShape: "shell", primaryColor: "#FDE68A", accentColor: "#D97706", grounds: ["sakura_reef", "deep_ocean"], note: "偶有温润金色海珠蕴藏其中，价值连城。" },
  { id: "king_crab", name: "远洋帝王蟹", grade: "A", rarity: "珍宝", score: 340, basePrice: 1380, weight: 3.2, bodyShape: "crab", primaryColor: "#DC2626", accentColor: "#F59E0B", grounds: ["deep_ocean"], note: "步足修长威武，深海蟹类中的翘楚。" },

  // S 级 · 传世鱼王（3种）
  { id: "golden_marlin", name: "黄金剑旗鱼", grade: "S", rarity: "传世", score: 520, basePrice: 1880, weight: 1.6, bodyShape: "giant", primaryColor: "#FDE047", accentColor: "#0284C7", grounds: ["deep_ocean"], note: "长吻如矛、鳍展似帆，跃出夕阳海面的远洋王者。" },
  { id: "oarfish", name: "深海长帆旗鱼", grade: "S", rarity: "传世", score: 720, basePrice: 2450, weight: 1.1, bodyShape: "giant", primaryColor: "#38BDF8", accentColor: "#1D4ED8", grounds: ["sakura_reef", "deep_ocean"], note: "高帆如翼的深海迅捷鱼王。" },
  { id: "bluefin_king", name: "蓝鳍金枪鱼王", grade: "S", rarity: "传世", score: 1000, basePrice: 3200, weight: 0.9, bodyShape: "giant", primaryColor: "#38BDF8", accentColor: "#1E3A8A", grounds: ["deep_ocean"], note: "百斤以上的深蓝巨物，鱼市开拍即刷新全岛纪录。" },
];

export interface FishingCatchItem {
  speciesId: string;
  name: string;
  grade: FishGrade;
  rarity: FishRarity;
  score: number;
  count: number;
  unitPrice: number;
  totalValue: number;
}

export interface FishingVoyage {
  groundId: FishingGroundId;
  startedAt: number;
  endsAt: number;
  cost: number;
}

export interface FishingState {
  boatLevel: number;
  activeVoyage: FishingVoyage | null;
  freshSupplyUntilDay: number;
  totalTrips: number;
  totalEarned: number;
  totalScore: number;
  discoveredSpecies: string[];
  lastCatch: {
    groundName: string;
    items: FishingCatchItem[];
    totalValue: number;
    totalScore: number;
    repBonus: number;
    claimedAt: number;
  } | null;
}

export function createDefaultFishingState(): FishingState {
  return {
    boatLevel: 1,
    activeVoyage: null,
    freshSupplyUntilDay: 0,
    totalTrips: 0,
    totalEarned: 0,
    totalScore: 0,
    discoveredSpecies: [],
    lastCatch: null,
  };
}

export function getFishingVoyageDurationMs(
  groundId: FishingGroundId,
  boatLevel: number
): number {
  const ground = FISHING_GROUNDS.find((g) => g.id === groundId) || FISHING_GROUNDS[0];
  const boat =
    FISHING_BOAT_LEVELS[Math.max(0, Math.min(FISHING_BOAT_LEVELS.length - 1, boatLevel - 1))];
  return Math.max(6000, Math.round((ground.baseDurationSec / boat.speedMult) * 1000));
}

export function getFishEffectiveWeight(
  species: FishSpeciesSpec,
  boatLevel: number
): number {
  const boat =
    FISHING_BOAT_LEVELS[Math.max(0, Math.min(FISHING_BOAT_LEVELS.length - 1, boatLevel - 1))];
  const r = boat.rareBonusPct / 100;
  if (species.grade === "D") return species.weight;
  if (species.grade === "C") return species.weight * (1 + r * 0.35);
  if (species.grade === "B") return species.weight * (1 + r * 0.75);
  if (species.grade === "A") return species.weight * (1 + r * 1.25);
  return species.weight * (1 + r * 1.8); // S grade scales best with boat upgrades!
}

export function getFishingGroundGradeOdds(
  groundId: FishingGroundId,
  boatLevel: number
): { grade: FishGrade; label: FishRarity; pct: number }[] {
  const pool = FISH_SPECIES.filter((s) => s.grounds.includes(groundId));
  const totals: Record<FishGrade, number> = { D: 0, C: 0, B: 0, A: 0, S: 0 };
  let sum = 0;
  for (const sp of pool) {
    const w = getFishEffectiveWeight(sp, boatLevel);
    totals[sp.grade] += w;
    sum += w;
  }
  return (["D", "C", "B", "A", "S"] as FishGrade[])
    .filter((g) => totals[g] > 0)
    .map((g) => ({
      grade: g,
      label: FISH_GRADE_META[g].label,
      pct: sum > 0 ? Number(((totals[g] / sum) * 100).toFixed(1)) : 0,
    }));
}

export function pickWeightedFish(
  groundId: FishingGroundId,
  boatLevel: number
): FishSpeciesSpec {
  const pool = FISH_SPECIES.filter((s) => s.grounds.includes(groundId));
  const weights = pool.map((s) => getFishEffectiveWeight(s, boatLevel));
  const totalW = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * totalW;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[0] || FISH_SPECIES[0];
}

export function rollFishingHaul(
  groundId: FishingGroundId,
  boatLevel: number
): { items: FishingCatchItem[]; totalValue: number; totalScore: number; repBonus: number } {
  const boat =
    FISHING_BOAT_LEVELS[Math.max(0, Math.min(FISHING_BOAT_LEVELS.length - 1, boatLevel - 1))];

  const map = new Map<string, FishingCatchItem>();
  const rolls = boat.maxBoxes;
  for (let i = 0; i < rolls; i++) {
    const sp = pickWeightedFish(groundId, boatLevel);
    const unitPrice = Math.round(sp.basePrice * (0.92 + Math.random() * 0.2));
    const cur = map.get(sp.id);
    if (cur) {
      cur.count += 1;
      cur.totalValue = Math.round(cur.count * cur.unitPrice * boat.yieldMult);
    } else {
      map.set(sp.id, {
        speciesId: sp.id,
        name: sp.name,
        grade: sp.grade,
        rarity: sp.rarity,
        score: sp.score,
        count: 1,
        unitPrice,
        totalValue: Math.round(unitPrice * boat.yieldMult),
      });
    }
  }

  const items = Array.from(map.values()).sort((a, b) => b.score * b.count - a.score * a.count);
  const totalValue = items.reduce((sum, it) => sum + it.totalValue, 0);
  const totalScore = items.reduce((sum, it) => sum + it.score * it.count, 0);
  const hasS = items.some((it) => it.grade === "S");
  const hasA = items.some((it) => it.grade === "A");
  const repBonus = hasS ? 3 : hasA ? 2 : 1;
  return { items, totalValue, totalScore, repBonus };
}
