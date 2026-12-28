export type TileKind =
  | "road"
  | "station"
  | "cafe"
  | "bakery"
  | "ramen"
  | "bookstore"
  | "park"
  | "boutique"
  | "cinema"
  | "monument";

export type PricingTier = "budget" | "standard" | "premium";

export type WeatherId =
  | "sunny"
  | "weekend_fair"
  | "light_rain"
  | "sakura_feast"
  | "payday_boom";

export type TownThemeId = "daylight" | "sunset" | "sakura";

export const GRID_SIZE = 10; // 10x10 full island (100 tiles)

export interface TileDef {
  kind: TileKind;
  name: string;
  shortName: string;
  category: "道路" | "餐饮" | "零售" | "休闲" | "景观";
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
  cafe: ["街角咖啡馆", "双层露台咖啡洋馆", "皇家臻选咖啡殿堂"],
  bakery: ["手作面包房", "暖窑烘焙工坊", "金牌欧风烘焙总店"],
  ramen: ["和风拉面屋", "灯笼和风拉面馆", "名门豚骨拉面总本店"],
  bookstore: ["独立书店", "藤蔓花园书社", "晴空穹顶藏书阁"],
  boutique: ["潮流百货", "霓虹橱窗精品馆", "晴空皇冠旗舰百货"],
  cinema: ["复古电影院", "红毯星光影城", "黄金大剧院"],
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
  cafe: {
    kind: "cafe",
    name: "街角咖啡馆",
    shortName: "咖啡馆",
    category: "餐饮",
    buildCost: 650,
    dailyRent: 55,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 38,
    baseCapacityPerStaff: 26,
    visitorAttraction: 5,
    comboHint: "紧邻【独立书店】组成文艺街区 +25%，紧邻【公园】+20%",
    description: "条纹遮阳棚与露天咖啡座，街区人气常青树。",
  },
  bakery: {
    kind: "bakery",
    name: "手作面包房",
    shortName: "面包房",
    category: "餐饮",
    buildCost: 750,
    dailyRent: 65,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 46,
    baseCapacityPerStaff: 26,
    visitorAttraction: 5,
    comboHint: "紧邻【和风拉面屋】组成美食街 +25%，香气吸引过路行人",
    description: "烟囱飘着麦香的暖黄窑烤面包屋，回头客极多。",
  },
  ramen: {
    kind: "ramen",
    name: "和风拉面屋",
    shortName: "拉面屋",
    category: "餐饮",
    buildCost: 980,
    dailyRent: 85,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 60,
    baseCapacityPerStaff: 28,
    visitorAttraction: 7,
    comboHint: "紧邻【面包房】或【咖啡馆】美食联动 +25%，美食节大爆发",
    description: "红灯笼暖帘的深夜豚骨拉面馆，客单与翻台率俱佳。",
  },
  bookstore: {
    kind: "bookstore",
    name: "独立书店",
    shortName: "独立书店",
    category: "零售",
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
    category: "景观",
    buildCost: 600,
    dailyRent: 35,
    maxLevel: 1,
    isShop: false,
    needsRoad: false,
    baseTicket: 0,
    baseCapacityPerStaff: 0,
    visitorAttraction: 6,
    comboHint: "给上下左右 4 格所有店铺 +20% 营业额，并持续提升好评",
    description: "摇曳樱树与清凉喷泉，逛累的行人最爱在这里打卡歇脚。",
  },
  boutique: {
    kind: "boutique",
    name: "潮流百货",
    shortName: "潮流百货",
    category: "零售",
    buildCost: 2200,
    dailyRent: 175,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 132,
    baseCapacityPerStaff: 30,
    visitorAttraction: 10,
    comboHint: "紧邻【复古影院】或【咖啡馆】形成繁华商圈 +25%",
    description: "两层玻璃橱窗与彩旗楼顶，商店街的营收支柱。",
  },
  cinema: {
    kind: "cinema",
    name: "复古电影院",
    shortName: "电影院",
    category: "休闲",
    buildCost: 3200,
    dailyRent: 235,
    maxLevel: 3,
    isShop: true,
    needsRoad: true,
    baseTicket: 188,
    baseCapacityPerStaff: 34,
    visitorAttraction: 14,
    comboHint: "紧邻【潮流百货】或【公园】+25%，雨天/周末场场爆满",
    description: "霓虹跑马灯招牌与红毯门廊，带来全街最高客单与巨量人流。",
  },
  monument: {
    kind: "monument",
    name: "晴空钟楼地标",
    shortName: "晴空钟楼",
    category: "景观",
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
  "cafe",
  "bakery",
  "ramen",
  "bookstore",
  "park",
  "boutique",
  "cinema",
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
