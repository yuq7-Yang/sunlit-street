"use client";

import React, { useState } from "react";
import {
  Coins,
  CreditCard,
  Landmark,
  Palette,
  Receipt,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  CREDIT_SERVICES,
  TOWN_THEMES,
  type TownThemeId,
} from "@/lib/game-config";
import type { CreditPackageDTO, GameSnapshot } from "./types";
import { sfx } from "@/lib/sfx";

interface CheckoutSessionDTO {
  orderId: string;
  packageId: string;
  packageName: string;
  amountCents: number;
  currency: string;
  creditsToGrant: number;
  provider: string;
  sandboxConfirmUrl: string;
  webhookSignature: string;
}

export function TownStorePanel({
  snapshot,
  busy,
  onAction,
  onRefresh,
}: {
  snapshot: GameSnapshot;
  busy: boolean;
  onAction: (payload: Record<string, unknown>) => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const town = snapshot.town!;
  const user = snapshot.user!;
  const [checkout, setCheckout] = useState<CheckoutSessionDTO | null>(null);
  const [paying, setPaying] = useState(false);
  const [payMessage, setPayMessage] = useState<string | null>(null);

  async function startCheckout(pkg: CreditPackageDTO) {
    sfx.click();
    setPayMessage(null);
    setPaying(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId: pkg.id, provider: "sandbox" }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "下单失败");
      setCheckout(data.checkout);
    } catch (err) {
      sfx.alert();
      setPayMessage(err instanceof Error ? err.message : "下单失败");
    } finally {
      setPaying(false);
    }
  }

  async function confirmSandboxWebhook() {
    if (!checkout) return;
    setPaying(true);
    setPayMessage(null);
    try {
      const rawBody = JSON.stringify({
        orderId: checkout.orderId,
        event: "payment.succeeded",
      });
      const res = await fetch(checkout.sandboxConfirmUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-aether-signature": checkout.webhookSignature,
        },
        body: rawBody,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "入账失败");
      sfx.coin();
      setPayMessage(
        `充值成功！订单 ${data.orderId} 已通过签名校验，到账 +${data.creditsGranted} 点券（余额 ${data.newBalance}）。`
      );
      setCheckout(null);
      await onRefresh();
    } catch (err) {
      sfx.alert();
      setPayMessage(err instanceof Error ? err.message : "回调失败");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Town Special Items & Themes */}
      <div className="space-y-4 rounded-2xl border-2 border-[#2F2A26] bg-[#FAF4E8] p-5 lg:col-span-5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-black text-[#2F2A26]">
            <Sparkles className="h-4 w-4 text-amber-600" />
            街区庆典与限定建筑
          </h3>
          <span className="rounded-lg bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-800">
            余额 {user.credits} 点券
          </span>
        </div>

        <div className="space-y-3 text-xs">
          <div className="rounded-xl border-2 border-[#D8C8AE] bg-[#FFFDF7] p-3.5">
            <div className="flex items-center justify-between font-bold text-[#2F2A26]">
              <span>{CREDIT_SERVICES.festival_fireworks.name}</span>
              <span className="font-mono text-amber-700">5 点券</span>
            </div>
            <p className="mt-1 text-[11px] text-[#6B6258]">
              {CREDIT_SERVICES.festival_fireworks.description}
            </p>
            <button
              disabled={busy || town.festivalActive || user.credits < 5}
              onClick={() => {
                sfx.coin();
                onAction({ action: "festival_fireworks" });
              }}
              className="mt-2.5 w-full rounded-xl border-2 border-[#2F2A26] bg-[#E06D53] py-2 font-black text-white shadow-[0_3px_0_#2F2A26] transition hover:brightness-105 active:translate-y-0.5 disabled:opacity-45"
            >
              {town.festivalActive ? "烟花祭进行中" : "5 点券燃放晴空烟花祭"}
            </button>
          </div>

          <div className="rounded-xl border-2 border-[#D8C8AE] bg-[#FFFDF7] p-3.5">
            <div className="flex items-center justify-between font-bold text-[#2F2A26]">
              <span className="flex items-center gap-1.5">
                <Landmark className="h-4 w-4 text-amber-600" />
                {CREDIT_SERVICES.unlock_monument.name}
              </span>
              <span className="font-mono text-amber-700">15 点券</span>
            </div>
            <p className="mt-1 text-[11px] text-[#6B6258]">
              {CREDIT_SERVICES.unlock_monument.description}
            </p>
            <button
              disabled={busy || town.monumentUnlocked || user.credits < 15}
              onClick={() => {
                sfx.build();
                onAction({ action: "unlock_monument" });
              }}
              className="mt-2.5 w-full rounded-xl border-2 border-[#2F2A26] bg-[#F59E0B] py-2 font-black text-[#2F2A26] shadow-[0_3px_0_#2F2A26] transition hover:brightness-105 disabled:opacity-45"
            >
              {town.monumentUnlocked ? "已解锁（底部建筑栏可建造）" : "15 点券永久解锁"}
            </button>
          </div>

          <div className="rounded-xl border-2 border-[#D8C8AE] bg-[#FFFDF7] p-3.5">
            <div className="flex items-center justify-between font-bold text-[#2F2A26]">
              <span className="flex items-center gap-1.5">
                <Palette className="h-4 w-4 text-emerald-700" />
                限定天色氛围主题
              </span>
              <span className="font-mono text-amber-700">15 点券/款</span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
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
                    className={`rounded-xl border-2 px-2 py-2 text-center text-[11px] font-bold transition ${
                      active
                        ? "border-[#2F2A26] bg-amber-200 text-[#2F2A26]"
                        : "border-[#D8C8AE] bg-[#FAF4E8] text-[#574F47] hover:border-[#2F2A26]"
                    }`}
                  >
                    <div>{def.name.replace("（默认）", "")}</div>
                    <div className="mt-0.5 text-[10px] font-normal text-[#786E62]">
                      {active ? "当前" : owned ? "切换" : "15点"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Credit Top-Up Packages & Sandbox Payment Gateway */}
      <div className="space-y-4 rounded-2xl border border-[#D8C8AE] bg-[#FFFDF7] p-5 lg:col-span-7">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-black text-[#3A2D22]">
            <CreditCard className="h-4 w-4 text-[#2A7B4F]" />
            点券补给
          </h3>
          <p className="mt-0.5 text-xs text-[#6E5E4F]">
            用于燃放烟花祭、特许扩地与解锁限定钟楼、天色主题。
          </p>
        </div>

        {payMessage && (
          <div className="rounded-xl border-2 border-emerald-600 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
            {payMessage}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          {snapshot.packages.map((pkg, idx) => (
            <div
              key={pkg.id}
              className={`flex flex-col justify-between rounded-2xl border-2 p-4 ${
                idx === 1
                  ? "border-[#2F2A26] bg-amber-50 shadow-[0_4px_0_#D8C8AE]"
                  : "border-[#D8C8AE] bg-[#FAF4E8]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#2F2A26]">
                    {pkg.name}
                  </span>
                  {pkg.badge && (
                    <span className="rounded-md bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                      {pkg.badge}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-black text-[#2F2A26]">
                    {pkg.credits_amount}
                  </span>
                  {pkg.bonus_credits > 0 && (
                    <span className="font-mono text-xs font-bold text-emerald-700">
                      +{pkg.bonus_credits} 赠
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] text-[#6B6258]">
                  {pkg.tagline}
                </p>
              </div>
              <button
                disabled={paying}
                onClick={() => startCheckout(pkg)}
                className="mt-4 w-full rounded-xl border-2 border-[#2F2A26] bg-[#F59E0B] py-2 text-xs font-black text-[#2F2A26] shadow-[0_3px_0_#2F2A26] hover:brightness-105 disabled:opacity-50"
              >
                ${(pkg.price_cents / 100).toFixed(2)} 立即充值
              </button>
            </div>
          ))}
        </div>

        {checkout && (
          <div className="rounded-2xl border-2 border-emerald-700 bg-emerald-50 p-4 text-xs">
            <div className="flex items-center justify-between font-bold text-emerald-950">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4" />
                订单已创建：{checkout.orderId}
              </span>
              <span className="font-mono">
                ${(checkout.amountCents / 100).toFixed(2)} →{" "}
                {checkout.creditsToGrant} 点券
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                disabled={paying}
                onClick={confirmSandboxWebhook}
                className="rounded-xl border border-[#1E613B] bg-[#2F8554] px-4 py-2 font-bold text-white shadow-sm disabled:opacity-50"
              >
                {paying ? "正在入账..." : "确认支付并立即到账"}
              </button>
              <button
                onClick={() => setCheckout(null)}
                className="rounded-xl border border-[#D8C8AE] bg-white px-3 py-2 font-semibold text-[#5B4D40]"
              >
                取消
              </button>
              <span className="ml-auto text-[10px] text-emerald-800/75">
                本地测试通道
              </span>
            </div>
          </div>
        )}

        <div className="grid gap-4 pt-1 md:grid-cols-2">
          <div className="rounded-xl border border-[#D8C8AE] bg-[#FAF4E8] p-3">
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#2F2A26]">
              <Coins className="h-3.5 w-3.5 text-amber-600" />
              点券变动流水
            </h4>
            <div className="max-h-36 space-y-1.5 overflow-y-auto text-[11px]">
              {snapshot.creditLedger?.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-lg bg-[#FFFDF7] px-2.5 py-1.5"
                >
                  <span className="truncate pr-2 text-[#574F47]">
                    {l.description}
                  </span>
                  <span
                    className={`shrink-0 font-mono font-bold ${
                      l.delta >= 0 ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {l.delta >= 0 ? `+${l.delta}` : l.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#D8C8AE] bg-[#FAF4E8] p-3">
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#2F2A26]">
              <Receipt className="h-3.5 w-3.5 text-sky-700" />
              我的充值订单
            </h4>
            <div className="max-h-36 space-y-1.5 overflow-y-auto text-[11px]">
              {snapshot.orders && snapshot.orders.length > 0 ? (
                snapshot.orders.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-lg bg-[#FFFDF7] px-2.5 py-1.5"
                  >
                    <span className="truncate text-[#2F2A26]">
                      {o.package_name || o.package_id}
                    </span>
                    <span className="font-mono font-bold text-emerald-700">
                      ${(o.amount_cents / 100).toFixed(2)} ·{" "}
                      {o.status === "paid" ? "已入账" : "待支付"}
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-5 text-center text-[#8C8175]">
                  暂无充值订单
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
