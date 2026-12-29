import type {
  CellState,
  FishingState,
  IslandId,
  PricingTier,
  TileKind,
  TownEvent,
  TownThemeId,
  WeatherId,
} from "@/lib/game-config";

export interface CellAnalysisDTO {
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

export interface IslandSummaryDTO {
  id: IslandId;
  name: string;
  unlocked: boolean;
  landTier: number;
  shopCount: number;
  buildingCount: number;
  cleared: boolean;
  canUnlock: boolean;
  prereqIslandName: string | null;
  projectedProfit: number;
  grid: CellState[];
}

export interface TownDTO {
  id: string;
  name: string;
  motto: string;
  activeIsland: IslandId;
  islands: IslandSummaryDTO[];
  fishing: FishingState;
  likedTownsToday: string[];
  day: number;
  cash: number;
  reputation: number;
  weather: WeatherId;
  landTier: number;
  festivalActive: boolean;
  monumentUnlocked: boolean;
  completedMilestones: string[];
  unlockedThemes: TownThemeId[];
  activeEvent: TownEvent | null;
  lastReport: DayReportDTO | null;
  netWorth: number;
  grid: CellState[];
  analysis: {
    cells: CellAnalysisDTO[];
    roadNetworkIndices: number[];
    totalVisitors: number;
    totalExpectedRevenue: number;
    totalDailyCost: number;
    totalExpectedProfit: number;
    connectedShops: number;
    townRank: {
      level: number;
      title: string;
      minNetWorth: number;
      bonusVisitors: number;
    };
  };
}

export interface DayReportDTO {
  day: number;
  weatherName: string;
  totalVisitors: number;
  totalRevenue: number;
  totalCost: number;
  netProfit: number;
  repDelta: number;
  shopEarnings: {
    cellIndex: number;
    name: string;
    revenue: number;
    mood: string;
  }[];
  newlyCompleted: { id: string; title: string; rewardCash: number }[];
}

export interface CreditPackageDTO {
  id: string;
  name: string;
  tagline: string;
  credits_amount: number;
  bonus_credits: number;
  price_cents: number;
  currency: string;
  badge: string | null;
}

export interface GameSnapshot {
  authenticated: boolean;
  user?: {
    id: string;
    username: string;
    email: string;
    role: "player" | "admin";
    credits: number;
    activeTheme: TownThemeId;
  };
  town?: TownDTO;
  packages: CreditPackageDTO[];
  recentLogs?: {
    id: string;
    day: number;
    type: string;
    summary: string;
    delta_cash: number;
    created_at: string;
  }[];
  creditLedger?: {
    id: string;
    delta: number;
    balance_after: number;
    reason_code: string;
    description: string;
    created_at: string;
  }[];
  orders?: {
    id: string;
    package_id: string;
    package_name: string;
    amount_cents: number;
    currency: string;
    credits_to_grant: number;
    provider: string;
    status: string;
    created_at: string;
    paid_at: string | null;
  }[];
  leaderboard: {
    town_name: string;
    username: string;
    day: number;
    reputation: number;
    net_worth: number;
    land_tier: number;
  }[];
}
