"use client";

import React from "react";
import { Landmark, Palette, Sparkles, Ticket } from "lucide-react";
import {
  CREDIT_SERVICES,
  TOWN_THEMES,
  type TownThemeId,
} from "@/lib/game-config";
import type { GameSnapshot } from "./types";
import { sfx } from "@/lib/sfx";

export function TownStorePanel({
  snapshot,
  busy,
  onAction,
}: {
  snapshot: GameSnapshot;
  busy: boolean;
  onAction: (payload: Record<string, unknown>) => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const town = snapshot.town!;
  const user = snapshot.user!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFD1BA] bg-[#F7F0E2] px-4 py-3 text-xs">
        <div className="text-[#5B4D40]">
          纯玩法免费获取：每次营业结算、完成街区目标与事件均可积累庆典券，无任何充值付费入口。
        </div>
        <span className="flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 font-mono font-bold text-amber-900">
          <Ticket className="h-3.5 w-3.5 text-amber-600" />
          拥有 {user.credits} 庆典券
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-3 text-xs">
        <div className="flex flex-col justify-between rounded-2xl border border-[#DFD1BA] bg-[#FAF4E8] p-4">
          <div>
            <div className="flex items-center justify-between font-bold text-[#3A2D22]">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#C4821A]" />
                {CREDIT_SERVICES.festival_fireworks.name}
              </span>
              <span className="font-mono text-amber-800">5 券</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#6E5E4F]">
              {CREDIT_SERVICES.festival_fireworks.description}
            </p>
          </div>
          <button
            disabled={busy || town.festivalActive || user.credits < 5}
            onClick={() => {
              sfx.coin();
              onAction({ action: "festival_fireworks" });
            }}
            className="mt-4 w-full rounded-xl bg-[#D96548] py-2 font-black text-white shadow-sm hover:brightness-105 disabled:opacity-45"
          >
            {town.festivalActive ? "烟花祭进行中" : "5 券燃放晴空烟花祭"}
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#DFD1BA] bg-[#FAF4E8] p-4">
          <div>
            <div className="flex items-center justify-between font-bold text-[#3A2D22]">
              <span className="flex items-center gap-1.5">
                <Landmark className="h-4 w-4 text-[#C4821A]" />
                {CREDIT_SERVICES.unlock_monument.name}
              </span>
              <span className="font-mono text-amber-800">15 券</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#6E5E4F]">
              {CREDIT_SERVICES.unlock_monument.description}
            </p>
          </div>
          <button
            disabled={busy || town.monumentUnlocked || user.credits < 15}
            onClick={() => {
              sfx.build();
              onAction({ action: "unlock_monument" });
            }}
            className="mt-4 w-full rounded-xl bg-[#E8A32C] py-2 font-black text-[#3A2405] shadow-sm hover:brightness-105 disabled:opacity-45"
          >
            {town.monumentUnlocked ? "已解锁（底部建筑栏可摆放）" : "15 券永久解锁"}
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#DFD1BA] bg-[#FAF4E8] p-4">
          <div>
            <div className="flex items-center justify-between font-bold text-[#3A2D22]">
              <span className="flex items-center gap-1.5">
                <Palette className="h-4 w-4 text-[#2A7B4F]" />
                限定天色氛围
              </span>
              <span className="font-mono text-amber-800">15 券/款</span>
            </div>
            <p className="mt-1.5 text-[#6E5E4F]">
              切换不同时段与季节的晴空浮岛光影。
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {(Object.keys(TOWN_THEMES) as TownThemeId[]).map((tid) => {
              const def = TOWN_THEMES[tid];
              const owned = town.unlockedThemes.includes(tid);
              const active = user.activeTheme === tid;
              return (
                <button
                  key={tid}
                  disabled={busy || (!owned && user.credits < 15)}
                  onClick={() => {
                    sfx.click();
                    onAction({ action: "unlock_theme", themeId: tid });
                  }}
                  className={`rounded-xl border px-1.5 py-2 text-center text-[11px] font-bold transition ${
                    active
                      ? "border-[#8C6226] bg-[#F7E2B2] text-[#4A3310]"
                      : "border-[#D8C8AE] bg-[#FFFBF2] text-[#5B4D40] hover:border-[#8C6226]"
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
      </div>
    </div>
  );
}
