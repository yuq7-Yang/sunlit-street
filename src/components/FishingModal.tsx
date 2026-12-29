"use client";

import React, { useEffect, useState } from "react";
import {
  Anchor,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  Compass,
  Fish,
  Lock,
  Ship,
  Sparkles,
  X,
} from "lucide-react";
import {
  FISH_SPECIES,
  FISHING_BOAT_LEVELS,
  FISHING_GROUNDS,
  getFishingVoyageDurationMs,
  type FishingGroundId,
  type FishRarity,
} from "@/lib/game-config";
import type { TownDTO } from "./types";

const RARITY_BADGE: Record<FishRarity, string> = {
  普通: "bg-slate-100 text-slate-700 border-slate-200",
  精品: "bg-sky-50 text-sky-800 border-sky-200",
  珍稀: "bg-purple-50 text-purple-800 border-purple-200",
  传说: "bg-amber-100 text-amber-900 border-amber-300",
};

export function FishingModal({
  town,
  busy = false,
  onDispatch,
  onClaim,
  onUpgradeBoat,
  onClose,
}: {
  town: TownDTO;
  busy?: boolean;
  onDispatch: (groundId: FishingGroundId) => void;
  onClaim: () => void;
  onUpgradeBoat: () => void;
  onClose: () => void;
}) {
  const fishing = town.fishing;
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!fishing.activeVoyage) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [fishing.activeVoyage]);

  const boatIdx = Math.max(
    0,
    Math.min(FISHING_BOAT_LEVELS.length - 1, (fishing.boatLevel || 1) - 1)
  );
  const boatSpec = FISHING_BOAT_LEVELS[boatIdx];
  const nextBoat =
    boatIdx + 1 < FISHING_BOAT_LEVELS.length
      ? FISHING_BOAT_LEVELS[boatIdx + 1]
      : null;

  const voy = fishing.activeVoyage;
  const voyGround = voy
    ? FISHING_GROUNDS.find((g) => g.id === voy.groundId)
    : null;
  const voyRemainMs = voy ? Math.max(0, voy.endsAt - nowMs) : 0;
  const voyTotalMs = voy ? Math.max(1000, voy.endsAt - voy.startedAt) : 1000;
  const voyPct = voy
    ? Math.min(100, Math.round(((voyTotalMs - voyRemainMs) / voyTotalMs) * 100))
    : 0;
  const voyReady = Boolean(voy && voyRemainMs <= 0);
  const freshActive = fishing.freshSupplyUntilDay >= town.day;
  const discoveredSet = new Set(fishing.discoveredSpecies || []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#8E7559]/75 bg-[#FFFBF2] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6DAC4] bg-gradient-to-r from-[#E0F2FE] via-[#FFFBF2] to-[#FEF3C7] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0284C7] text-white shadow-sm">
              <Ship className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-[#1E3A5F]">
                  群岛出海捕鱼业务
                </h2>
                <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[11px] font-extrabold text-[#0369A1]">
                  Lv.{boatSpec.level} {boatSpec.name}
                </span>
              </div>
              <p className="text-[11px] text-[#5B4D40]">
                派渔船前往群岛各大渔场捕捞变现，归港后还为全岛餐饮带来「鲜鱼直供 +15%」
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#6E5E4F] hover:bg-[#EFE6D6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Status Strip: Fresh Supply + Fleet Upgrade */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#D9CBB2] bg-[#FAF4E8] p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#3A2D22]">
                <span className="flex items-center gap-1.5">
                  <Anchor className="h-4 w-4 text-[#0284C7]" />
                  渔船战力 · 累计出海 {fishing.totalTrips} 次
                </span>
                <span className="font-mono text-[#1E6B40]">
                  总创收 ¥{fishing.totalEarned.toLocaleString()}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="rounded-xl bg-white/80 py-1.5">
                  <div className="text-[#7A6A5B]">渔获倍率</div>
                  <div className="font-mono font-black text-[#0369A1]">
                    ×{boatSpec.yieldMult.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 py-1.5">
                  <div className="text-[#7A6A5B]">稀有加成</div>
                  <div className="font-mono font-black text-[#9333EA]">
                    +{boatSpec.rareBonusPct}%
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 py-1.5">
                  <div className="text-[#7A6A5B]">单趟货箱</div>
                  <div className="font-mono font-black text-[#B45309]">
                    {boatSpec.maxBoxes} 箱
                  </div>
                </div>
              </div>
              {nextBoat ? (
                <button
                  disabled={busy || town.cash < nextBoat.upgradeCost}
                  onClick={onUpgradeBoat}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0284C7] py-2 text-xs font-black text-white shadow-sm transition hover:bg-[#0369A1] disabled:opacity-45"
                >
                  <ArrowUpCircle className="h-4 w-4" />
                  升级至 Lv.{nextBoat.level} {nextBoat.name}（¥
                  {nextBoat.upgradeCost.toLocaleString()}）
                </button>
              ) : (
                <div className="mt-2.5 flex items-center justify-center gap-1 rounded-xl bg-amber-100 py-1.5 text-xs font-black text-amber-900">
                  <Sparkles className="h-3.5 w-3.5" />
                  已升级至顶级群岛远洋舰队！
                </div>
              )}
            </div>

            {/* Active Voyage or Fresh Supply Box */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-3.5">
              {voy ? (
                <div>
                  <div className="flex items-center justify-between text-xs font-black text-[#0369A1]">
                    <span className="flex items-center gap-1.5">
                      <Compass className="h-4 w-4 animate-spin" />
                      当前航线：{voyGround?.name}
                    </span>
                    <span className="font-mono">
                      {voyReady
                        ? "已返航!"
                        : `${Math.ceil(voyRemainMs / 1000)} 秒`}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-sky-200/80">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        voyReady ? "bg-emerald-500" : "bg-sky-600"
                      }`}
                      style={{ width: `${voyPct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#3B5978]">
                    {voyReady
                      ? "渔船已满载鲜活渔获返回港湾，立即起网验收变现！"
                      : "拖网作业中，关掉窗口也不影响航行进度，渔船会自己在海上航行。"}
                  </p>
                  {voyReady && (
                    <button
                      disabled={busy}
                      onClick={onClaim}
                      className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2 text-xs font-black text-white shadow-md transition hover:brightness-105 disabled:opacity-50"
                    >
                      <Fish className="h-4 w-4" />
                      起网收鱼 · 立即变现！
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#0369A1]">
                    <Fish className="h-4 w-4" />
                    渔船已在港湾待命
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
                    在下方任选一片渔场即可立即扬帆出海。航程只需 10~35 秒，归港即得现金与口碑奖励！
                  </p>
                </div>
              )}

              <div
                className={`mt-2.5 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                  freshActive
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-white/75 text-[#64748B]"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {freshActive
                  ? "鲜鱼直供生效中：全岛咖啡馆/面包房/拉面屋营收 +15%"
                  : "收网一次即可激活全岛餐饮「鲜鱼直供 +15%」加成"}
              </div>
            </div>
          </div>

          {/* Last Catch Receipt Showcase */}
          {fishing.lastCatch && (
            <div className="rounded-2xl border border-amber-300/80 bg-amber-50/85 p-3.5">
              <div className="flex items-center justify-between text-xs font-black text-amber-950">
                <span>最近一网收获 · {fishing.lastCatch.groundName}</span>
                <span className="font-mono text-sm text-[#1E6B40]">
                  +¥{fishing.lastCatch.totalValue.toLocaleString()} · 口碑 +
                  {fishing.lastCatch.repBonus}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {fishing.lastCatch.items.map((it) => (
                  <div
                    key={it.speciesId}
                    className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${RARITY_BADGE[it.rarity]}`}
                  >
                    <span>{it.emoji}</span>
                    <span>
                      {it.name} ×{it.count}
                    </span>
                    <span className="font-mono opacity-80">
                      +¥{it.totalValue}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3 Fishing Grounds */}
          <div>
            <h3 className="mb-2 text-xs font-black text-[#3A2D22]">
              选择目标渔场 · 扬帆出海
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {FISHING_GROUNDS.map((g) => {
                const unlocked = (fishing.boatLevel || 1) >= g.minBoatLevel;
                const durSec = Math.round(
                  getFishingVoyageDurationMs(g.id, fishing.boatLevel || 1) / 1000
                );
                const canSail =
                  unlocked && !voy && !busy && town.cash >= g.costCash;
                return (
                  <div
                    key={g.id}
                    className={`flex flex-col justify-between rounded-2xl border p-3 transition ${
                      unlocked
                        ? "border-[#D9CBB2] bg-white"
                        : "border-slate-200 bg-slate-50/80 opacity-80"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-sm font-black"
                          style={{ color: g.accentColor }}
                        >
                          {g.name}
                        </span>
                        <span className="flex items-center gap-0.5 text-[10px] font-bold text-[#6E5E4F]">
                          <Clock className="h-3 w-3" />
                          {durSec}s
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] font-bold text-[#7A6A5B]">
                        {g.subtitle}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#5B4D40]">
                        {g.description}
                      </p>
                    </div>
                    <button
                      disabled={!canSail}
                      onClick={() => onDispatch(g.id)}
                      className={`mt-3 flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-black transition ${
                        !unlocked
                          ? "bg-slate-200 text-slate-600"
                          : canSail
                          ? "bg-[#1E6B40] text-white hover:bg-[#175532]"
                          : "bg-stone-200 text-stone-500"
                      }`}
                    >
                      {!unlocked ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          需渔船 Lv.{g.minBoatLevel}
                        </>
                      ) : voy ? (
                        "航行中..."
                      ) : (
                        <>
                          <Ship className="h-3.5 w-3.5" />
                          出海补给 ¥{g.costCash}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Marine Encyclopedia (12 Species) */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-black text-[#3A2D22]">
              <span>群岛渔获图鉴</span>
              <span className="font-mono text-[#0369A1]">
                已点亮 {discoveredSet.size} / {FISH_SPECIES.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {FISH_SPECIES.map((sp) => {
                const seen = discoveredSet.has(sp.id);
                return (
                  <div
                    key={sp.id}
                    title={seen ? sp.note : "出海捕捞解锁该鱼种"}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                      seen
                        ? RARITY_BADGE[sp.rarity]
                        : "border-dashed border-stone-300 bg-stone-100/70 text-stone-400"
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {seen ? sp.emoji : "❔"} {seen ? sp.name : "未知海产"}
                      </span>
                      <span className="text-[9px]">{sp.rarity}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] opacity-80">
                      {seen ? `市价约 ¥${sp.basePrice}` : "待捕获"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
