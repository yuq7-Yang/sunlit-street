"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, DollarSign, RefreshCw, TrendingUp, Users } from "lucide-react";

interface AdminMetrics {
  totalUsers: number;
  circulatingCredits: number;
  paidOrders: number;
  payingUsers: number;
  conversionRatePct: number;
  totalGmvUsd: number;
  arpuUsd: number;
  totalCreditsSold: number;
  consumptionByReason: {
    reason_code: string;
    tx_count: number;
    total_credits_spent: number;
  }[];
  packageBreakdown: {
    id: string;
    name: string;
    price_cents: number;
    orders_count: number;
    revenue_cents: number;
  }[];
  recentPaidOrders: {
    id: string;
    username: string;
    email: string;
    package_name: string;
    amount_cents: number;
    credits_to_grant: number;
    provider: string;
    status: string;
    created_at: string;
  }[];
}

const REASON_LABELS: Record<string, string> = {
  festival_fireworks: "晴空烟花祭庆典",
  fast_expand: "特许土地扩建令",
  unlock_monument: "晴空黄金钟楼地标",
  unlock_theme: "限定天色氛围主题",
};

export function RevenueDashboardPanel() {
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    const res = await fetch("/api/admin/metrics", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "加载失败");
    return data.metrics as AdminMetrics;
  };

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const m = await fetchMetrics();
      setMetrics(m);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchMetrics()
      .then((m) => {
        if (active) {
          setMetrics(m);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "加载失败");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
        正在汇总 SQLite 实时营收与订单流水...
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-300">
        {error || "无法读取营收数据"}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <BarChart3 className="h-5 w-5 text-emerald-400" />
            创始人商业营收与运营大盘（Founder Revenue Console）
          </h2>
          <p className="text-xs text-slate-400">
            所有数据实时聚合自 orders、credit_ledger 与 users 数据库事务表。
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          刷新数据
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>累计充值 GMV</span>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-300">
            ${metrics.totalGmvUsd.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            已成交 {metrics.paidOrders} 笔 · 售出 {metrics.totalCreditsSold} Credits
          </div>
        </div>

        <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>付费用户 & 转化率</span>
            <Users className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300">
            {metrics.conversionRatePct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {metrics.payingUsers} 位付费用户 / 共 {metrics.totalUsers} 注册用户
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>付费用户 ARPU</span>
            <TrendingUp className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300">
            ${metrics.arpuUsd.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            按量付费多套餐分层驱动
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>全服流通 Credits</span>
            <BarChart3 className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-violet-300">
            {metrics.circulatingCredits}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            待消费点数池（潜在复购空间）
          </div>
        </div>
      </div>

      {/* Breakdown Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <h3 className="mb-3 text-sm font-semibold text-white">
            SKU 套餐营收分布
          </h3>
          <div className="space-y-2.5 text-xs">
            {metrics.packageBreakdown.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5"
              >
                <div>
                  <div className="font-semibold text-white">{p.name}</div>
                  <div className="text-[11px] text-slate-500">
                    单价 ${(p.price_cents / 100).toFixed(2)} · 成交{" "}
                    {p.orders_count} 单
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-emerald-300">
                  ${(p.revenue_cents / 100).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <h3 className="mb-3 text-sm font-semibold text-white">
            按量付费点数消耗热点（玩家意愿分布）
          </h3>
          {metrics.consumptionByReason.length > 0 ? (
            <div className="space-y-2.5 text-xs">
              {metrics.consumptionByReason.map((c) => (
                <div
                  key={c.reason_code}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5"
                >
                  <div>
                    <div className="font-semibold text-slate-200">
                      {REASON_LABELS[c.reason_code] || c.reason_code}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      累计触发 {c.tx_count} 次
                    </div>
                  </div>
                  <span className="font-mono font-bold text-amber-300">
                    {c.total_credits_spent} Credits
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-6 text-center text-xs text-slate-500">
              暂无点券消费记录（在庆典商店开启烟花祭、扩地或解锁钟楼后即可在此查看）
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="mb-3 text-sm font-semibold text-white">
          全站最近充值订单流水
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">订单号</th>
                <th className="py-2 px-3">用户</th>
                <th className="py-2 px-3">套餐</th>
                <th className="py-2 px-3">金额</th>
                <th className="py-2 px-3">Credits</th>
                <th className="py-2 px-3">渠道</th>
                <th className="py-2 pl-3 text-right">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {metrics.recentPaidOrders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 pr-3 font-mono text-slate-300">
                    {o.id}
                  </td>
                  <td className="py-2.5 px-3 text-slate-200">{o.username}</td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {o.package_name}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-emerald-300">
                    ${(o.amount_cents / 100).toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-amber-300">
                    +{o.credits_to_grant}
                  </td>
                  <td className="py-2.5 px-3 uppercase text-slate-400">
                    {o.provider}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        o.status === "paid"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
