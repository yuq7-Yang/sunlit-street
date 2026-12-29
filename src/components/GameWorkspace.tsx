"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BellRing,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  FastForward,
  Heart,
  HelpCircle,
  Maximize2,
  Pause,
  Play,
  Plus,
  ScrollText,
  Ship,
  Sparkles,
  Star,
  Store,
  Ticket,
  Trash2,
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
  WEATHERS,
  ZONE_TABS,
  type FishingGroundId,
  type PricingTier,
  type TileKind,
  type ZoneCategory,
} from "@/lib/game-config";
import type { DayReportDTO, GameSnapshot } from "./types";
import {
  SunlitTownCanvas,
  type InteractEntityEvent,
  type TownFxEvent,
} from "./SunlitTownCanvas";
import { TownThumbIcon } from "./TownThumbIcon";
import { TownStorePanel } from "./TownStoreModal";
import { AccountModal } from "./AccountModal";
import { TownGuideTour } from "./TownGuideTour";
import { ShopOverviewModal } from "./ShopOverviewModal";
import { FishingModal } from "./FishingModal";
import { sfx } from "@/lib/sfx";

type OverlayDrawer =
  | null
  | "store"
  | "leaderboard"
  | "expand"
  | "account"
  | "shops"
  | "fishing";

export function GameWorkspace({
  snapshot,
  onRefresh,
}: {
  snapshot: GameSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const user = snapshot.user!;
  const town = snapshot.town!;

  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [armedKind, setArmedKind] = useState<TileKind | null>(null);
  const [movingFromCell, setMovingFromCell] = useState<number | null>(null);
  const [liveShopEarned, setLiveShopEarned] = useState<Record<number, number>>(
    {}
  );
  const [pendingLiveCash, setPendingLiveCash] = useState<number>(0);
  const pendingLiveCashRef = useRef(0);
  const busyRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);
  const [hoveredDock, setHoveredDock] = useState<TileKind | null>(null);
  const [drawer, setDrawer] = useState<OverlayDrawer>(null);
  const [zoom, setZoom] = useState<number>(1.0);
  const [simSpeed, setSimSpeed] = useState<0 | 1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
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
  const fxCounterRef = useRef(1);

  useEffect(() => {
    if (!town.fishing?.activeVoyage) return;
    const timer = window.setInterval(() => setFishingNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [town.fishing?.activeVoyage]);

  const tutorialStorageKey = `sunlit_tutorial_done_v1::${user.id}`;
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(`sunlit_tutorial_done_v1::${user.id}`) !== "1" && town.day === 1;
    } catch {
      return town.day === 1;
    }
  });
  const [tutorialStep, setTutorialStep] = useState<number>(0);
  const [hasInspectedShop, setHasInspectedShop] = useState<boolean>(false);

  const initialTileCount = town.grid.filter((c) => Boolean(c.kind)).length;
  const tutorialProgress = {
    hasBuiltExtra: initialTileCount > 12,
    hasInspectedShop,
    hasSettledDay: town.day >= 2,
  };

  function closeTutorial() {
    sfx.click();
    setTutorialOpen(false);
    try {
      localStorage.setItem(tutorialStorageKey, "1");
    } catch {
      // ignore
    }
  }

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

  // Periodically persist real-time live visitor purchases to SQLite without spamming requests
  useEffect(() => {
    const timer = window.setInterval(async () => {
      if (busyRef.current || pendingLiveCashRef.current <= 0) return;
      const toFlush = Math.min(5000, pendingLiveCashRef.current);
      pendingLiveCashRef.current -= toFlush;
      try {
        const res = await fetch("/api/game/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "collect_live_sales", amount: toFlush }),
        });
        if (res.ok) {
          setPendingLiveCash((prev) => Math.max(0, prev - toFlush));
          await onRefreshRef.current();
        } else {
          pendingLiveCashRef.current += toFlush;
        }
      } catch {
        pendingLiveCashRef.current += toFlush;
      }
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  function handleShopSale(cellIndex: number, amount: number) {
    setLiveShopEarned((prev) => ({
      ...prev,
      [cellIndex]: (prev[cellIndex] || 0) + amount,
    }));
    pendingLiveCashRef.current += amount;
    setPendingLiveCash((prev) => prev + amount);
  }

  useEffect(() => {
    if (bellCooldown <= 0) return;
    const t = window.setTimeout(() => {
      setBellCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [bellCooldown]);

  async function handleInteractEntity(ev: InteractEntityEvent) {
    if (ev.kind === "tourist") sfx.click();
    else sfx.coin();

    if (ev.kind !== "tourist") {
      setToast({ type: "ok", text: ev.label });
    }
    try {
      const res = await fetch("/api/game/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "interact_reward",
          ...ev,
        }),
      });
      if (res.ok) {
        await onRefreshRef.current();
      }
    } catch {
      // ignore transient interact error
    }
  }

  function handleRingBell() {
    if (bellCooldown > 0) return;
    sfx.coin();
    setRushWaveTick((n) => n + 1);
    setBellCooldown(20);
    setToast({
      type: "ok",
      text: "已摇响街铃，周边游客正陆续前来",
    });
    void handleInteractEntity({
      kind: "tourist",
      cashDelta: 60,
      repDelta: 0,
      creditDelta: 0,
      label: "摇铃揽客热潮",
    });
  }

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

  function toggleMute() {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
    if (!next) sfx.click();
  }

  async function dispatchAction(
    payload: Record<string, unknown>,
    fx?: { cellIndex: number; text: string; color: string; burst?: boolean }
  ) {
    busyRef.current = true;
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch("/api/game/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        sfx.alert();
        throw new Error(data.error || "操作失败");
      }
      await onRefresh();

      if (payload.action === "settle_day" && data.result?.report) {
        sfx.coin();
        setLiveShopEarned({});
        const rep = data.result.report as DayReportDTO;
        setDayReceipt(rep);
        const fxs = rep.shopEarnings.map((se) => ({
          cellIndex: se.cellIndex,
          text: `+¥${se.revenue}`,
          color: "#FDE047",
          burst: true,
        }));
        if (fxs.length > 0) pushFxList(fxs);
        if (rep.newlyCompleted?.length > 0) {
          setToast({
            type: "ok",
            text: `完成「${rep.newlyCompleted[0].title}」，奖金 +¥${rep.newlyCompleted[0].rewardCash}`,
          });
        }
      } else {
        if (fx) pushFxList([fx]);
        if (data.result?.newlyCompleted?.length > 0) {
          sfx.coin();
          const m = data.result.newlyCompleted[0];
          setToast({
            type: "ok",
            text: `完成「${m.title}」，奖金 +¥${m.rewardCash}`,
          });
        } else if (payload.action === "demolish" && data.result?.refund >= 0) {
          sfx.coin();
          setToast({
            type: "ok",
            text: `已拆除「${data.result.name || "建筑"}」，自动换成金币 +¥${data.result.refund}`,
          });
        } else if (payload.action === "move") {
          setToast({
            type: "ok",
            text: data.result?.swapped ? "已互换两处建筑/步行街位置" : "已搬迁到新位置",
          });
        } else if (payload.action === "unlock_island") {
          sfx.cycle();
          setLiveShopEarned({});
          setSelectedCell(null);
          setToast({
            type: "ok",
            text: "新岛已开辟，可开始规划街区",
          });
        } else if (payload.action === "switch_island") {
          setLiveShopEarned({});
          setSelectedCell(null);
          setToast({
            type: "ok",
            text: `当前视角：${data.result?.name || "目标岛屿"}`,
          });
        } else if (payload.action === "update_town_profile") {
          setToast({
            type: "ok",
            text: `已保存名牌「${data.result?.name}」`,
          });
        } else if (payload.action === "like_rival_town") {
          sfx.coin();
          setToast({
            type: "ok",
            text: `已送花致意，获赠邻街回礼 +¥${data.result?.rewardCash || 150}`,
          });
        } else if (payload.action === "dispatch_fishing") {
          sfx.cycle();
          setToast({
            type: "ok",
            text: `渔船已驶往${data.result?.groundName || "目标海域"}`,
          });
        } else if (payload.action === "claim_fishing" && data.result?.haul) {
          sfx.coin();
          setToast({
            type: "ok",
            text: `渔船归港，售得 +¥${data.result.haul.totalValue} · ${data.result.haul.totalScore || 0} 分`,
          });
        } else if (payload.action === "upgrade_fishing_boat") {
          sfx.build();
          setToast({
            type: "ok",
            text: `船坞改装完成：${data.result?.boatLevel} 级${data.result?.boatName}`,
          });
        } else if (payload.action === "expand_land") {
          sfx.cycle();
          setToast({
            type: "ok",
            text: "外围草地已开放，现在可以继续向四周扩建了",
          });
        } else if (payload.action === "festival_fireworks") {
          setToast({
            type: "ok",
            text: "烟花祭开启，今日全街客流翻倍",
          });
        }
      }
    } catch (err) {
      setToast({
        type: "err",
        text: err instanceof Error ? err.message : "操作失败",
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function handleMoveCell(fromIndex: number, toIndex: number) {
    if (busy || fromIndex === toIndex) {
      setMovingFromCell(null);
      return;
    }
    const dstOccupied = Boolean(town.grid[toIndex]?.kind);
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
    await dispatchAction(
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

  async function handlePlaceArmed(cellIndex: number) {
    if (!armedKind || busy) return;
    const def = TILES[armedKind];
    sfx.build();
    await dispatchAction(
      { action: "build", cellIndex, kind: armedKind },
      {
        cellIndex,
        text:
          def.buildCost > 0
            ? `${def.shortName} -¥${def.buildCost}`
            : `建成${def.shortName}`,
        color: "#FDE047",
        burst: armedKind !== "road",
      }
    );
    if (armedKind !== "road") {
      setSelectedCell(cellIndex);
      if (town.cash < def.buildCost * 2) setArmedKind(null);
    }
  }

  const weatherDef = WEATHERS[town.weather] || WEATHERS.sunny;
  const currentMilestone = MILESTONES.find(
    (m) => !town.completedMilestones.includes(m.id)
  );
  const nextLandTier =
    town.landTier < LAND_TIERS.length - 1
      ? LAND_TIERS[town.landTier + 1]
      : null;

  const allDockKinds: TileKind[] = town.monumentUnlocked
    ? [...BUILDABLE_KINDS, "monument"]
    : BUILDABLE_KINDS;
  const dockKinds: TileKind[] =
    dockZone === "全部"
      ? allDockKinds
      : allDockKinds.filter((k) => TILES[k].category === dockZone);

  const inspectedCell =
    selectedCell !== null ? town.analysis.cells[selectedCell] : null;
  const inspectedDef = inspectedCell?.kind ? TILES[inspectedCell.kind] : null;
  const displayCash = town.cash + pendingLiveCash;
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

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      {/* 3D DIORAMA ISOMETRIC TOWN CANVAS */}
      <SunlitTownCanvas
        town={town}
        theme={user.activeTheme}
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
              dispatchAction({ action: "switch_island", islandId });
            }
          } else if (canUnlock) {
            dispatchAction({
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

      {/* BORDERLESS FLOATING COLLAPSIBLE GAME TOP BAR */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 p-3">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5">
          {!topCollapsed ? (
            <div className="flex flex-col items-center">
              <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFFDF8]/76 px-5 py-2 shadow-[0_6px_24px_rgba(24,20,16,0.1)] backdrop-blur-md">
            {/* Left: Street Identity & Core Economy (Editorial Serif + Hairline Dividers) */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-baseline gap-2 pr-1">
                <span className="font-display text-[16px] font-bold tracking-wider text-[#261E16]">
                  {town.name}
                </span>
                <span className="text-[11px] font-semibold tracking-wide text-[#2A6B45]">
                  {town.analysis.townRank.title}
                </span>
              </div>

              <span className="h-3.5 w-px bg-[#3A2D22]/15" />

              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[14.5px] font-bold tabular-nums text-[#1E6B40]">
                  ¥{displayCash.toLocaleString()}
                </span>
                {town.cash < 500 && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      dispatchAction(
                        { action: "emergency_loan" },
                        { cellIndex: -1, text: "周转借款 +¥2000", color: "#34D399" }
                      )
                    }
                    className="px-1.5 py-0.5 text-[11px] font-bold text-rose-700 transition hover:scale-105"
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

              <div className="flex items-center gap-2 text-[#4A3B2F]">
                <span className="font-semibold">第 {town.day} 日</span>
                <span className="text-[11px] font-medium text-[#6E5338]">
                  {weatherDef.name}
                </span>
              </div>

              <div className="hidden items-center gap-2.5 text-[11px] text-[#5B4D40] lg:flex">
                <span className="h-3.5 w-px bg-[#3A2D22]/15" />
                <span className="flex items-center gap-1 font-medium">
                  <Users className="h-3.5 w-3.5 text-[#2E6996]" />
                  {town.analysis.totalVisitors}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#1E6B40]">
                  日净{" "}
                  {town.analysis.totalExpectedProfit >= 0
                    ? `+¥${town.analysis.totalExpectedProfit}`
                    : `-¥${Math.abs(town.analysis.totalExpectedProfit)}`}
                </span>
                <span className="font-mono text-[#6E5E4F]">
                  资产 ¥{Math.round(town.netWorth).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Right: Borderless Icon + Text Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  sfx.click();
                  setDrawer("store");
                }}
                className="flex items-center gap-1 px-1.5 py-1 font-mono text-xs font-black text-amber-800 transition hover:scale-105"
              >
                <Ticket className="h-4 w-4 text-amber-600" />
                <span>{user.credits}</span>
              </button>

              <div className="hidden items-center gap-0.5 sm:flex">
                <button
                  onClick={() => setSimSpeed(0)}
                  title="暂停行人"
                  className={`rounded-lg p-1.5 transition hover:scale-110 ${
                    simSpeed === 0 ? "text-[#B8453B]" : "text-[#5B4D40]"
                  }`}
                >
                  <Pause className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setSimSpeed(1)}
                  className={`px-1.5 py-1 font-mono text-xs font-black transition hover:scale-110 ${
                    simSpeed === 1 ? "text-[#C25134] underline underline-offset-4" : "text-[#6E5E4F]"
                  }`}
                >
                  1×
                </button>
                <button
                  onClick={() => setSimSpeed(2)}
                  className={`px-1.5 py-1 font-mono text-xs font-black transition hover:scale-110 ${
                    simSpeed === 2 ? "text-[#C25134] underline underline-offset-4" : "text-[#6E5E4F]"
                  }`}
                >
                  2×
                </button>
              </div>

              <div className="hidden items-center gap-0.5 lg:flex">
                <button
                  onClick={() =>
                    setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))
                  }
                  title="缩小"
                  className="p-1.5 text-[#5B4D40] transition hover:scale-110 hover:text-[#2D2218]"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  onClick={() =>
                    setZoom((z) => Math.min(1.65, Number((z + 0.15).toFixed(2))))
                  }
                  title="放大"
                  className="p-1.5 text-[#5B4D40] transition hover:scale-110 hover:text-[#2D2218]"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>

              <button
                disabled={busy || Boolean(town.activeEvent)}
                onClick={() => dispatchAction({ action: "settle_day" })}
                className="flex items-center gap-1 px-2 py-1 text-xs font-black text-[#C44528] transition hover:scale-105 active:scale-95 disabled:opacity-45"
              >
                {town.festivalActive ? (
                  <FastForward className="h-4 w-4 text-[#D95334]" />
                ) : (
                  <Play className="h-4 w-4 fill-[#D95334] text-[#D95334]" />
                )}
                {town.festivalActive ? "烟花祭结算" : "营业结算"}
              </button>

              <button
                onClick={() => {
                  sfx.click();
                  setShowShopHud((v) => !v);
                }}
                title={showShopHud ? "隐藏地图店况标签" : "显示地图店况标签"}
                className={`flex items-center gap-1 px-1.5 py-1 text-xs font-bold transition hover:scale-105 ${
                  showShopHud ? "text-[#1F6B35]" : "text-[#7D6D5E]"
                }`}
              >
                {showShopHud ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
                <span className="hidden xl:inline">店况</span>
              </button>

              <button
                onClick={() => {
                  sfx.click();
                  setTutorialStep(0);
                  setTutorialOpen((v) => !v);
                }}
                title="掌柜新手教程"
                className="flex items-center gap-1 px-1.5 py-1 text-xs font-bold text-[#4A3B2F] transition hover:scale-105"
              >
                <HelpCircle className="h-4 w-4 text-[#9C6514]" />
                <span className="hidden lg:inline">教程</span>
              </button>

              <button
                onClick={toggleMute}
                title={muted ? "开启声音" : "静音"}
                className="p-1.5 text-[#4A3B2F] transition hover:scale-110"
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
                title={user.username}
                className="flex items-center gap-1 px-1.5 py-1 text-xs font-bold text-[#3A2D22] transition hover:scale-105"
              >
                <UserCircle2 className="h-4 w-4 text-[#9C6514]" />
                <span className="hidden md:inline">{user.username}</span>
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
                className="pointer-events-auto mt-1 flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-black text-[#2D2218] [text-shadow:0_1px_4px_rgba(255,255,255,0.95)] transition hover:scale-105"
              >
                <ChevronUp className="h-3.5 w-3.5" />
                收起顶栏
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
                className="pointer-events-auto flex items-center gap-2 rounded-full bg-[#FFFBF2]/75 px-3.5 py-1 text-xs font-bold text-[#2D2218] shadow-sm backdrop-blur-md transition hover:scale-105"
              >
                <span className="font-mono font-black text-[#1E6B40]">
                  ¥{displayCash.toLocaleString()}
                </span>
                <span className="text-[#9E8B74]">·</span>
                <span className="font-mono text-[11px] font-bold text-[#1E6B40]">
                  日净
                  {town.analysis.totalExpectedProfit >= 0
                    ? `+¥${town.analysis.totalExpectedProfit}`
                    : `-¥${Math.abs(town.analysis.totalExpectedProfit)}`}
                </span>
                <span className="text-[#9E8B74]">·</span>
                <span className="text-[11px] text-[#4A3B2F]">
                  第{town.day}天
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#9C6514]" />
              </button>
            </div>
          )}

          {/* Tucked Sub-row: Compact Milestone Tag (Left) + Armed/Toast Status (Center) */}
          <div className="flex items-start justify-between gap-2 px-1">
            {currentMilestone ? (
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-[#CBB694] bg-[#FFFBF2]/90 px-3 py-1 text-[11px] font-semibold text-[#4E3E30] shadow-sm backdrop-blur-sm">
                <span className="text-[#9C6514]">街区目标</span>
                <span>{currentMilestone.title}</span>
                <span className="rounded bg-[#F6E4BA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#7C5012]">
                  +¥{currentMilestone.rewardCash}
                </span>
              </div>
            ) : (
              <div />
            )}

            <div className="flex flex-col items-end gap-1.5">
              {movingFromCell !== null && movingSourceDef && (
                <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-sky-500 bg-sky-50/95 px-3.5 py-1 text-xs font-bold text-sky-900 shadow-sm">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-sky-600" />
                  <span>
                    搬迁「{movingSourceDef.name}」：点击任意已开放地块移动或互换
                  </span>
                  <button
                    onClick={() => setMovingFromCell(null)}
                    className="rounded-lg bg-sky-600 px-2 py-0.5 text-[11px] text-white"
                  >
                    取消
                  </button>
                </div>
              )}

              {armedKind && (
                <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#3E7B52] bg-[#E8F6EA]/95 px-3.5 py-1 text-xs font-bold text-[#1E4F2F] shadow-sm">
                  <span>
                    点选草地摆放「{TILES[armedKind].name}」
                    {armedKind === "road" ? "（可连续铺路）" : ""}
                  </span>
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
                  className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-1 text-xs font-semibold shadow-sm ${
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
        progress={tutorialProgress}
        onStepChange={(next) => {
          sfx.click();
          setTutorialStep(next);
        }}
        onClose={closeTutorial}
      />

      {/* LEFT-EDGE COLLAPSIBLE BORDERLESS FLOATING ICON + TEXT SIDEBAR */}
      {(() => {
        const voy = town.fishing?.activeVoyage;
        const fishReady = Boolean(voy && fishingNow >= voy.endsAt);
        const fishRemain = voy
          ? Math.max(0, Math.ceil((voy.endsAt - fishingNow) / 1000))
          : 0;
        return (
          <aside className="fixed left-3 top-1/2 z-20 flex -translate-y-1/2 flex-col items-start gap-2.5">
            {!leftCollapsed ? (
              <>
                <button
                  onClick={() => {
                    sfx.click();
                    setDrawer("fishing");
                  }}
                  title="出海捕鱼业务：派渔船远海捕捞变现，并为全岛餐饮提供鲜鱼加成"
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
                  <span className="text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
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
                  title="摇响招财铃，召唤一波游客热购！"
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
                  <span className="text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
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
                  <span className="text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    店铺账
                  </span>
                </button>

                <button
                  onClick={() => {
                    sfx.click();
                    setDrawer("store");
                  }}
                  className="flex flex-col items-center gap-0.5 px-1.5 py-1 text-[#2D2218] transition hover:scale-110 active:scale-95"
                >
                  <Store className="h-5 w-5 text-[#D97706] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                  <span className="text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    庆典店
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
                    <span className="text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                      扩地块
                    </span>
                  </button>
                )}

                <button
                  onClick={() => {
                    sfx.click();
                    setDrawer("leaderboard");
                  }}
                  className="flex flex-col items-center gap-0.5 px-1.5 py-1 text-[#2D2218] transition hover:scale-110 active:scale-95"
                >
                  <Award className="h-5 w-5 text-[#15803D] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                  <span className="text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]">
                    名街榜
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setLeftCollapsed(true);
                  }}
                  title="收起左侧功能栏"
                  className="mt-1 flex items-center gap-0.5 px-1 py-0.5 text-[10.5px] font-black text-[#5B4D40] [text-shadow:0_1px_4px_rgba(255,255,255,0.96)] transition hover:scale-105"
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
                title="展开左侧功能栏"
                className="relative flex flex-col items-center gap-0.5 px-1 py-1 text-[#2D2218] [text-shadow:0_1px_4px_rgba(255,255,255,0.98)] transition hover:scale-110"
              >
                {fishReady && (
                  <span className="absolute right-0 top-0 h-2.5 w-2.5 animate-ping rounded-full bg-amber-400" />
                )}
                <ChevronRight className="h-5 w-5 text-[#0369A1] drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)]" />
                <span className="text-[10.5px] font-black">
                  {fishReady ? "收鱼" : "业务"}
                </span>
              </button>
            )}
          </aside>
        );
      })()}

      {/* DAILY LEDGER PAPER RECEIPT (AFTER SETTLING A DAY) */}
      {dayReceipt && !inspectedCell?.kind && (
        <div className="fixed bottom-32 right-4 z-20 w-72 space-y-2.5 rounded-2xl border border-[#8E7559]/70 bg-[#FFFBF2]/96 p-4 shadow-[0_12px_30px_rgba(45,35,24,0.18)] backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-dashed border-[#D8C8AE] pb-2">
            <span className="text-xs font-black text-[#3A2D22]">
              第 {dayReceipt.day} 天账单 · {dayReceipt.weatherName}
            </span>
            <button
              onClick={() => setDayReceipt(null)}
              className="rounded p-0.5 text-[#7A6A5B] hover:bg-[#EFE6D6]"
            >
              <X className="h-4 w-4" />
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
              <span className="text-[#6E5E4F]">店铺营业额</span>
              <span className="font-mono font-bold text-[#2A7B4F]">
                +¥{dayReceipt.totalRevenue.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5E4F]">租金与工资</span>
              <span className="font-mono font-bold text-[#B8453B]">
                -¥{dayReceipt.totalCost.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between border-t border-dashed border-[#D8C8AE] pt-1.5 text-sm font-black">
              <span>今日净赚</span>
              <span
                className={`font-mono ${
                  dayReceipt.netProfit >= 0
                    ? "text-[#2A7B4F]"
                    : "text-[#B8453B]"
                }`}
              >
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

      {/* RIGHT-EDGE ROAD QUICK ACTION CARD */}
      {inspectedCell && inspectedDef && inspectedCell.kind === "road" && (
        <div className="fixed right-4 top-1/2 z-20 w-72 -translate-y-1/2 space-y-3 rounded-2xl border border-[#8E7559]/70 bg-[#FFFBF2]/96 p-4 shadow-[0_14px_34px_rgba(45,35,24,0.18)] backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <TownThumbIcon kind="road" size={48} />
              <div>
                <div className="text-sm font-black text-[#3A2D22]">
                  {inspectedDef.name}
                </div>
                <div className="mt-0.5 text-[11px] text-[#6E5E4F]">
                  可自由换位，或拆除自动换回金币
                </div>
              </div>
            </div>
            <button
              onClick={() => setSelectedCell(null)}
              className="rounded-lg p-1 text-[#7A6A5B] hover:bg-[#EFE6D6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex gap-2">
            <button
              disabled={busy}
              onClick={() => {
                sfx.click();
                setArmedKind(null);
                setMovingFromCell(inspectedCell.cellIndex);
                setSelectedCell(null);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400 bg-sky-50 py-2 text-xs font-black text-sky-900 hover:bg-sky-100"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              换位置
            </button>
            <button
              disabled={busy}
              onClick={() => {
                sfx.coin();
                const idx = inspectedCell.cellIndex;
                dispatchAction(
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
              className="flex items-center justify-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              +¥{demolishRefund}
            </button>
          </div>
        </div>
      )}

      {/* RIGHT-EDGE SHOP INSPECTOR */}
      {inspectedCell && inspectedDef && inspectedCell.kind !== "road" && (
        <div className="fixed right-4 top-1/2 z-20 w-76 -translate-y-1/2 space-y-3 rounded-2xl border border-[#8E7559]/70 bg-[#FFFBF2]/96 p-4 shadow-[0_14px_34px_rgba(45,35,24,0.18)] backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <TownThumbIcon kind={inspectedDef.kind} size={54} />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-black text-[#3A2D22]">
                    {getIslandBuildingTrait(town.activeIsland, inspectedDef.kind).localName}
                  </span>
                  <span className="rounded bg-[#F6E4BA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#7C5012]">
                    Lv.{inspectedCell.level}
                  </span>
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[#0369A1]">
                  本岛特色：{getIslandBuildingTrait(town.activeIsland, inspectedDef.kind).specialty}
                </div>
                {inspectedDef.maxLevel > 1 && (
                  <div className="mt-1 flex items-center gap-1">
                    {[1, 2, 3].map((lv) => (
                      <span
                        key={lv}
                        className={`h-1.5 w-5 rounded-full ${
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
                        ? "旗舰形态"
                        : inspectedCell.level === 2
                        ? "洋馆形态"
                        : "基础形态"}
                    </span>
                  </div>
                )}
                <div className="mt-0.5 text-[11px] text-[#6E5E4F]">
                  <strong
                    className={
                      inspectedCell.mood === "未通道路" ||
                      inspectedCell.mood === "偏贵"
                        ? "text-[#B8453B]"
                        : inspectedCell.mood === "排队拥挤"
                        ? "text-[#C76224]"
                        : "text-[#2A7B4F]"
                    }
                  >
                    {inspectedCell.mood}
                  </strong>
                </div>
              </div>
            </div>
            <button
              onClick={() => setSelectedCell(null)}
              className="rounded-lg p-1 text-[#7A6A5B] hover:bg-[#EFE6D6]"
            >
              <X className="h-4 w-4" />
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
                  <div className="text-[10px] text-[#7D6D5E]">租金与工资</div>
                  <div className="font-mono font-bold text-[#B8453B]">
                    -¥{inspectedCell.dailyRent + inspectedCell.dailyWages}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#E5D7BF] bg-[#F7F0E2] px-3 py-2 text-xs">
                <div>
                  <div className="font-bold text-[#3A2D22]">
                    店员 {inspectedCell.staff} / 3 人
                  </div>
                  <div className="text-[10px] text-[#6E5E4F]">
                    接待上限 {inspectedCell.capacity} 客（来客{" "}
                    {inspectedCell.projectedCustomers}）
                  </div>
                </div>
                {hireCost !== null ? (
                  <button
                    disabled={busy || town.cash < hireCost}
                    onClick={() => {
                      sfx.click();
                      dispatchAction(
                        { action: "hire_staff", cellIndex: inspectedCell.cellIndex },
                        {
                          cellIndex: inspectedCell.cellIndex,
                          text: "+1 店员",
                          color: "#34D399",
                        }
                      );
                    }}
                    className="flex items-center gap-1 rounded-xl border border-[#3E6E92] bg-[#DCEEFB] px-2.5 py-1.5 text-[11px] font-bold text-[#224A68] hover:bg-[#CBE5F8] disabled:opacity-45"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    招人 ¥{hireCost}
                  </button>
                ) : (
                  <span className="text-[10px] font-bold text-[#2A7B4F]">
                    已满编
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#5B4D40]">
                  定价档位
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["budget", "standard", "premium"] as PricingTier[]).map(
                    (tier) => {
                      const pDef = PRICING_TIERS[tier];
                      const active = inspectedCell.pricing === tier;
                      return (
                        <button
                          key={tier}
                          disabled={busy}
                          onClick={() => {
                            sfx.click();
                            dispatchAction({
                              action: "set_pricing",
                              cellIndex: inspectedCell.cellIndex,
                              pricing: tier,
                            });
                          }}
                          className={`rounded-xl border py-1.5 text-[11px] font-bold transition ${
                            active
                              ? "border-[#8C6226] bg-[#F7E2B2] text-[#4A3310]"
                              : "border-[#DFD1BA] bg-[#F7F0E2] text-[#6E5E4F] hover:bg-[#EFE6D4]"
                          }`}
                        >
                          {pDef.label}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </>
          )}

          {inspectedCell.comboTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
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
            <p className="text-[11px] leading-relaxed text-[#6E5E4F]">
              {inspectedDef.comboHint}
            </p>
          )}

          <div className="space-y-2 pt-1">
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
                    disabled={busy || displayCash < upgradeCost}
                    onClick={() => {
                      sfx.build();
                      dispatchAction(
                        {
                          action: "build",
                          cellIndex: inspectedCell.cellIndex,
                          kind: inspectedCell.kind,
                        },
                        {
                          cellIndex: inspectedCell.cellIndex,
                          text: `升至 ${getBuildingStageName(inspectedDef.kind, inspectedCell.level + 1)}`,
                          color: "#FDE047",
                        }
                      );
                    }}
                    className="flex-1 rounded-xl border border-[#A66B14] bg-gradient-to-b from-[#F7BD4A] to-[#E29A21] py-2 text-xs font-black text-[#3A2405] shadow-[0_2px_0_#A66B14] disabled:opacity-45"
                  >
                    升级 Lv.{inspectedCell.level + 1} · ¥{upgradeCost}
                  </button>
                ) : (
                  <div className="flex-1 rounded-xl border border-[#EAD4A2] bg-[#FFF6DF] py-2 text-center text-xs font-black text-[#8C5B12]">
                    已达顶级旗舰形态 ★★★
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <button
                disabled={busy}
                onClick={() => {
                  sfx.click();
                  setArmedKind(null);
                  setMovingFromCell(inspectedCell.cellIndex);
                  setSelectedCell(null);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400 bg-sky-50 py-2 text-xs font-black text-sky-900 hover:bg-sky-100"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                换位置
              </button>
              {inspectedCell.kind !== "station" && (
                <button
                  disabled={busy}
                  onClick={() => {
                    sfx.coin();
                    const idx = inspectedCell.cellIndex;
                    dispatchAction(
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
                  title={`拆除自动换成金币 +¥${demolishRefund}`}
                  className="flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  +¥{demolishRefund}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER COLLAPSIBLE 3D BUILDING DOCK */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5 px-3">
        {!dockCollapsed && hoveredDock && (() => {
          const trait = getIslandBuildingTrait(town.activeIsland, hoveredDock);
          return (
            <div className="rounded-xl border border-[#8E7559]/60 bg-[#FFFBF2]/95 px-4 py-1.5 text-center shadow-md backdrop-blur-md">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#3A2D22]">
                <span>{trait.localName}</span>
                <span className="font-mono text-[#2A7B4F]">
                  {TILES[hoveredDock].buildCost > 0
                    ? `¥${TILES[hoveredDock].buildCost}`
                    : "免费"}
                </span>
                {trait.bonusPct > 0 && (
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-800">
                    {trait.bonusTag}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-[#5B4D40]">
                {trait.specialty} · {TILES[hoveredDock].comboHint}
              </p>
            </div>
          );
        })()}

        {!dockCollapsed ? (
          <div className="flex max-w-full flex-col items-center">
            <div className="pointer-events-auto mb-1 flex flex-wrap items-center justify-center gap-3">
              {ZONE_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setDockZone(tab);
                  }}
                  className={`px-1 py-0.5 text-[11px] font-black [text-shadow:0_1px_4px_rgba(255,255,255,0.98)] transition hover:scale-105 ${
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
                className="flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-black text-[#5B4D40] [text-shadow:0_1px_4px_rgba(255,255,255,0.95)] transition hover:scale-105"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                收起
              </button>
            </div>
            <div className="pointer-events-auto flex max-w-full items-center gap-2 overflow-x-auto rounded-2xl bg-[#FFFBF2]/68 px-3 py-1.5 shadow-[0_10px_28px_rgba(24,20,16,0.14)] backdrop-blur-md">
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
                    className={`flex w-[74px] shrink-0 flex-col items-center p-1 transition-all md:w-[82px] ${
                      isArmed
                        ? "-translate-y-2 scale-105 drop-shadow-[0_6px_12px_rgba(217,119,6,0.45)]"
                        : affordable
                        ? "hover:-translate-y-1 hover:scale-105"
                        : "opacity-50"
                    }`}
                  >
                    <TownThumbIcon kind={kind} size={50} />
                    <span className="mt-0.5 truncate text-[11px] font-black text-[#2D2218]">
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
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 text-xs font-black text-[#2D2218] [text-shadow:0_1px_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)] transition hover:scale-105"
          >
            <ChevronUp className="h-4 w-4 text-[#9C6514]" />
            展开建筑栏
          </button>
        )}
      </div>

      {/* TOWN EVENT MODAL */}
      {town.activeEvent && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C47C1A]" />
              <div>
                <div className="text-[11px] font-bold text-[#9C6514]">
                  街区见闻
                </div>
                <h3 className="mt-0.5 text-base font-black text-[#3A2D22]">
                  {town.activeEvent.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5B4D40]">
                  {town.activeEvent.description}
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {town.activeEvent.choices.map((ch) => (
                <button
                  key={ch.id}
                  disabled={busy}
                  onClick={() => {
                    sfx.click();
                    dispatchAction({ action: "resolve_event", choiceId: ch.id });
                  }}
                  className="rounded-xl border border-[#D4C2A5] bg-[#F7F0E2] p-3.5 text-left transition hover:border-[#9E7652] hover:bg-[#FBEED3]"
                >
                  <div className="text-xs font-bold text-[#3A2D22]">
                    {ch.label}
                  </div>
                  <div className="mt-1 text-[11px] text-[#6E5E4F]">
                    {ch.summary}
                  </div>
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
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-3">
              <h3 className="flex items-center gap-2 text-base font-black text-[#3A2D22]">
                <Maximize2 className="h-4 w-4 text-[#2A7B4F]" />
                扩建土地 · {nextLandTier.name}
              </h3>
              <button onClick={() => setDrawer(null)}>
                <X className="h-4 w-4 text-[#7A6A5B]" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[#5B4D40]">
              把外围草地纳入街区，可建面积将从{" "}
              <strong>{LAND_TIERS[town.landTier].tiles} 格</strong> 扩大到{" "}
              <strong className="text-[#2A7B4F]">{nextLandTier.tiles} 格</strong>
              ，可以规划更多美食巷与百货影院。
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                disabled={busy || town.cash < nextLandTier.costCash}
                onClick={async () => {
                  await dispatchAction({
                    action: "expand_land",
                    useCredits: false,
                  });
                  setDrawer(null);
                }}
                className="rounded-xl border border-[#1E613B] bg-[#2F8554] py-2.5 text-xs font-black text-white shadow-sm disabled:opacity-45"
              >
                现金扩地 ¥{nextLandTier.costCash.toLocaleString()}
              </button>
              <button
                disabled={busy || user.credits < nextLandTier.costCredits}
                onClick={async () => {
                  await dispatchAction({
                    action: "expand_land",
                    useCredits: true,
                  });
                  setDrawer(null);
                }}
                className="flex items-center justify-center gap-1 rounded-xl border border-[#A66B14] bg-[#F5BA46] py-2.5 text-xs font-black text-[#3A2405] shadow-sm disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" />
                特许扩地 ({nextLandTier.costCredits} 券)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STORE / LEADERBOARD DRAWERS */}
      {(drawer === "store" || drawer === "leaderboard") && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/40 p-4 backdrop-blur-sm"
          onClick={() => setDrawer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-5 shadow-2xl md:p-6"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
              <div className="text-base font-black text-[#3A2D22]">
                {drawer === "store" && "街区庆典阁"}
                {drawer === "leaderboard" && "名街排行与每日账本"}
              </div>
              <button
                onClick={() => setDrawer(null)}
                className="flex items-center gap-1 rounded-xl border border-[#D4C2A5] bg-[#F7F0E2] px-3 py-1.5 text-xs font-bold text-[#3A2D22] hover:bg-[#EFE5D2]"
              >
                <X className="h-4 w-4" />
                回到街区
              </button>
            </div>

            {drawer === "store" && (
              <TownStorePanel
                snapshot={snapshot}
                busy={busy}
                onAction={(p) => dispatchAction(p)}
                onRefresh={onRefresh}
              />
            )}

            {drawer === "leaderboard" && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#DFD1BA] bg-[#F7F0E2] p-5 lg:col-span-6">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-[#3A2D22]">
                    <Award className="h-4 w-4 text-[#B87324]" />
                    晴空名街榜
                  </h3>
                  <div className="space-y-2 text-xs">
                    {snapshot.leaderboard.map((row, idx) => (
                      <div
                        key={row.town_name}
                        className="flex items-center justify-between rounded-xl border border-[#E5D9C5] bg-[#FFFBF2] px-4 py-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-black text-[#B87324]">
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="font-bold text-[#3A2D22]">
                              {row.town_name}
                            </div>
                            <div className="text-[11px] text-[#7D6D5E]">
                              {row.username} · 第 {row.day} 天 ·{" "}
                              {LAND_TIERS[row.land_tier]?.name} · 口碑{" "}
                              {row.reputation}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-black text-[#2A7B4F]">
                            ¥{Math.round(row.net_worth).toLocaleString()}
                          </span>
                          {row.town_name !== town.name && (
                            <button
                              disabled={
                                busy ||
                                town.likedTownsToday.includes(row.town_name)
                              }
                              onClick={() =>
                                dispatchAction({
                                  action: "like_rival_town",
                                  targetKey: row.town_name,
                                })
                              }
                              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                                town.likedTownsToday.includes(row.town_name)
                                  ? "border-[#E5D7BF] bg-[#F5ECDC] text-[#8C7D6E]"
                                  : "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              }`}
                            >
                              <Heart
                                className={`h-3 w-3 ${
                                  town.likedTownsToday.includes(row.town_name)
                                    ? "fill-rose-400 text-rose-400"
                                    : "text-rose-500"
                                }`}
                              />
                              {town.likedTownsToday.includes(row.town_name)
                                ? "已送花"
                                : "送花+¥150"}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DFD1BA] bg-[#F7F0E2] p-5 lg:col-span-6">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-[#3A2D22]">
                    <ScrollText className="h-4 w-4 text-[#3C6E96]" />
                    近期收支账本
                  </h3>
                  <div className="max-h-[420px] space-y-2 overflow-y-auto text-xs">
                    {snapshot.recentLogs && snapshot.recentLogs.length > 0 ? (
                      snapshot.recentLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between rounded-xl border border-[#E5D9C5] bg-[#FFFBF2] px-3.5 py-2.5"
                        >
                          <div className="min-w-0 pr-3">
                            <span className="mr-2 rounded bg-[#EFE6D6] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5B4D40]">
                              D{log.day}
                            </span>
                            <span className="text-[#3A2D22]">{log.summary}</span>
                          </div>
                          {log.delta_cash !== 0 && (
                            <span
                              className={`shrink-0 font-mono font-bold ${
                                log.delta_cash > 0
                                  ? "text-[#2A7B4F]"
                                  : "text-[#B8453B]"
                              }`}
                            >
                              {log.delta_cash > 0
                                ? `+¥${Math.round(log.delta_cash)}`
                                : `-¥${Math.round(Math.abs(log.delta_cash))}`}
                            </span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="py-8 text-center text-[#8C7D6E]">
                        还没有流水，先摆两家新店再点右上角「营业结算」吧
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {drawer === "fishing" && (
        <FishingModal
          town={town}
          busy={busy}
          onDispatch={(groundId: FishingGroundId) =>
            dispatchAction({ action: "dispatch_fishing", groundId })
          }
          onClaim={(skillBonusPct: number) =>
            dispatchAction({ action: "claim_fishing", skillBonusPct })
          }
          onUpgradeBoat={() =>
            dispatchAction({ action: "upgrade_fishing_boat" })
          }
          onClose={() => setDrawer(null)}
        />
      )}

      {drawer === "shops" && (
        <ShopOverviewModal
          town={town}
          festivalTokens={user.credits}
          liveShopEarned={liveShopEarned}
          busy={busy}
          onAction={(p) => dispatchAction(p)}
          onFocusCell={(idx) => setSelectedCell(idx)}
          onClose={() => setDrawer(null)}
        />
      )}

      {drawer === "account" && (
        <AccountModal
          currentUser={user}
          onClose={() => setDrawer(null)}
          onSuccess={onRefresh}
        />
      )}
    </div>
  );
}
