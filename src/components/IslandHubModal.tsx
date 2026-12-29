"use client";

import React, { useState } from "react";
import {
  Check,
  Compass,
  Lock,
  MessageSquareHeart,
  Navigation,
  Sparkles,
  X,
} from "lucide-react";
import {
  ISLAND_ORDER,
  ISLANDS,
  LAND_TIERS,
  type IslandId,
} from "@/lib/game-config";
import type { TownDTO } from "./types";
import { sfx } from "@/lib/sfx";

const ISLAND_BANNER_IMG: Record<IslandId, string> = {
  sunlit_main: "./town/bg-sunlit_main.jpg",
  sakura_onsen: "./town/bg-sakura_onsen.jpg",
  golden_harbor: "./town/bg-golden_harbor.jpg",
};

export function IslandHubModal({
  town,
  festivalTokens,
  busy = false,
  onSwitchIsland,
  onUnlockIsland,
  onUpdateProfile,
  onClose,
}: {
  town: TownDTO;
  festivalTokens: number;
  busy?: boolean;
  onSwitchIsland: (islandId: IslandId) => void;
  onUnlockIsland: (islandId: IslandId, useCredits: boolean) => void;
  onUpdateProfile: (name: string, motto: string) => void;
  onClose: () => void;
}) {
  const [nameInput, setNameInput] = useState(town.name);
  const [mottoInput, setMottoInput] = useState(
    town.motto || "海风晴空，好店常开！"
  );

  const unlockedCount = town.islands.filter((i) => i.unlocked).length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#2D2218]/45 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#8E7559] bg-[#FFFBF2] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5D9C5] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#0284C7]" />
            <h3 className="text-base font-black text-[#3A2D22]">
              晴空群岛航线 · 多岛屿扩建版图
            </h3>
            <span className="rounded-md bg-[#E0F2FE] px-2 py-0.5 text-[11px] font-bold text-[#0369A1]">
              已开发 {unlockedCount} / {ISLAND_ORDER.length} 座岛屿
            </span>
          </div>
          <button
            onClick={onClose}
            className="flex items-center gap-1 rounded-xl border border-[#D4C2A5] bg-[#F7F0E2] px-3 py-1.5 text-xs font-bold text-[#3A2D22] hover:bg-[#EFE5D2]"
          >
            <X className="h-4 w-4" />
            返回当前岛
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <p className="text-xs text-[#6E5E4F]">
            每座海岛拥有<strong>独立 10×10 规划地块、专属地形光影与商业加成</strong>；所有已开发岛屿每天营业结算都会自动汇总收益，助你打造群岛商业帝国！
          </p>

          <div className="grid gap-3.5 md:grid-cols-3">
            {ISLAND_ORDER.map((id) => {
              const spec = ISLANDS[id];
              const summary = town.islands.find((i) => i.id === id);
              const unlocked = Boolean(summary?.unlocked);
              const isCurrent = town.activeIsland === id;
              const tierInfo = LAND_TIERS[summary?.landTier ?? 0] || LAND_TIERS[0];

              return (
                <div
                  key={id}
                  className={`flex flex-col overflow-hidden rounded-2xl border transition ${
                    isCurrent
                      ? "border-[#0284C7] bg-[#F4FAFF] ring-2 ring-sky-200"
                      : unlocked
                      ? "border-[#DFD1BA] bg-[#FAF4E8]"
                      : "border-[#E5D9C5] bg-[#F7F1E6]/85"
                  }`}
                >
                  {/* Visual 3D Cinema Island Atmosphere Banner */}
                  <div
                    className="relative flex h-28 flex-col justify-between bg-cover bg-center p-3"
                    style={{
                      backgroundImage: `linear-gradient(to bottom, rgba(20,25,38,0.12), rgba(20,25,38,0.48)), url(${ISLAND_BANNER_IMG[id]})`,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-black text-[#3A2D22] shadow-sm">
                        {spec.buffTitle}
                      </span>
                      {isCurrent ? (
                        <span className="flex items-center gap-0.5 rounded-full bg-[#0284C7] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                          <Check className="h-3 w-3" />
                          当前所在
                        </span>
                      ) : unlocked ? (
                        <span className="rounded-full bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                          已开发
                        </span>
                      ) : (
                        <span className="flex items-center gap-0.5 rounded-full bg-[#241B14]/75 px-2 py-0.5 text-[10px] font-bold text-white">
                          <Lock className="h-2.5 w-2.5" />
                          待开辟
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-black text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                        {summary?.name || spec.name}
                      </div>
                      <div className="text-[10.5px] font-semibold text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.55)]">
                        {spec.subtitle}
                      </div>
                    </div>
                  </div>

                  {/* Card Details & Actions */}
                  <div className="flex flex-1 flex-col justify-between space-y-3 p-3.5 text-xs">
                    <div className="space-y-2">
                      <p className="text-[11px] leading-relaxed text-[#5B4D40]">
                        {spec.buffDesc}
                      </p>

                      {unlocked && summary && (
                        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5D7BF] bg-[#FFFBF2] p-2 text-[11px]">
                          <div>
                            <div className="text-[10px] text-[#7D6D5E]">地块规模</div>
                            <div className="font-bold text-[#3A2D22]">
                              {tierInfo.name.replace("初始街区 ", "").replace("扩建商圈 ", "").replace("都会全岛 ", "")}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#7D6D5E]">
                              {summary.shopCount} 店日净
                            </div>
                            <div className="font-mono font-black text-[#2A7B4F]">
                              {summary.projectedProfit >= 0
                                ? `+¥${summary.projectedProfit}`
                                : `-¥${Math.abs(summary.projectedProfit)}`}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {unlocked ? (
                      <button
                        disabled={busy || isCurrent}
                        onClick={() => {
                          sfx.cycle();
                          onSwitchIsland(id);
                          onClose();
                        }}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-black transition ${
                          isCurrent
                            ? "border border-[#BAE6FD] bg-[#E0F2FE] text-[#0369A1]"
                            : "border border-[#0284C7] bg-[#0EA5E9] text-white shadow-sm hover:brightness-105"
                        }`}
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        {isCurrent ? "正在本岛经营" : "扬帆切到此岛"}
                      </button>
                    ) : (
                      <div className="space-y-1.5">
                        <button
                          disabled={busy || town.cash < spec.unlockCash}
                          onClick={() => {
                            sfx.cycle();
                            onUnlockIsland(id, false);
                            onClose();
                          }}
                          className="w-full rounded-xl border border-[#1E613B] bg-[#2F8554] py-2 text-xs font-black text-white shadow-sm disabled:opacity-45"
                        >
                          现金开辟 ¥{spec.unlockCash.toLocaleString()}
                        </button>
                        <button
                          disabled={busy || festivalTokens < spec.unlockCredits}
                          onClick={() => {
                            sfx.cycle();
                            onUnlockIsland(id, true);
                            onClose();
                          }}
                          className="flex w-full items-center justify-center gap-1 rounded-xl border border-[#A66B14] bg-[#F5BA46] py-1.5 text-[11px] font-black text-[#3A2405] disabled:opacity-45"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          庆典券开辟 ({spec.unlockCredits} 券)
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Custom Town Name & Welcome Motto */}
          <div className="rounded-2xl border border-[#DFD1BA] bg-[#FAF4E8] p-4 text-xs">
            <div className="mb-2.5 flex items-center gap-1.5 font-black text-[#3A2D22]">
              <MessageSquareHeart className="h-4 w-4 text-rose-500" />
              当前岛屿名牌 & 迎宾标语（点击游客互动时，游客会喊出你的专属标语！）
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sfx.click();
                onUpdateProfile(nameInput, mottoInput);
              }}
              className="grid gap-2.5 sm:grid-cols-12"
            >
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={14}
                placeholder="自定义当前岛屿名称..."
                className="rounded-xl border border-[#D4C2A5] bg-white px-3 py-2 text-xs font-bold text-[#3A2D22] outline-none focus:border-[#0284C7] sm:col-span-4"
              />
              <input
                type="text"
                value={mottoInput}
                onChange={(e) => setMottoInput(e.target.value)}
                maxLength={24}
                placeholder="写一句街区迎宾标语..."
                className="rounded-xl border border-[#D4C2A5] bg-white px-3 py-2 text-xs text-[#3A2D22] outline-none focus:border-[#0284C7] sm:col-span-6"
              />
              <button
                type="submit"
                disabled={busy || !nameInput.trim()}
                className="rounded-xl border border-[#8C6226] bg-[#F5BA46] px-3 py-2 text-xs font-black text-[#3A2405] hover:brightness-105 disabled:opacity-45 sm:col-span-2"
              >
                保存铭牌
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
