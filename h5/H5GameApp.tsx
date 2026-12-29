import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BellRing,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  FastForward,
  Heart,
  HelpCircle,
  Landmark,
  LogOut,
  Maximize2,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Ship,
  Sparkles,
  Star,
  Store,
  Ticket,
  Trash2,
  Trophy,
  UserCircle2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  BUILDABLE_KINDS,
  CREDIT_SERVICES,
  getBuildingStageName,
  getDemolishRefund,
  getIslandBuildingTrait,
  ISLAND_CLEAR_REQUIREMENTS,
  ISLANDS,
  LAND_TIERS,
  LEVEL_VISUAL_PREVIEW,
  MILESTONES,
  PRICING_TIERS,
  TILES,
  TOWN_THEMES,
  WEATHERS,
  ZONE_TABS,
  type FishingGroundId,
  type PricingTier,
  type TileKind,
  type TownThemeId,
  type ZoneCategory,
} from "@/lib/game-config";
import {
  applyLocalAction,
  buildTownDTO,
  computeNetWorth,
  createInitialLocalSave,
  type LocalSaveState,
} from "@/lib/local-game-engine";
import {
  detectTapCapabilities,
  taptapBridge,
  type AccountProfile,
  type TapAchievementKey,
} from "@/lib/taptap-bridge";
import {
  SunlitTownCanvas,
  type InteractEntityEvent,
  type TownFxEvent,
} from "@/components/SunlitTownCanvas";
import { TownThumbIcon } from "@/components/TownThumbIcon";
import { TownGuideTour } from "@/components/TownGuideTour";
import { ShopOverviewModal } from "@/components/ShopOverviewModal";
import { FishingModal } from "@/components/FishingModal";
import type { DayReportDTO } from "@/components/types";
import { sfx } from "@/lib/sfx";

type OverlayDrawer =
  | null
  | "festival"
  | "leaderboard"
  | "achievements"
  | "expand"
  | "account"
  | "shops"
  | "fishing";

const ACHIEVEMENT_LIST: { id: TapAchievementKey; title: string; desc: string }[] = [
  { id: "ms_shops_5", title: "初露锋芒", desc: "在步行街旁开满 5 家营业店铺" },
  { id: "ms_staff_hire", title: "招募帮手", desc: "为任意店铺招入第 2 名店员" },
  { id: "ms_day_2", title: "首日开业", desc: "完成第 1 个营业日结算" },
  { id: "ms_expand_1", title: "商圈扩建", desc: "将商业街版图扩建至 8×8 地块" },
  { id: "ms_expand_2", title: "都会全岛", desc: "将商业街版图扩建至 10×10 全岛" },
  { id: "ms_profit_2500", title: "日进斗金", desc: "单日净赚突破 ¥2,500" },
];

function loadOrCreateSaveForAccount(profile: AccountProfile): LocalSaveState {
  const existing = taptapBridge.loadLocal<LocalSaveState>(profile.accountId);
  if (existing && Array.isArray(existing.grid) && existing.grid.length === 100) {
    return { ...existing, ownerName: profile.nickName || existing.ownerName };
  }
  const fresh = createInitialLocalSave();
  fresh.ownerName = profile.nickName || fresh.ownerName;
  taptapBridge.saveLocal(fresh, profile.accountId);
  return fresh;
}

