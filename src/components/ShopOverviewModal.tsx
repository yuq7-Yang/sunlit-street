"use client";

import React from "react";
import {
  ArrowUpCircle,
  Building2,
  Coins,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  getBuildingStageName,
  LAND_TIERS,
  PRICING_TIERS,
  TILES,
  type PricingTier,
} from "@/lib/game-config";
import type { TownDTO } from "./types";
import { TownThumbIcon } from "./TownThumbIcon";
import { sfx } from "@/lib/sfx";

export function ShopOverviewModal({
  town,
  festivalTokens,
  liveShopEarned = {},
  busy = false,
  onAction,
  onFocusCell,
  onClose,
}: {
  town: TownDTO;
  festivalTokens: number;
  liveShopEarned?: Record<number, number>;
  busy?: boolean;
  onAction: (payload: Record<string, unknown>) => void;
  onFocusCell: (cellIndex: number) => void;
  onClose: () => void;
}) {
  const shops = town.analysis.cells
    .filter((c) => c.kind && TILES[c.kind].isShop)
    .sort((a, b) => b.projectedProfit - a.projectedProfit);

  const landmarks = town.analysis.cells.filter(
    (c) => c.kind && (c.kind === "park" || c.kind === "monument")
  );

  const landSpec = LAND_TIERS[town.landTier] || LAND_TIERS[0];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/45 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#8E7559] bg-[#FFFBF2] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5D9C5] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#9C6514]" />
            <h3 className="text-base font-black text-[#3A2D22]">
              街区店铺总览与经营台账
            </h3>
            <span className="rounded-md bg-[#E8F3E4] px-2 py-0.5 text-[11px] font-bold text-[#2F6A3B]">
              {shops.length} 家店铺 · {landSpec.name}
            </span>
          </div>
          <button
            onClick={onClose}
            className="flex items-center gap-1 rounded-xl border border-[#D4C2A5] bg-[#F7F0E2] px-3 py-1.5 text-xs font-bold text-[#3A2D22] hover:bg-[#EFE5D2]"
          >
            <X className="h-4 w-4" />
            返回街区
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-2.5 border-b border-[#E5D9C5] bg-[#FAF4E8] px-5 py-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] px-3 py-2">
            <div className="text-[10px] text-[#7D6D5E]">当前现金</div>
            <div className="mt-0.5 font-mono text-sm font-black text-[#2A7B4F]">
              ¥{town.cash.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] px-3 py-2">
            <div className="text-[10px] text-[#7D6D5E]">街区总资产</div>
            <div className="mt-0.5 font-mono text-sm font-black text-[#3A2D22]">
              ¥{Math.round(town.netWorth).toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] px-3 py-2">
            <div className="text-[10px] text-[#7D6D5E]">今日预计营收</div>
            <div className="mt-0.5 font-mono text-sm font-black text-[#2A7B4F]">
              +¥{town.analysis.totalExpectedRevenue.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] px-3 py-2">
            <div className="text-[10px] text-[#7D6D5E]">日租与工资</div>
            <div className="mt-0.5 font-mono text-sm font-black text-[#B8453B]">
              -¥{town.analysis.totalDailyCost.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] px-3 py-2">
            <div className="flex items-center gap-1 text-[10px] text-[#7D6D5E]">
              <TrendingUp className="h-3 w-3 text-[#2A7B4F]" />
              预计日净赚
            </div>
            <div
              className={`mt-0.5 font-mono text-sm font-black ${
                town.analysis.totalExpectedProfit >= 0
                  ? "text-[#2A7B4F]"
                  : "text-[#B8453B]"
              }`}
            >
              {town.analysis.totalExpectedProfit >= 0
                ? `+¥${town.analysis.totalExpectedProfit.toLocaleString()}`
                : `-¥${Math.abs(town.analysis.totalExpectedProfit).toLocaleString()}`}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] px-3 py-2">
            <div className="flex items-center gap-1 text-[10px] text-[#7D6D5E]">
              <Users className="h-3 w-3 text-[#4B779E]" />
              游客 / 庆典券
            </div>
            <div className="mt-0.5 font-mono text-sm font-black text-[#3C6E96]">
              {town.analysis.totalVisitors}人 ·{" "}
              <span className="text-[#9C6514]">{festivalTokens}券</span>
            </div>
          </div>
        </div>

        {/* Per-Shop Live List with Quick Controls */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {shops.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4C2A5] bg-[#FAF4E8] py-10 text-center text-xs text-[#7D6D5E]">
              街区还没有营业店铺，先在底部建筑栏选择一家店铺摆在步行街旁吧！
            </div>
          ) : (
            shops.map((cell) => {
              const def = TILES[cell.kind!];
              const stageName = getBuildingStageName(cell.kind!, cell.level);
              const costTotal = cell.dailyRent + cell.dailyWages;
              const hireCost = cell.staff < 3 ? 350 * cell.staff : null;
              const upCost =
                cell.level < def.maxLevel
                  ? Math.round(def.buildCost * Math.pow(1.45, cell.level))
                  : null;

              const moodClass =
                cell.mood === "未通道路" || cell.mood === "偏贵"
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : cell.mood === "排队拥挤"
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : cell.mood === "旺铺"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-[#DFD1BA] bg-[#F7F0E2] text-[#5B4D40]";

              return (
                <div
                  key={cell.cellIndex}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD1BA] bg-[#FAF4E8] p-3 text-xs transition hover:border-[#9E8262]"
                >
                  {/* Left: Icon, Stage Name, Mood, Combos */}
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      onFocusCell(cell.cellIndex);
                      onClose();
                    }}
                    className="flex min-w-[210px] items-center gap-2.5 text-left"
                  >
                    <TownThumbIcon kind={cell.kind!} size={48} />
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-[#3A2D22]">
                          {stageName}
                        </span>
                        <span className="rounded bg-[#F6E4BA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#7C5012]">
                          Lv.{cell.level}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${moodClass}`}
                        >
                          {cell.mood}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#6E5E4F]">
                        <span>
                          来客{" "}
                          <strong className="font-mono text-[#3A2D22]">
                            {cell.projectedCustomers}
                          </strong>{" "}
                          / 上限 {cell.capacity}
                        </span>
                        <span>·</span>
                        <span>店员 {cell.staff}/3</span>
                        {cell.comboTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-[#EAF7ED] px-1.5 py-0.5 text-[10px] font-bold text-[#246334]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>

                  {/* Middle: Money Breakdown */}
                  <div className="flex items-center gap-3 rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] px-3 py-1.5 font-mono">
                    {liveShopEarned[cell.cellIndex] > 0 && (
                      <>
                        <div>
                          <div className="text-[10px] font-sans text-[#15803D]">
                            实时已收
                          </div>
                          <div className="font-black text-[#15803D]">
                            +¥{liveShopEarned[cell.cellIndex]}
                          </div>
                        </div>
                        <div className="h-6 w-px bg-[#E5D7BF]" />
                      </>
                    )}
                    <div>
                      <div className="text-[10px] font-sans text-[#7D6D5E]">
                        预计营收
                      </div>
                      <div className="font-bold text-[#2A7B4F]">
                        +¥{cell.projectedRevenue}
                      </div>
                    </div>
                    <div className="h-6 w-px bg-[#E5D7BF]" />
                    <div>
                      <div className="text-[10px] font-sans text-[#7D6D5E]">
                        成本
                      </div>
                      <div className="font-bold text-[#B8453B]">
                        -¥{costTotal}
                      </div>
                    </div>
                    <div className="h-6 w-px bg-[#E5D7BF]" />
                    <div>
                      <div className="text-[10px] font-sans text-[#7D6D5E]">
                        净赚
                      </div>
                      <div
                        className={`font-black ${
                          cell.projectedProfit >= 0
                            ? "text-[#2A7B4F]"
                            : "text-[#B8453B]"
                        }`}
                      >
                        {cell.projectedProfit >= 0
                          ? `+¥${cell.projectedProfit}`
                          : `-¥${Math.abs(cell.projectedProfit)}`}
                      </div>
                    </div>
                  </div>

                  {/* Right: Quick Pricing + Hire + Upgrade */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex rounded-xl border border-[#DFD1BA] bg-[#FFFBF2] p-0.5">
                      {(["budget", "standard", "premium"] as PricingTier[]).map(
                        (tier) => (
                          <button
                            key={tier}
                            disabled={busy}
                            onClick={() => {
                              sfx.click();
                              onAction({
                                action: "set_pricing",
                                cellIndex: cell.cellIndex,
                                pricing: tier,
                              });
                            }}
                            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                              cell.pricing === tier
                                ? "bg-[#F7E2B2] text-[#4A3310]"
                                : "text-[#7D6D5E] hover:bg-[#F5ECDC]"
                            }`}
                          >
                            {PRICING_TIERS[tier].label.slice(0, 2)}
                          </button>
                        )
                      )}
                    </div>

                    {hireCost !== null ? (
                      <button
                        disabled={busy || town.cash < hireCost}
                        onClick={() => {
                          sfx.click();
                          onAction({
                            action: "hire_staff",
                            cellIndex: cell.cellIndex,
                          });
                        }}
                        className="flex items-center gap-1 rounded-xl border border-[#3E6E92] bg-[#DCEEFB] px-2.5 py-1.5 text-[11px] font-bold text-[#224A68] disabled:opacity-45"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        招人 ¥{hireCost}
                      </button>
                    ) : (
                      <span className="rounded-xl bg-[#EAF7ED] px-2 py-1 text-[10.5px] font-bold text-[#246334]">
                        满编
                      </span>
                    )}

                    {upCost !== null ? (
                      <button
                        disabled={busy || town.cash < upCost}
                        onClick={() => {
                          sfx.build();
                          onAction({
                            action: "build",
                            cellIndex: cell.cellIndex,
                            kind: cell.kind,
                          });
                        }}
                        className="flex items-center gap-1 rounded-xl border border-[#A66B14] bg-[#F7BD4A] px-2.5 py-1.5 text-[11px] font-black text-[#3A2405] disabled:opacity-45"
                      >
                        <ArrowUpCircle className="h-3.5 w-3.5" />
                        Lv.{cell.level + 1} ¥{upCost}
                      </button>
                    ) : (
                      <span className="rounded-xl bg-[#FFF6DF] px-2 py-1 text-[10.5px] font-black text-[#8C5B12]">
                        旗舰★★★
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {landmarks.length > 0 && (
            <div className="pt-2">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#5B4D40]">
                <Coins className="h-3.5 w-3.5 text-[#9C6514]" />
                景观与地标建筑（{landmarks.length}）
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {landmarks.map((lm) => {
                  const def = TILES[lm.kind!];
                  return (
                    <div
                      key={lm.cellIndex}
                      className="flex items-center justify-between rounded-xl border border-[#DFD1BA] bg-[#FAF4E8] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <TownThumbIcon kind={lm.kind!} size={36} />
                        <div>
                          <div className="font-bold text-[#3A2D22]">
                            {def.name}
                          </div>
                          <div className="text-[10px] text-[#6E5E4F]">
                            引流 +{def.visitorAttraction} 人 · 日租 ¥{def.dailyRent}
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-[#EAF7ED] px-1.5 py-0.5 text-[10px] font-bold text-[#246334]">
                        生效中
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