export function H5GameApp() {
  const [account, setAccount] = useState<AccountProfile>(() =>
    taptapBridge.init()
  );
  const [knownAccounts, setKnownAccounts] = useState<AccountProfile[]>(() =>
    taptapBridge.listKnownAccounts()
  );
  const [newSlotName, setNewSlotName] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const [save, setSave] = useState<LocalSaveState>(() =>
    loadOrCreateSaveForAccount(taptapBridge.getActiveAccount())
  );

  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [armedKind, setArmedKind] = useState<TileKind | null>(null);
  const [movingFromCell, setMovingFromCell] = useState<number | null>(null);
  const [liveShopEarned, setLiveShopEarned] = useState<Record<number, number>>(
    {}
  );
  const liveDirtyRef = useRef(false);
  const [hoveredDock, setHoveredDock] = useState<TileKind | null>(null);
  const [drawer, setDrawer] = useState<OverlayDrawer>(null);
  const [zoom, setZoom] = useState<number>(() =>
    typeof window !== "undefined" && window.innerWidth < 768 ? 0.8 : 1.0
  );
  const [simSpeed, setSimSpeed] = useState<0 | 1 | 2>(1);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [dayReceipt, setDayReceipt] = useState<DayReportDTO | null>(null);
  const [fxBatch, setFxBatch] = useState<TownFxEvent[]>([]);
  const [topCollapsed, setTopCollapsed] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(false);
  const [dockZone, setDockZone] = useState<"全部" | ZoneCategory>("全部");
  const [showShopHud, setShowShopHud] = useState<boolean>(true);
  const [rushWaveTick, setRushWaveTick] = useState<number>(0);
  const [bellCooldown, setBellCooldown] = useState<number>(0);
  const [fishingNow, setFishingNow] = useState<number>(() => Date.now());
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    try {
      const acc = taptapBridge.getActiveAccount();
      const done = localStorage.getItem(`sunlit_tutorial_done_v1::${acc.accountId}`);
      return done !== "1";
    } catch {
      return true;
    }
  });
  const [tutorialStep, setTutorialStep] = useState<number>(0);
  const [hasInspectedShop, setHasInspectedShop] = useState<boolean>(false);

  useEffect(() => {
    if (!save.fishing?.activeVoyage) return;
    const timer = window.setInterval(() => setFishingNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [save.fishing?.activeVoyage]);

  const fxCounterRef = useRef(1);
  const sessionStartRef = useRef(0);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  // Initialize TapTap services, verify session & pull active account's cloud save safely
  useEffect(() => {
    sessionStartRef.current = Date.now();
    taptapBridge.init();
    taptapBridge.checkSessionOnStartup((validProfile) => {
      setAccount(validProfile);
      setKnownAccounts(taptapBridge.listKnownAccounts());
    });
    taptapBridge.syncCloudOnStartup<LocalSaveState>(saveRef.current, (cloudSave) => {
      if (Array.isArray(cloudSave.grid) && cloudSave.grid.length === 100) {
        setSave(cloudSave);
        setToast({ type: "ok", text: "已从 TapTap 云存档同步当前账号进度" });
      }
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (movingFromCell !== null) setMovingFromCell(null);
        else if (armedKind) setArmedKind(null);
        else if (drawer) setDrawer(null);
        else if (dayReceipt) setDayReceipt(null);
        else if (selectedCell !== null) setSelectedCell(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [movingFromCell, armedKind, drawer, dayReceipt, selectedCell]);

  // Periodically flush live visitor sales to localStorage / TapTap cloud
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!liveDirtyRef.current) return;
      liveDirtyRef.current = false;
      taptapBridge.saveLocal(saveRef.current, taptapBridge.getActiveAccount().accountId);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  function handleShopSale(cellIndex: number, amount: number) {
    setLiveShopEarned((prev) => ({
      ...prev,
      [cellIndex]: (prev[cellIndex] || 0) + amount,
    }));
    liveDirtyRef.current = true;
    setSave((prev) => applyLocalAction(prev, { action: "live_sale", amount }).next);
  }

  useEffect(() => {
    if (bellCooldown <= 0) return;
    const t = window.setTimeout(() => {
      setBellCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [bellCooldown]);

  function handleInteractEntity(ev: InteractEntityEvent) {
    if (ev.kind === "tourist") sfx.click();
    else sfx.coin();
    if (ev.kind !== "tourist") {
      setToast({ type: "ok", text: ev.label });
    }
    liveDirtyRef.current = true;
    setSave((prev) =>
      applyLocalAction(prev, { action: "interact_reward", ...ev }).next
    );
  }

  function handleRingBell() {
    if (bellCooldown > 0) return;
    sfx.coin();
    setRushWaveTick((n) => n + 1);
    setBellCooldown(20);
    setToast({
      type: "ok",
      text: "摇响招财铃！大批游客涌入步行街热购中～",
    });
    handleInteractEntity({
      kind: "tourist",
      cashDelta: 60,
      repDelta: 0,
      creditDelta: 0,
      label: "摇铃揽客热潮",
    });
  }

  const town = useMemo(() => buildTownDTO(save), [save]);
  const tapCaps = useMemo(() => detectTapCapabilities(), []);

  function pushFxList(
    items: { cellIndex: number; text: string; color: string; burst?: boolean }[]
  ) {
    setFxBatch(
      items.map((it) => {
        fxCounterRef.current += 1;
        return {
          id: fxCounterRef.current,
          cellIndex: it.cellIndex,
          text: it.text,
          color: it.color,
          burst: it.burst ?? true,
        };
      })
    );
  }

  function persistAndSync(nextState: LocalSaveState, shouldSubmitScore: boolean) {
    const elapsed =
      sessionStartRef.current > 0
        ? Math.floor((Date.now() - sessionStartRef.current) / 1000)
        : 0;
    const totalPlay = (nextState.playSeconds || 0) + elapsed;
    const netWorth = computeNetWorth(nextState);
    taptapBridge.saveProgress(
      { ...nextState, playSeconds: totalPlay },
      `${nextState.townName} · 第${nextState.day}天 · 资产¥${netWorth.toLocaleString()}`,
      totalPlay
    );
    if (shouldSubmitScore) {
      taptapBridge.submitScore(netWorth);
    }
  }

  function runAction(
    payload: Record<string, unknown>,
    fx?: { cellIndex: number; text: string; color: string; burst?: boolean }
  ) {
    setToast(null);
    const outcome = applyLocalAction(saveRef.current, payload);
    if (outcome.error) {
      sfx.alert();
      setToast({ type: "err", text: outcome.error });
      return;
    }

    setSave(outcome.next);

    // Unlock any newly reached TapTap Achievements!
    for (const m of outcome.newlyCompleted) {
      if (m.id in {
        ms_shops_5: 1,
        ms_staff_hire: 1,
        ms_day_2: 1,
        ms_expand_1: 1,
        ms_expand_2: 1,
        ms_profit_2500: 1,
      }) {
        taptapBridge.unlockAchievement(m.id as TapAchievementKey);
      }
    }

    const isSettle = payload.action === "settle_day";
    persistAndSync(outcome.next, isSettle || outcome.newlyCompleted.length > 0);

    if (isSettle && outcome.report) {
      sfx.coin();
      setLiveShopEarned({});
      setDayReceipt(outcome.report);
      const fxs = outcome.report.shopEarnings.map((se) => ({
        cellIndex: se.cellIndex,
        text: `+¥${se.revenue}`,
        color: "#FDE047",
        burst: true,
      }));
      if (fxs.length > 0) pushFxList(fxs);
      if (outcome.newlyCompleted.length > 0) {
        const m = outcome.newlyCompleted[0];
        setToast({
          type: "ok",
          text: `达成「${m.title}」+¥${m.rewardCash}、+${m.rewardTokens} 庆典券`,
        });
      }
    } else {
      if (fx) pushFxList([fx]);
      if (outcome.newlyCompleted.length > 0) {
        sfx.coin();
        const m = outcome.newlyCompleted[0];
        setToast({
          type: "ok",
          text: `达成「${m.title}」+¥${m.rewardCash}、+${m.rewardTokens} 庆典券`,
        });
      } else if (payload.action === "demolish") {
        sfx.coin();
        const lastLog = outcome.next.logs[0];
        setToast({
          type: "ok",
          text: lastLog
            ? `${lastLog.summary}，自动换成金币 +¥${lastLog.delta_cash}`
            : "已拆除并自动换成金币",
        });
      } else if (payload.action === "move") {
        setToast({ type: "ok", text: "已更新建筑/步行街位置" });
      } else if (payload.action === "unlock_island") {
        sfx.cycle();
        setLiveShopEarned({});
        setSelectedCell(null);
        setToast({ type: "ok", text: "全新海岛开辟成功！已扬帆登岛，快规划新商圈吧" });
      } else if (payload.action === "switch_island") {
        setLiveShopEarned({});
        setSelectedCell(null);
        setToast({ type: "ok", text: "已扬帆切换至目标海岛" });
      } else if (payload.action === "update_town_profile") {
        setToast({ type: "ok", text: "已保存当前岛屿名牌与迎宾标语！" });
      } else if (payload.action === "like_rival_town") {
        sfx.coin();
        setToast({ type: "ok", text: "送花点赞成功！收到邻街互访礼 +¥150、口碑 +1" });
      } else if (payload.action === "expand_land") {
        sfx.cycle();
        setToast({ type: "ok", text: "外围草地已开放，可以继续向外扩建了" });
      } else if (payload.action === "festival_fireworks") {
        setToast({ type: "ok", text: "烟花祭已开启，今日全街客流翻倍" });
      }
    }
  }

  function handleMoveCell(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) {
      setMovingFromCell(null);
      return;
    }
    const dstOccupied = Boolean(saveRef.current.grid[toIndex]?.kind);
    sfx.build();
    setMovingFromCell(null);
    setLiveShopEarned((prev) => {
      const next = { ...prev };
      const a = next[fromIndex] || 0;
      const b = next[toIndex] || 0;
      if (b > 0) next[fromIndex] = b;
      else delete next[fromIndex];
      if (a > 0) next[toIndex] = a;
      else delete next[toIndex];
      return next;
    });
    runAction(
      { action: "move", fromIndex, toIndex },
      {
        cellIndex: toIndex,
        text: dstOccupied ? "已互换位置" : "已搬迁至此",
        color: "#38BDF8",
        burst: true,
      }
    );
    setSelectedCell(toIndex);
  }

  function handlePlaceArmed(cellIndex: number) {
    if (!armedKind) return;
    const def = TILES[armedKind];
    sfx.build();
    runAction(
      { action: "build", cellIndex, kind: armedKind },
      {
        cellIndex,
        text: def.buildCost > 0 ? `${def.shortName} -¥${def.buildCost}` : `建成${def.shortName}`,
        color: "#FDE047",
        burst: armedKind !== "road",
      }
    );
    if (armedKind !== "road") {
      setSelectedCell(cellIndex);
      if (saveRef.current.cash < def.buildCost * 2) setArmedKind(null);
    }
  }

  function handleOpenLeaderboard() {
    sfx.click();
    if (!taptapBridge.openLeaderboard()) {
      setDrawer("leaderboard");
    }
  }

  function handleOpenAchievements() {
    sfx.click();
    if (!taptapBridge.showAchievements()) {
      setDrawer("achievements");
    }
  }

  function activateProfile(profile: AccountProfile, message: string) {
    setAccount(profile);
    setKnownAccounts(taptapBridge.listKnownAccounts());
    const isolated = loadOrCreateSaveForAccount(profile);
    setSave(isolated);
    setSelectedCell(null);
    setArmedKind(null);
    setMovingFromCell(null);
    setLiveShopEarned({});
    setDayReceipt(null);
    setToast({ type: "ok", text: message });
    if (profile.provider === "taptap") {
      taptapBridge.syncCloudOnStartup<LocalSaveState>(isolated, (cloudSave) => {
        if (Array.isArray(cloudSave.grid) && cloudSave.grid.length === 100) {
          setSave(cloudSave);
          setToast({ type: "ok", text: `已同步「${profile.nickName}」的 TapTap 云存档` });
        }
      });
    }
  }

  async function handleTapTapOneClickLogin() {
    sfx.click();
    setLoginBusy(true);
    setToast(null);
    try {
      const authEndpoint =
        (import.meta as unknown as { env?: Record<string, string> }).env
          ?.VITE_TAPTAP_AUTH_ENDPOINT || undefined;
      const res = await taptapBridge.loginWithTapTap(authEndpoint);
      if (!res.ok || !res.profile) {
        sfx.alert();
        setToast({
          type: "err",
          text: res.error || "请在 TapTap 客户端内使用官方一键登录",
        });
        return;
      }
      sfx.cycle();
      activateProfile(
        res.profile,
        `TapTap 一键登录成功：欢迎 ${res.profile.nickName}`
      );
      setDrawer(null);
    } finally {
      setLoginBusy(false);
    }
  }

  function handleSwitchKnownAccount(profile: AccountProfile) {
    sfx.click();
    const switched = taptapBridge.switchAccount(profile);
    activateProfile(switched, `已切换至独立账号「${switched.nickName}」`);
    setDrawer(null);
  }

  function handleCreateLocalAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!newSlotName.trim()) return;
    sfx.click();
    const created = taptapBridge.createLocalAccount(newSlotName);
    setNewSlotName("");
    activateProfile(created, `已新建独立账号「${created.nickName}」并开启新街区`);
    setDrawer(null);
  }

  function handleLogoutToGuest() {
    sfx.click();
    const guest = taptapBridge.logoutToGuest();
    activateProfile(guest, "已退出当前账号，切回本地游客独立存档");
    setDrawer(null);
  }

  function closeTutorial() {
    sfx.click();
    setTutorialOpen(false);
    try {
      localStorage.setItem(`sunlit_tutorial_done_v1::${account.accountId}`, "1");
    } catch {
      // ignore
    }
  }

  function handleRestartTown() {
    sfx.click();
    const fresh = createInitialLocalSave();
    fresh.ownerName = account.nickName;
    setSave(fresh);
    setSelectedCell(null);
    setArmedKind(null);
    setMovingFromCell(null);
    setLiveShopEarned({});
    setDayReceipt(null);
    setDrawer(null);
    taptapBridge.saveLocal(fresh, account.accountId);
    setToast({ type: "ok", text: `已为「${account.nickName}」开启全新商店街` });
  }

  const weatherDef = WEATHERS[town.weather] || WEATHERS.sunny;
  const currentMilestone = MILESTONES.find(
    (m) => !town.completedMilestones.includes(m.id)
  );
  const nextLandTier =
    town.landTier < LAND_TIERS.length - 1 ? LAND_TIERS[town.landTier + 1] : null;
  const allDockKinds: TileKind[] = town.monumentUnlocked
    ? [...BUILDABLE_KINDS, "monument"]
    : BUILDABLE_KINDS;
  const dockKinds: TileKind[] =
    dockZone === "全部"
      ? allDockKinds
      : allDockKinds.filter((k) => TILES[k].category === dockZone);

  const inspectedCell = selectedCell !== null ? town.analysis.cells[selectedCell] : null;
  const inspectedDef = inspectedCell?.kind ? TILES[inspectedCell.kind] : null;
  const movingSourceCell =
    movingFromCell !== null ? town.grid[movingFromCell] : null;
  const movingSourceDef = movingSourceCell?.kind
    ? TILES[movingSourceCell.kind]
    : null;
  const demolishRefund =
    inspectedCell?.kind
      ? getDemolishRefund(inspectedCell.kind, inspectedCell.level)
      : 0;
  const upgradeCost =
    inspectedDef && inspectedCell && inspectedCell.level < inspectedDef.maxLevel
      ? Math.round(inspectedDef.buildCost * Math.pow(1.45, inspectedCell.level))
      : null;
  const hireCost =
    inspectedDef?.isShop && inspectedCell && inspectedCell.staff < 3
      ? 350 * inspectedCell.staff
      : null;

  const localRivals = useMemo(
    () =>
      [
        { name: save.townName, owner: save.ownerName, day: save.day, worth: town.netWorth, isSelf: true },
        { name: "浅草晴空步行街", owner: "森田咖啡馆长", day: 14, worth: 52400, isSelf: false },
        { name: "南风烘焙美食巷", owner: "面包师小满", day: 10, worth: 31500, isSelf: false },
        { name: "银杏书香小街", owner: "林老板", day: 6, worth: 18600, isSelf: false },
      ].sort((a, b) => b.worth - a.worth),
    [save.townName, save.ownerName, save.day, town.netWorth]
  );

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden select-none">
      <SunlitTownCanvas
        town={town}
        theme={save.activeTheme}
        selectedCell={selectedCell}
        armedKind={armedKind}
        movingFromCell={movingFromCell}
        zoom={zoom}
        simSpeed={simSpeed}
        fxBatch={fxBatch}
        liveShopEarned={liveShopEarned}
        rushWaveTick={rushWaveTick}
        onSelectCell={(idx) => {
          sfx.click();
          setSelectedCell(idx);
          setDayReceipt(null);
          if (idx !== null) {
            const c = town.analysis.cells[idx];
            if (c?.kind && c.kind !== "road") setHasInspectedShop(true);
          }
        }}
        onPlaceArmed={handlePlaceArmed}
        onCancelArmed={() => {
          sfx.click();
          setArmedKind(null);
        }}
        onMoveCell={handleMoveCell}
        onCancelMove={() => {
          sfx.click();
          setMovingFromCell(null);
        }}
        onShopSale={handleShopSale}
        onInteractEntity={handleInteractEntity}
        onOpenFishing={() => {
          sfx.click();
          setDrawer("fishing");
        }}
        onSelectNeighborIsland={(islandId, unlocked, canUnlock) => {
          sfx.cycle();
          if (unlocked) {
            if (islandId !== town.activeIsland) {
              runAction({ action: "switch_island", islandId });
            }
          } else if (canUnlock) {
            runAction({
              action: "unlock_island",
              islandId,
              useCredits: false,
            });
          } else {
            const targetSummary = town.islands.find((i) => i.id === islandId);
            const prevName = targetSummary?.prereqIslandName || "上一座岛屿";
            setToast({
              type: "err",
              text: `「${ISLANDS[islandId].name}」待开辟：请先打通「${prevName}」（扩建满 10×10 且建成 ≥ ${ISLAND_CLEAR_REQUIREMENTS.minBuildings} 座建筑）！`,
            });
          }
        }}
        onRequestExpand={() => {
          sfx.click();
          if (nextLandTier) setDrawer("expand");
        }}
        onZoomChange={setZoom}
        onMapInteract={() => {
          setTopCollapsed(true);
          setDockCollapsed(true);
          setLeftCollapsed(true);
        }}
        showShopHud={showShopHud}
      />

      {/* BORDERLESS COLLAPSIBLE TOP BAR WITH SAFE-AREA SUPPORT */}
      <header className="h5-safe-top pointer-events-none fixed inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5">
          {!topCollapsed ? (
            <div className="flex flex-col items-center">
              <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFFDF8]/76 px-4 py-1.5 shadow-[0_6px_22px_rgba(24,20,16,0.1)] backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div className="flex items-baseline gap-1.5 pr-1">
                <span className="font-display text-[15px] font-bold tracking-wider text-[#261E16]">
                  {town.name}
                </span>
                <span className="text-[10.5px] font-semibold text-[#2A6B45]">
                  {town.analysis.townRank.title}
                </span>
              </div>

              <span className="h-3.5 w-px bg-[#3A2D22]/15" />

              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm font-bold tabular-nums text-[#1E6B40]">
                  ¥{town.cash.toLocaleString()}
                </span>
                {town.cash < 500 && (
                  <button
                    onClick={() =>
                      runAction(
                        { action: "emergency_loan" },
                        { cellIndex: -1, text: "周转借款 +¥2000", color: "#34D399" }
                      )
                    }
                    className="px-1.5 py-0.5 text-[10px] font-bold text-rose-700"
                  >
                    周转借款
                  </button>
                )}
              </div>

              <span className="h-3.5 w-px bg-[#3A2D22]/15" />

              <div className="flex items-center gap-1 font-semibold text-[#9C6514]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span className="font-mono tabular-nums">{town.reputation}</span>
              </div>

              <span className="h-3.5 w-px bg-[#3A2D22]/15" />

              <div className="flex items-center gap-1.5 text-[#4A3B2F]">
                <span className="font-semibold">第 {town.day} 日</span>
                <span className="text-[10.5px] font-medium text-[#6E5338]">
                  {weatherDef.name}
                </span>
              </div>

              <div className="hidden items-center gap-2 text-[11px] text-[#5B4D40] lg:flex">
                <span className="flex items-center gap-1 font-semibold">
                  <Users className="h-3.5 w-3.5 text-[#2E6996]" />
                  {town.analysis.totalVisitors}人
                </span>
                <span className="font-mono font-bold tabular-nums text-[#1E6B40]">
                  预估
                  {town.analysis.totalExpectedProfit >= 0
                    ? `+¥${town.analysis.totalExpectedProfit}`
                    : `-¥${Math.abs(town.analysis.totalExpectedProfit)}`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  sfx.click();
                  setDrawer("festival");
                }}
                className="flex items-center gap-1 px-1.5 py-1 font-mono text-xs font-black text-amber-800 transition hover:scale-105"
              >
                <Ticket className="h-4 w-4 text-amber-600" />
                <span>{save.festivalTokens}</span>
              </button>

              <div className="hidden items-center gap-0.5 sm:flex">
                <button
                  onClick={() => setSimSpeed(0)}
                  className={`p-1 text-xs ${
                    simSpeed === 0 ? "text-[#B8453B]" : "text-[#5B4D40]"
                  }`}
                >
                  <Pause className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setSimSpeed(1)}
                  className={`px-1.5 py-0.5 font-mono text-xs font-black ${
                    simSpeed === 1 ? "text-[#C25134] underline underline-offset-4" : "text-[#6E5E4F]"
                  }`}
                >
                  1×
                </button>
                <button
                  onClick={() => setSimSpeed(2)}
                  className={`px-1.5 py-0.5 font-mono text-xs font-black ${
                    simSpeed === 2 ? "text-[#C25134] underline underline-offset-4" : "text-[#6E5E4F]"
                  }`}
                >
                  2×
                </button>
              </div>

              <div className="hidden items-center gap-0.5 md:flex">
                <button
                  onClick={() =>
                    setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))
                  }
                  className="p-1 text-[#5B4D40]"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  onClick={() =>
                    setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))
                  }
                  className="p-1 text-[#5B4D40]"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>

              <button
                disabled={Boolean(town.activeEvent)}
                onClick={() => runAction({ action: "settle_day" })}
                className="flex items-center gap-1 px-2 py-1 text-xs font-black text-[#C44528] transition hover:scale-105 active:scale-95 disabled:opacity-45"
              >
                {town.festivalActive ? (
                  <FastForward className="h-4 w-4 text-[#D95334]" />
                ) : (
                  <Play className="h-4 w-4 fill-[#D95334] text-[#D95334]" />
                )}
                {town.festivalActive ? "烟花结算" : "营业结算"}
              </button>

              <button
                onClick={() => {
                  sfx.click();
                  setShowShopHud((v) => !v);
                }}
                title={showShopHud ? "隐藏地图店况" : "显示地图店况"}
                className={`flex items-center gap-1 px-1.5 py-1 text-xs font-bold ${
                  showShopHud ? "text-[#1F6B35]" : "text-[#7D6D5E]"
                }`}
              >
                {showShopHud ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
                <span className="hidden md:inline">店况</span>
              </button>

              <button
                onClick={() => {
                  sfx.click();
                  setTutorialStep(0);
                  setTutorialOpen((v) => !v);
                }}
                title="掌柜新手教程"
                className="flex items-center gap-1 px-1.5 py-1 text-xs font-bold text-[#4A3B2F]"
              >
                <HelpCircle className="h-4 w-4 text-[#9C6514]" />
                <span className="hidden sm:inline">教程</span>
              </button>

              <button
                onClick={() => {
                  const next = !muted;
                  sfx.setMuted(next);
                  setMuted(next);
                  if (!next) sfx.click();
                }}
                className="p-1 text-[#4A3B2F]"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-[#9C8D7E]" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>

              <button
                onClick={() => {
                  sfx.click();
                  setDrawer("account");
                }}
                className={`flex items-center gap-1 px-1.5 py-1 text-xs font-bold ${
                  account.provider === "taptap" ? "text-[#0B777D]" : "text-[#3A2D22]"
                }`}
              >
                <UserCircle2 className="h-4 w-4" />
                <span className="max-w-[74px] truncate">
                  {account.provider === "taptap"
                    ? account.nickName
                    : tapCaps.login
                    ? "TapTap登录"
                    : account.nickName}
                </span>
              </button>
            </div>
          </div>

              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setTopCollapsed(true);
                }}
                title="收起顶栏"
                className="pointer-events-auto mt-1 flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-black text-[#2D2218] [text-shadow:0_1px_4px_rgba(255,255,255,0.95)]"
              >
                <ChevronUp className="h-3.5 w-3.5" />
                收起
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setTopCollapsed(false);
                }}
                title="展开顶栏"
                className="pointer-events-auto flex items-center gap-2 rounded-full bg-[#FFFBF2]/75 px-3.5 py-1 text-xs font-bold text-[#2D2218] shadow-sm backdrop-blur-md"
              >
                <span className="font-mono font-black text-[#1E6B40]">
                  ¥{town.cash.toLocaleString()}
                </span>
                <span className="text-[#9E8B74]">·</span>
                <span className="font-mono text-[11px] font-bold text-[#1E6B40]">
                  日净
                  {town.analysis.totalExpectedProfit >= 0
                    ? `+¥${town.analysis.totalExpectedProfit}`
                    : `-¥${Math.abs(town.analysis.totalExpectedProfit)}`}
                </span>
                <span className="text-[#9E8B74]">·</span>
                <span className="text-[11px] text-[#4A3B2F]">第{town.day}天</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#9C6514]" />
              </button>
            </div>
          )}

          <div className="flex items-start justify-between gap-2 px-0.5">
            {currentMilestone ? (
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-[#CBB694] bg-[#FFFBF2]/90 px-2.5 py-1 text-[11px] font-semibold text-[#4E3E30] shadow-sm backdrop-blur-sm">
                <span className="text-[#9C6514]">目标</span>
                <span>{currentMilestone.title}</span>
                <span className="rounded bg-[#F6E4BA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#7C5012]">
                  +¥{currentMilestone.rewardCash}
                </span>
              </div>
            ) : (
              <div />
            )}

            <div className="flex flex-col items-end gap-1">
              {movingFromCell !== null && movingSourceDef && (
                <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-sky-500 bg-sky-50/95 px-3 py-1 text-xs font-bold text-sky-900 shadow-sm">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-sky-600" />
                  <span>点已开放地块移动或互换「{movingSourceDef.shortName}」</span>
                  <button
                    onClick={() => setMovingFromCell(null)}
                    className="rounded-lg bg-sky-600 px-2 py-0.5 text-[11px] text-white"
                  >
                    取消
                  </button>
                </div>
              )}

              {armedKind && (
                <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#3E7B52] bg-[#E8F6EA]/95 px-3 py-1 text-xs font-bold text-[#1E4F2F] shadow-sm">
                  <span>点草地摆放「{TILES[armedKind].shortName}」</span>
                  <button
                    onClick={() => setArmedKind(null)}
                    className="rounded-lg bg-[#2E5E3E] px-2 py-0.5 text-[11px] text-white"
                  >
                    取消
                  </button>
                </div>
              )}

              {toast && (
                <div
                  className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3 py-1 text-xs font-semibold shadow-sm ${
                    toast.type === "ok"
                      ? "border-emerald-400 bg-emerald-50/95 text-emerald-900"
                      : "border-rose-400 bg-rose-50/95 text-rose-900"
                  }`}
                >
                  <span>{toast.text}</span>
                  <button onClick={() => setToast(null)}>×</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* INTERACTIVE BEGINNER TUTORIAL */}
      <TownGuideTour
        open={tutorialOpen}
        step={tutorialStep}
        progress={{
          hasBuiltExtra: town.grid.filter((c) => Boolean(c.kind)).length > 12,
          hasInspectedShop,
          hasSettledDay: town.day >= 2,
        }}
        onStepChange={(next) => {
          sfx.click();
          setTutorialStep(next);
        }}
        onClose={closeTutorial}
      />

      {/* COLLAPSIBLE BORDERLESS FLOATING LEFT SIDEBAR */}
      {(() => {
        const voy = town.fishing?.activeVoyage;
        const fishReady = Boolean(voy && fishingNow >= voy.endsAt);
        const fishRemain = voy
          ? Math.max(0, Math.ceil((voy.endsAt - fishingNow) / 1000))
          : 0;
        return (
          <aside className="fixed left-2.5 top-1/2 z-20 flex -translate-y-1/2 flex-col items-start gap-2.5">
            {!leftCollapsed ? (
              <>
                <button
                  onClick={() => {
                    sfx.click();
                    setDrawer("fishing");
                  }}
                  className={`relative flex flex-col items-center gap-0.5 px-1.5 py-1 transition hover:scale-110 active:scale-95 ${
                    fishReady ? "text-[#B45309]" : "text-[#0369A1]"
                  }`}
                >
                  {fishReady && (
                    <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 animate-ping rounded-full bg-amber-400" />
                  )}
                  <Ship
                    className={`h-5 w-5 drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)] ${
                      fishReady ? "text-amber-500" : "text-[#0284C7]"
                    }`}
                  />
                  <span className="text-[10.5px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    {fishReady
                      ? "收鱼!"
                      : voy
                      ? `捕鱼${fishRemain}s`
                      : "出海捕鱼"}
                  </span>
                </button>

                <button
                  disabled={bellCooldown > 0}
                  onClick={handleRingBell}
                  className={`flex flex-col items-center gap-0.5 px-1.5 py-1 transition ${
                    bellCooldown > 0
                      ? "text-[#7D6D5E] opacity-75"
                      : "text-[#B45309] hover:scale-110 active:scale-95"
                  }`}
                >
                  <BellRing
                    className={`h-5 w-5 drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)] ${
                      bellCooldown > 0 ? "text-[#9C8D7E]" : "text-amber-600"
                    }`}
                  />
                  <span className="text-[10.5px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    {bellCooldown > 0 ? `${bellCooldown}s` : "摇铃"}
                  </span>
                </button>

                <button
                  onClick={() => {
                    sfx.click();
                    setDrawer("shops");
                  }}
                  className="flex flex-col items-center gap-0.5 px-1.5 py-1 text-[#2D2218] transition hover:scale-110 active:scale-95"
                >
                  <Building2 className="h-5 w-5 text-[#2563EB] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                  <span className="text-[10.5px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    店铺账
                  </span>
                </button>

                <button
                  onClick={() => {
                    sfx.click();
                    setDrawer("festival");
                  }}
                  className="flex flex-col items-center gap-0.5 px-1.5 py-1 text-[#2D2218] transition hover:scale-110 active:scale-95"
                >
                  <Store className="h-5 w-5 text-[#D97706] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                  <span className="text-[10.5px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    庆典阁
                  </span>
                </button>

                {nextLandTier && (
                  <button
                    onClick={() => {
                      sfx.click();
                      setDrawer("expand");
                    }}
                    className="flex flex-col items-center gap-0.5 px-1.5 py-1 text-[#166534] transition hover:scale-110 active:scale-95"
                  >
                    <Plus className="h-5 w-5 text-[#15803D] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                    <span className="text-[10.5px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                      扩地块
                    </span>
                  </button>
                )}

                <button
                  onClick={handleOpenLeaderboard}
                  className="flex flex-col items-center gap-0.5 px-1.5 py-1 text-[#2D2218] transition hover:scale-110 active:scale-95"
                >
                  <Award className="h-5 w-5 text-[#15803D] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                  <span className="text-[10.5px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    名街榜
                  </span>
                </button>

                <button
                  onClick={handleOpenAchievements}
                  className="flex flex-col items-center gap-0.5 px-1.5 py-1 text-[#2D2218] transition hover:scale-110 active:scale-95"
                >
                  <Trophy className="h-5 w-5 text-[#D97706] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                  <span className="text-[10.5px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    成就
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setLeftCollapsed(true);
                  }}
                  className="mt-0.5 flex items-center gap-0.5 px-1 py-0.5 text-[10px] font-black text-[#5B4D40] [text-shadow:0_1px_4px_rgba(255,255,255,0.96)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  收起
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setLeftCollapsed(false);
                }}
                className="relative flex flex-col items-center gap-0.5 px-1 py-1 text-[#2D2218] [text-shadow:0_1px_4px_rgba(255,255,255,0.98)]"
              >
                {fishReady && (
                  <span className="absolute right-0 top-0 h-2.5 w-2.5 animate-ping rounded-full bg-amber-400" />
                )}
                <ChevronRight className="h-5 w-5 text-[#0369A1] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                <span className="text-[10px] font-black">
                  {fishReady ? "收鱼" : "业务"}
                </span>
              </button>
            )}
          </aside>
        );
      })()}

      {/* DAILY RECEIPT */}
      {dayReceipt && !inspectedCell?.kind && (
        <div className="fixed bottom-32 right-4 z-20 w-72 space-y-2 rounded-2xl border border-[#8E7559]/70 bg-[#FFFBF2]/96 p-4 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-dashed border-[#D8C8AE] pb-2">
            <span className="text-xs font-black text-[#3A2D22]">
              第 {dayReceipt.day} 天账单 · {dayReceipt.weatherName}
            </span>
            <button onClick={() => setDayReceipt(null)}>
              <X className="h-4 w-4 text-[#7A6A5B]" />
            </button>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#6E5E4F]">进街游客</span>
              <span className="font-mono font-bold text-[#3C6E96]">
                {dayReceipt.totalVisitors} 人
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5E4F]">店铺营收</span>
              <span className="font-mono font-bold text-[#2A7B4F]">
                +¥{dayReceipt.totalRevenue.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5E4F]">租金工资</span>
              <span className="font-mono font-bold text-[#B8453B]">
                -¥{dayReceipt.totalCost.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between border-t border-dashed border-[#D8C8AE] pt-1.5 text-sm font-black">
              <span>今日净赚</span>
              <span className={dayReceipt.netProfit >= 0 ? "text-[#2A7B4F]" : "text-[#B8453B]"}>
                {dayReceipt.netProfit >= 0
                  ? `+¥${dayReceipt.netProfit.toLocaleString()}`
                  : `-¥${Math.abs(dayReceipt.netProfit).toLocaleString()}`}
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-[#F5ECDC] px-2.5 py-1.5 text-[11px] text-[#5B4D40]">
            明日「{weatherDef.name}」：{weatherDef.tip}
          </div>
        </div>
      )}

      {/* ROAD QUICK ACTION CARD */}
      {inspectedCell && inspectedDef && inspectedCell.kind === "road" && (
        <div className="fixed right-3 top-1/2 z-20 w-72 -translate-y-1/2 space-y-3 rounded-2xl border border-[#8E7559]/70 bg-[#FFFBF2]/96 p-4 shadow-xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <TownThumbIcon kind="road" size={46} />
              <div>
                <div className="text-sm font-black text-[#3A2D22]">
                  {inspectedDef.name}
                </div>
                <div className="mt-0.5 text-[11px] text-[#6E5E4F]">
                  可自由换位，或拆除自动换回金币
                </div>
              </div>
            </div>
            <button onClick={() => setSelectedCell(null)}>
              <X className="h-4 w-4 text-[#7A6A5B]" />
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                sfx.click();
                setArmedKind(null);
                setMovingFromCell(inspectedCell.cellIndex);
                setSelectedCell(null);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400 bg-sky-50 py-2 text-xs font-black text-sky-900"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              换位置
            </button>
            <button
              onClick={() => {
                sfx.coin();
                const idx = inspectedCell.cellIndex;
                runAction(
                  { action: "demolish", cellIndex: idx },
                  {
                    cellIndex: idx,
                    text: `+¥${demolishRefund}`,
                    color: "#FDE047",
                    burst: true,
                  }
                );
                setSelectedCell(null);
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              +¥{demolishRefund}
            </button>
          </div>
        </div>
      )}

      {/* SHOP INSPECTOR */}
      {inspectedCell && inspectedDef && inspectedCell.kind !== "road" && (
        <div className="fixed right-3 top-1/2 z-20 w-72 -translate-y-1/2 space-y-3 rounded-2xl border border-[#8E7559]/70 bg-[#FFFBF2]/96 p-4 shadow-xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <TownThumbIcon kind={inspectedDef.kind} size={50} />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-black text-[#3A2D22]">
                    {getBuildingStageName(inspectedDef.kind, inspectedCell.level)}
                  </span>
                  <span className="rounded bg-[#F6E4BA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#7C5012]">
                    Lv.{inspectedCell.level}
                  </span>
                </div>
                {inspectedDef.maxLevel > 1 && (
                  <div className="mt-1 flex items-center gap-1">
                    {[1, 2, 3].map((lv) => (
                      <span
                        key={lv}
                        className={`h-1.5 w-4 rounded-full ${
                          lv <= inspectedCell.level
                            ? lv === 3
                              ? "bg-amber-500"
                              : "bg-[#2F7A44]"
                            : "bg-[#E5D7BF]"
                        }`}
                      />
                    ))}
                    <span className="ml-1 text-[10px] text-[#7D6D5E]">
                      {inspectedCell.level === 3
                        ? "旗舰"
                        : inspectedCell.level === 2
                        ? "洋馆"
                        : "基础"}
                    </span>
                  </div>
                )}
                <div className="mt-0.5 text-[11px] font-bold text-[#2A7B4F]">
                  {inspectedCell.mood}
                </div>
              </div>
            </div>
            <button onClick={() => setSelectedCell(null)}>
              <X className="h-4 w-4 text-[#7A6A5B]" />
            </button>
          </div>

          {inspectedDef.isShop && (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E5D7BF] bg-[#F7F0E2] p-2.5 text-xs">
                <div>
                  <div className="text-[10px] text-[#7D6D5E]">
                    {liveShopEarned[inspectedCell.cellIndex] > 0
                      ? "实时已收 / 预计"
                      : "日营收预估"}
                  </div>
                  <div className="font-mono font-black text-[#2A7B4F]">
                    {liveShopEarned[inspectedCell.cellIndex] > 0
                      ? `+¥${liveShopEarned[inspectedCell.cellIndex]} / ¥${inspectedCell.projectedRevenue}`
                      : `+¥${inspectedCell.projectedRevenue}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#7D6D5E]">租金工资</div>
                  <div className="font-mono font-bold text-[#B8453B]">
                    -¥{inspectedCell.dailyRent + inspectedCell.dailyWages}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#E5D7BF] bg-[#F7F0E2] px-3 py-2 text-xs">
                <div>
                  <div className="font-bold text-[#3A2D22]">店员 {inspectedCell.staff} / 3</div>
                  <div className="text-[10px] text-[#6E5E4F]">
                    接待上限 {inspectedCell.capacity} 客
                  </div>
                </div>
                {hireCost !== null ? (
                  <button
                    disabled={town.cash < hireCost}
                    onClick={() => {
                      sfx.click();
                      runAction(
                        { action: "hire_staff", cellIndex: inspectedCell.cellIndex },
                        { cellIndex: inspectedCell.cellIndex, text: "+1 店员", color: "#34D399" }
                      );
                    }}
                    className="flex items-center gap-1 rounded-xl border border-[#3E6E92] bg-[#DCEEFB] px-2.5 py-1.5 text-[11px] font-bold text-[#224A68] disabled:opacity-45"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    招人 ¥{hireCost}
                  </button>
                ) : (
                  <span className="text-[10px] font-bold text-[#2A7B4F]">已满编</span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(["budget", "standard", "premium"] as PricingTier[]).map((tier) => {
                  const pDef = PRICING_TIERS[tier];
                  const active = inspectedCell.pricing === tier;
                  return (
                    <button
                      key={tier}
                      onClick={() => {
                        sfx.click();
                        runAction({
                          action: "set_pricing",
                          cellIndex: inspectedCell.cellIndex,
                          pricing: tier,
                        });
                      }}
                      className={`rounded-xl border py-1.5 text-[11px] font-bold ${
                        active
                          ? "border-[#8C6226] bg-[#F7E2B2] text-[#4A3310]"
                          : "border-[#DFD1BA] bg-[#F7F0E2] text-[#6E5E4F]"
                      }`}
                    >
                      {pDef.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {inspectedCell.comboTags.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {inspectedCell.comboTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-[#8AC497] bg-[#EAF7ED] px-2 py-0.5 text-[10px] font-bold text-[#246334]"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-[#6E5E4F]">{inspectedDef.comboHint}</p>
          )}

          <div className="space-y-2">
            {inspectedCell.kind !== "station" &&
              upgradeCost !== null &&
              LEVEL_VISUAL_PREVIEW[inspectedCell.level + 1] && (
                <div className="rounded-xl border border-[#EAD4A2] bg-[#FFF6DF] px-2.5 py-1.5 text-[10.5px] font-semibold text-[#7C5012]">
                  下一形态「
                  {getBuildingStageName(
                    inspectedDef.kind,
                    inspectedCell.level + 1
                  )}
                  」：{LEVEL_VISUAL_PREVIEW[inspectedCell.level + 1]}
                </div>
              )}
            {inspectedCell.kind !== "station" && (
              <div className="flex gap-2">
                {upgradeCost !== null ? (
                  <button
                    disabled={town.cash < upgradeCost}
                    onClick={() => {
                      sfx.build();
                      runAction(
                        { action: "build", cellIndex: inspectedCell.cellIndex, kind: inspectedCell.kind },
                        {
                          cellIndex: inspectedCell.cellIndex,
                          text: `升至 ${getBuildingStageName(inspectedDef.kind, inspectedCell.level + 1)}`,
                          color: "#FDE047",
                        }
                      );
                    }}
                    className="flex-1 rounded-xl border border-[#A66B14] bg-gradient-to-b from-[#F7BD4A] to-[#E29A21] py-2 text-xs font-black text-[#3A2405] disabled:opacity-45"
                  >
                    升级 Lv.{inspectedCell.level + 1} · ¥{upgradeCost}
                  </button>
                ) : (
                  <div className="flex-1 rounded-xl border border-[#EAD4A2] bg-[#FFF6DF] py-2 text-center text-xs font-black text-[#8C5B12]">
                    顶级旗舰形态 ★★★
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  sfx.click();
                  setArmedKind(null);
                  setMovingFromCell(inspectedCell.cellIndex);
                  setSelectedCell(null);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400 bg-sky-50 py-2 text-xs font-black text-sky-900"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                换位置
              </button>
              {inspectedCell.kind !== "station" && (
                <button
                  onClick={() => {
                    sfx.coin();
                    const idx = inspectedCell.cellIndex;
                    runAction(
                      { action: "demolish", cellIndex: idx },
                      {
                        cellIndex: idx,
                        text: `+¥${demolishRefund}`,
                        color: "#FDE047",
                        burst: true,
                      }
                    );
                    setSelectedCell(null);
                  }}
                  className="flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  +¥{demolishRefund}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COLLAPSIBLE BOTTOM 3D BUILD DOCK WITH SAFE AREA */}
      <div className="h5-safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-1.5">
        {!dockCollapsed && hoveredDock && (
          <div className="rounded-xl border border-[#8E7559]/60 bg-[#FFFBF2]/95 px-4 py-1.5 text-center shadow-md">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#3A2D22]">
              <span>{TILES[hoveredDock].name}</span>
              <span className="font-mono text-[#2A7B4F]">
                {TILES[hoveredDock].buildCost > 0 ? `¥${TILES[hoveredDock].buildCost}` : "免费"}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#6E5E4F]">{TILES[hoveredDock].comboHint}</p>
          </div>
        )}

        {!dockCollapsed ? (
          <div className="flex max-w-full flex-col items-center">
            <div className="pointer-events-auto mb-1 flex flex-wrap items-center justify-center gap-2.5">
              {ZONE_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setDockZone(tab);
                  }}
                  className={`px-1 py-0.5 text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98)] transition ${
                    dockZone === tab
                      ? "text-[#C44528] underline underline-offset-4"
                      : "text-[#3A2D22]"
                  }`}
                >
                  {tab}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setDockCollapsed(true);
                }}
                title="收起建筑栏"
                className="flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-black text-[#5B4D40] [text-shadow:0_1px_4px_rgba(255,255,255,0.95)]"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                收起
              </button>
            </div>
            <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl bg-[#FFFBF2]/68 px-2.5 py-1.5 shadow-[0_10px_28px_rgba(24,20,16,0.14)] backdrop-blur-md">
              {dockKinds.map((kind) => {
                const def = TILES[kind];
                const trait = getIslandBuildingTrait(town.activeIsland, kind);
                const isArmed = armedKind === kind;
                const affordable = town.cash >= def.buildCost;
                return (
                  <button
                    key={kind}
                    type="button"
                    onMouseEnter={() => setHoveredDock(kind)}
                    onMouseLeave={() => setHoveredDock(null)}
                    onClick={() => {
                      sfx.click();
                      setMovingFromCell(null);
                      setArmedKind(isArmed ? null : kind);
                    }}
                    className={`flex w-[68px] shrink-0 flex-col items-center p-1 transition-all sm:w-[78px] ${
                      isArmed
                        ? "-translate-y-2 scale-105 drop-shadow-[0_6px_12px_rgba(217,119,6,0.45)]"
                        : affordable
                        ? "hover:-translate-y-1 hover:scale-105"
                        : "opacity-50"
                    }`}
                  >
                    <TownThumbIcon kind={kind} size={46} />
                    <span className="mt-0.5 truncate text-[10.5px] font-black text-[#2D2218]">
                      {trait.shortName}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-extrabold ${
                        affordable ? "text-[#1E6B40]" : "text-[#B8453B]"
                      }`}
                    >
                      {def.buildCost > 0 ? `¥${def.buildCost}` : "地标"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setDockCollapsed(false);
            }}
            title="展开建筑栏"
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 text-xs font-black text-[#2D2218] [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]"
          >
            <ChevronUp className="h-4 w-4 text-[#9C6514]" />
            建造
          </button>
        )}
      </div>

      {/* TOWN EVENT MODAL */}
      {town.activeEvent && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-5 shadow-2xl">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C47C1A]" />
              <div>
                <div className="text-[11px] font-bold text-[#9C6514]">街区见闻</div>
                <h3 className="mt-0.5 text-base font-black text-[#3A2D22]">
                  {town.activeEvent.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5B4D40]">
                  {town.activeEvent.description}
                </p>
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {town.activeEvent.choices.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => {
                    sfx.click();
                    runAction({ action: "resolve_event", choiceId: ch.id });
                  }}
                  className="rounded-xl border border-[#D4C2A5] bg-[#F7F0E2] p-3 text-left hover:bg-[#FBEED3]"
                >
                  <div className="text-xs font-bold text-[#3A2D22]">{ch.label}</div>
                  <div className="mt-1 text-[11px] text-[#6E5E4F]">{ch.summary}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LAND EXPANSION MODAL */}
      {drawer === "expand" && nextLandTier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2218]/40 p-4 backdrop-blur-sm"
          onClick={() => setDrawer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
              <h3 className="flex items-center gap-2 text-base font-black text-[#3A2D22]">
                <Maximize2 className="h-4 w-4 text-[#2A7B4F]" />
                扩建土地 · {nextLandTier.name}
              </h3>
              <button onClick={() => setDrawer(null)}>
                <X className="h-4 w-4 text-[#7A6A5B]" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[#5B4D40]">
              将可建地块从 <strong>{LAND_TIERS[town.landTier].tiles} 格</strong> 扩大到{" "}
              <strong className="text-[#2A7B4F]">{nextLandTier.tiles} 格</strong>，规划更多美食巷与商圈。
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                disabled={town.cash < nextLandTier.costCash}
                onClick={() => {
                  runAction({ action: "expand_land", useCredits: false });
                  setDrawer(null);
                }}
                className="rounded-xl border border-[#1E613B] bg-[#2F8554] py-2.5 text-xs font-black text-white disabled:opacity-45"
              >
                现金扩地 ¥{nextLandTier.costCash.toLocaleString()}
              </button>
              <button
                disabled={save.festivalTokens < nextLandTier.costCredits}
                onClick={() => {
                  runAction({ action: "expand_land", useCredits: true });
                  setDrawer(null);
                }}
                className="flex items-center justify-center gap-1 rounded-xl border border-[#A66B14] bg-[#F5BA46] py-2.5 text-xs font-black text-[#3A2405] disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" />
                庆典券扩地 ({nextLandTier.costCredits}券)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FESTIVAL / THEME / LANDMARK MODAL (100% FREE GAMEPLAY TOKENS, NO IAP) */}
      {drawer === "festival" && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/40 p-4 backdrop-blur-sm"
          onClick={() => setDrawer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
              <div className="flex items-center gap-2 text-base font-black text-[#3A2D22]">
                <Sparkles className="h-4 w-4 text-[#C4821A]" />
                街区庆典阁
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-mono text-xs font-bold text-amber-900">
                  拥有 {save.festivalTokens} 庆典券
                </span>
                <button onClick={() => setDrawer(null)}>
                  <X className="h-4 w-4 text-[#7A6A5B]" />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#6E5E4F]">
              每日营业结算自动获赠 +2 庆典券，完成街区目标与事件可获得更多庆典券，用来举办烟花祭、解锁大钟楼与切换限定天色。
            </p>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-[#DFD1BA] bg-[#F7F0E2] p-3.5">
                <div className="flex items-center justify-between font-bold text-[#3A2D22]">
                  <span>{CREDIT_SERVICES.festival_fireworks.name}</span>
                  <span className="font-mono text-amber-800">5 券</span>
                </div>
                <p className="mt-1 text-[11px] text-[#6E5E4F]">
                  {CREDIT_SERVICES.festival_fireworks.description}
                </p>
                <button
                  disabled={town.festivalActive || save.festivalTokens < 5}
                  onClick={() => {
                    sfx.coin();
                    runAction({ action: "festival_fireworks" });
                  }}
                  className="mt-2.5 w-full rounded-xl bg-[#D96548] py-2 font-black text-white disabled:opacity-45"
                >
                  {town.festivalActive ? "烟花祭进行中" : "开启晴空烟花祭"}
                </button>
              </div>

              <div className="rounded-xl border border-[#DFD1BA] bg-[#F7F0E2] p-3.5">
                <div className="flex items-center justify-between font-bold text-[#3A2D22]">
                  <span className="flex items-center gap-1.5">
                    <Landmark className="h-4 w-4 text-amber-700" />
                    {CREDIT_SERVICES.unlock_monument.name}
                  </span>
                  <span className="font-mono text-amber-800">15 券</span>
                </div>
                <p className="mt-1 text-[11px] text-[#6E5E4F]">
                  {CREDIT_SERVICES.unlock_monument.description}
                </p>
                <button
                  disabled={town.monumentUnlocked || save.festivalTokens < 15}
                  onClick={() => {
                    sfx.build();
                    runAction({ action: "unlock_monument" });
                  }}
                  className="mt-2.5 w-full rounded-xl bg-[#E8A32C] py-2 font-black text-[#3A2405] disabled:opacity-45"
                >
                  {town.monumentUnlocked ? "已解锁（底部建筑栏可摆放）" : "15 券永久解锁"}
                </button>
              </div>

              <div className="rounded-xl border border-[#DFD1BA] bg-[#F7F0E2] p-3.5">
                <div className="flex items-center justify-between font-bold text-[#3A2D22]">
                  <span className="flex items-center gap-1.5">
                    <Palette className="h-4 w-4 text-[#2A7B4F]" />
                    限定天色氛围
                  </span>
                  <span className="font-mono text-amber-800">15 券/款</span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {(Object.keys(TOWN_THEMES) as TownThemeId[]).map((tid) => {
                    const def = TOWN_THEMES[tid];
                    const owned = town.unlockedThemes.includes(tid);
                    const active = save.activeTheme === tid;
                    return (
                      <button
                        key={tid}
                        disabled={!owned && save.festivalTokens < 15}
                        onClick={() => {
                          sfx.click();
                          runAction({ action: "unlock_theme", themeId: tid });
                        }}
                        className={`rounded-xl border px-2 py-2 text-center text-[11px] font-bold ${
                          active
                            ? "border-[#8C6226] bg-[#F7E2B2] text-[#4A3310]"
                            : "border-[#D8C8AE] bg-[#FFFBF2] text-[#5B4D40]"
                        }`}
                      >
                        <div>{def.name.replace("（默认）", "")}</div>
                        <div className="mt-0.5 text-[10px] font-normal text-[#7D6D5E]">
                          {active ? "当前" : owned ? "切换" : "15券"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#E5D9C5] bg-[#FAF4E8] px-3.5 py-2.5 text-[11px] text-[#6E5E4F]">
                <span>
                  存档状态：{tapCaps.cloudSave ? "TapTap 云存档自动同步中" : "本地自动存档"}
                </span>
                <button
                  onClick={handleRestartTown}
                  className="flex items-center gap-1 rounded-lg border border-[#D4C2A5] bg-white px-2 py-1 font-bold text-[#5B4D40]"
                >
                  <RotateCcw className="h-3 w-3" />
                  重新开街
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOCAL FALLBACK LEADERBOARD & LOGS */}
      {drawer === "leaderboard" && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/40 p-4 backdrop-blur-sm"
          onClick={() => setDrawer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
              <div className="flex items-center gap-2 text-base font-black text-[#3A2D22]">
                <Award className="h-4 w-4 text-[#B87324]" />
                名街资产榜与账本
              </div>
              <button onClick={() => setDrawer(null)}>
                <X className="h-4 w-4 text-[#7A6A5B]" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 text-xs">
                {localRivals.map((r, i) => (
                  <div
                    key={r.name}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                      r.isSelf
                        ? "border-[#A66B14] bg-[#FCECC8]"
                        : "border-[#E5D9C5] bg-[#F7F0E2]"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-[#3A2D22]">
                        #{i + 1} {r.name}
                      </div>
                      <div className="text-[10px] text-[#7D6D5E]">
                        {r.owner} · 第 {r.day} 天
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-[#2A7B4F]">
                        ¥{r.worth.toLocaleString()}
                      </span>
                      {!r.isSelf && (
                        <button
                          disabled={town.likedTownsToday.includes(r.name)}
                          onClick={() =>
                            runAction({
                              action: "like_rival_town",
                              targetKey: r.name,
                            })
                          }
                          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                            town.likedTownsToday.includes(r.name)
                              ? "border-[#E5D7BF] bg-[#F5ECDC] text-[#8C7D6E]"
                              : "border-rose-300 bg-rose-50 text-rose-700"
                          }`}
                        >
                          <Heart
                            className={`h-3 w-3 ${
                              town.likedTownsToday.includes(r.name)
                                ? "fill-rose-400 text-rose-400"
                                : "text-rose-500"
                            }`}
                          />
                          {town.likedTownsToday.includes(r.name)
                            ? "已送花"
                            : "送花+¥150"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#E5D9C5] bg-[#F7F0E2] p-3 text-xs">
                <div className="mb-2 flex items-center gap-1.5 font-bold text-[#3A2D22]">
                  <ScrollText className="h-3.5 w-3.5 text-[#3C6E96]" />
                  近期账本
                </div>
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {save.logs.length > 0 ? (
                    save.logs.map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-lg bg-[#FFFBF2] px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate pr-2 text-[#4E3E30]">
                          D{l.day} {l.summary}
                        </span>
                        {l.delta_cash !== 0 && (
                          <span
                            className={`shrink-0 font-mono font-bold ${
                              l.delta_cash > 0 ? "text-[#2A7B4F]" : "text-[#B8453B]"
                            }`}
                          >
                            {l.delta_cash > 0 ? `+¥${l.delta_cash}` : `-¥${Math.abs(l.delta_cash)}`}
                          </span>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="py-6 text-center text-[#8C7D6E]">
                      暂无记录，建几家新店并点击「营业结算」吧
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {drawer === "fishing" && (
        <FishingModal
          town={town}
          onDispatch={(groundId: FishingGroundId) =>
            runAction({ action: "dispatch_fishing", groundId })
          }
          onClaim={(skillBonusPct: number) =>
            runAction({ action: "claim_fishing", skillBonusPct })
          }
          onUpgradeBoat={() =>
            runAction({ action: "upgrade_fishing_boat" })
          }
          onClose={() => setDrawer(null)}
        />
      )}

      {drawer === "shops" && (
        <ShopOverviewModal
          town={town}
          festivalTokens={save.festivalTokens}
          liveShopEarned={liveShopEarned}
          onAction={(p) => runAction(p)}
          onFocusCell={(idx) => setSelectedCell(idx)}
          onClose={() => setDrawer(null)}
        />
      )}

      {/* ACCOUNT & PER-USER ISOLATION MODAL (TAPTAP ONE-CLICK LOGIN) */}
      {drawer === "account" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2218]/45 p-4 backdrop-blur-sm"
          onClick={() => setDrawer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
              <div className="flex items-center gap-2 text-base font-black text-[#3A2D22]">
                <UserCircle2 className="h-4 w-4 text-[#9C6514]" />
                账号登录与存档隔离
              </div>
              <button onClick={() => setDrawer(null)}>
                <X className="h-4 w-4 text-[#7A6A5B]" />
              </button>
            </div>

            <div className="space-y-1.5 rounded-xl border border-[#DFD1BA] bg-[#F7F0E2] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6E5E4F]">当前账号</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-[#3A2D22]">{account.nickName}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      account.provider === "taptap"
                        ? "bg-[#DDF5F3] text-[#0E7C74]"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {account.provider === "taptap" ? "TapTap 官方" : "本地独立档"}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#7D6D5E]">
                <span>存档隔离空间</span>
                <span className="font-mono">{account.accountId}</span>
              </div>
              <p className="text-[11px] text-[#6E5E4F]">
                每个账号的街区布局、资金、庆典券、成就与账本完全独立存储，切换账号不会串档。
              </p>
            </div>

            <button
              type="button"
              disabled={loginBusy}
              onClick={handleTapTapOneClickLogin}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#0E8F85] bg-[#15C5CE] py-2.5 text-xs font-black text-white shadow-sm hover:brightness-105 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {loginBusy
                ? "正在登录 TapTap..."
                : account.provider === "taptap"
                ? "重新校验 TapTap 官方登录"
                : tapCaps.login
                ? "TapTap 官方一键登录"
                : "TapTap 官方一键登录（TapTap 客户端内生效）"}
            </button>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-[#4E3E30]">
                本机独立存档切换（{knownAccounts.length}）
              </div>
              <div className="max-h-36 space-y-1.5 overflow-y-auto">
                {knownAccounts.map((acc) => {
                  const isCurrent = acc.accountId === account.accountId;
                  return (
                    <button
                      key={acc.accountId}
                      type="button"
                      onClick={() => !isCurrent && handleSwitchKnownAccount(acc)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                        isCurrent
                          ? "border-[#8AC497] bg-[#EAF7ED]"
                          : "border-[#E5D9C5] bg-[#FAF4E8] hover:border-[#8E7559]"
                      }`}
                    >
                      <div>
                        <div className="font-bold text-[#3A2D22]">{acc.nickName}</div>
                        <div className="font-mono text-[10px] text-[#7D6D5E]">
                          {acc.provider === "taptap" ? "TapTap 账号" : "本地账号"} · {acc.accountId}
                        </div>
                      </div>
                      {isCurrent ? (
                        <span className="flex items-center gap-0.5 text-[10px] font-bold text-[#2A7B4F]">
                          <Check className="h-3.5 w-3.5" />
                          当前
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-[#9C6514]">切换</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCreateLocalAccount} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newSlotName}
                  onChange={(e) => setNewSlotName(e.target.value)}
                  placeholder="新建本地独立存档昵称..."
                  maxLength={16}
                  className="flex-1 rounded-xl border border-[#D4C2A5] bg-white px-3 py-1.5 text-xs text-[#3A2D22] outline-none focus:border-[#8E7559]"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-[#A66B14] bg-[#F5BA46] px-3 py-1.5 text-xs font-black text-[#3A2405]"
                >
                  新建
                </button>
              </form>
            </div>

            {account.accountId !== "guest:default" && (
              <button
                type="button"
                onClick={handleLogoutToGuest}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4C2A5] py-2 text-[11px] font-bold text-[#6E5E4F] hover:bg-[#F7F0E2]"
              >
                <LogOut className="h-3.5 w-3.5" />
                退出当前账号（切回默认游客档）
              </button>
            )}
          </div>
        </div>
      )}

      {/* LOCAL FALLBACK ACHIEVEMENTS MODAL */}
      {drawer === "achievements" && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/40 p-4 backdrop-blur-sm"
          onClick={() => setDrawer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
              <div className="flex items-center gap-2 text-base font-black text-[#3A2D22]">
                <Trophy className="h-4 w-4 text-[#C4821A]" />
                街区成就 ({town.completedMilestones.length}/{ACHIEVEMENT_LIST.length})
              </div>
              <button onClick={() => setDrawer(null)}>
                <X className="h-4 w-4 text-[#7A6A5B]" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {ACHIEVEMENT_LIST.map((a) => {
                const done = town.completedMilestones.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                      done
                        ? "border-[#8AC497] bg-[#EAF7ED]"
                        : "border-[#E5D9C5] bg-[#F7F0E2] opacity-75"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-[#3A2D22]">{a.title}</div>
                      <div className="text-[11px] text-[#6E5E4F]">{a.desc}</div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        done ? "bg-[#2A7B4F] text-white" : "bg-[#E5D9C5] text-[#6E5E4F]"
                      }`}
                    >
                      {done ? "已达成" : "未达成"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
