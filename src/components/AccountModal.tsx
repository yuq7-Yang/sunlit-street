"use client";

import React, { useState } from "react";
import { LogOut, ShieldCheck, User, X } from "lucide-react";
import { detectTapCapabilities, taptapBridge } from "@/lib/taptap-bridge";
import { sfx } from "@/lib/sfx";

export function AccountModal({
  currentUser,
  onClose,
  onSuccess,
}: {
  currentUser: {
    username: string;
    email: string;
    role: "player" | "admin";
  };
  onClose: () => void;
  onSuccess: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [account, setAccount] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isGuest = currentUser.email.endsWith("@sunlit.local");
  const isTapTap = currentUser.email.endsWith("@taptap.openid");
  const tapCaps = detectTapCapabilities();

  async function handleTapTapOneClickLogin() {
    sfx.click();
    setLoading(true);
    setError(null);
    try {
      const res = await taptapBridge.loginWithTapTap("/api/auth/taptap");
      if (!res.ok) {
        throw new Error(res.error || "TapTap 一键登录失败");
      }
      sfx.cycle();
      await onSuccess();
      onClose();
    } catch (err) {
      sfx.alert();
      setError(err instanceof Error ? err.message : "TapTap 一键登录失败");
    } finally {
      setLoading(false);
    }
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    sfx.click();
    setLoading(true);
    setError(null);
    try {
      const url = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { account, password }
          : { username, email, companyName, password };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "操作失败");
      sfx.cycle();
      await onSuccess();
      onClose();
    } catch (err) {
      sfx.alert();
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setLoading(false);
    }
  }

  async function resetNewGuest() {
    sfx.click();
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await fetch("/api/auth/guest", { method: "POST" });
      await onSuccess();
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2218]/45 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md space-y-4 rounded-2xl border border-[#8E7559] bg-[#FFFBF2] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-3">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[#9C6514]" />
            <h3 className="text-sm font-black text-[#3A2D22]">账号与独立存档</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[#7A6A5B] hover:bg-[#EFE6D6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1 rounded-xl border border-[#DFD1BA] bg-[#F7F0E2] p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#6E5E4F]">当前登录账号</span>
            <span className="font-bold text-[#3A2D22]">
              {currentUser.username}
              {isTapTap && (
                <span className="ml-1.5 rounded bg-[#DDF5F3] px-1.5 py-0.5 text-[10px] font-bold text-[#0E7C74]">
                  TapTap 官方账号
                </span>
              )}
              {isGuest && (
                <span className="ml-1.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] text-sky-800">
                  游客独立存档
                </span>
              )}
            </span>
          </div>
          <p className="text-[11px] text-[#7D6D5E]">
            不同账号之间的街区布局、资金、成就与账本完全独立隔离，互不影响。
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleTapTapOneClickLogin}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#0E8F85] bg-[#15C5CE] py-2.5 text-xs font-black text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          {tapCaps.login
            ? "TapTap 官方一键登录"
            : "TapTap 官方一键登录（需在 TapTap 客户端内打开）"}
        </button>

        <div className="grid grid-cols-2 rounded-xl border border-[#DFD1BA] bg-[#F7F0E2] p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-lg py-1.5 font-bold ${
              mode === "login"
                ? "bg-[#FFFBF2] text-[#3A2D22] shadow-sm"
                : "text-[#7D6D5E]"
            }`}
          >
            切换已有账号
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-lg py-1.5 font-bold ${
              mode === "register"
                ? "bg-[#F7E2B2] text-[#3A2405]"
                : "text-[#7D6D5E]"
            }`}
          >
            新建独立账号
          </button>
        </div>

        <form onSubmit={submitAuth} className="space-y-3 text-xs">
          {mode === "login" ? (
            <input
              type="text"
              required
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder="邮箱或昵称"
              className="w-full rounded-xl border border-[#D4C2A5] bg-white px-3 py-2 text-[#3A2D22] outline-none focus:border-[#8E7559]"
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="店主昵称"
                  className="w-full rounded-xl border border-[#D4C2A5] bg-white px-3 py-2 text-[#3A2D22] outline-none focus:border-[#8E7559]"
                />
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="商店街名号"
                  className="w-full rounded-xl border border-[#D4C2A5] bg-white px-3 py-2 text-[#3A2D22] outline-none focus:border-[#8E7559]"
                />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="电子邮箱"
                className="w-full rounded-xl border border-[#D4C2A5] bg-white px-3 py-2 text-[#3A2D22] outline-none focus:border-[#8E7559]"
              />
            </>
          )}
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="密码（至少 6 位）"
            className="w-full rounded-xl border border-[#D4C2A5] bg-white px-3 py-2 text-[#3A2D22] outline-none focus:border-[#8E7559]"
          />
          {error && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl border border-[#A66B14] bg-gradient-to-b from-[#F7BD4A] to-[#E29A21] py-2.5 font-black text-[#3A2405] shadow-sm disabled:opacity-50"
          >
            {loading
              ? "处理中..."
              : mode === "login"
              ? "登录并切换存档"
              : "注册并开启独立街区"}
          </button>
        </form>

        <div className="border-t border-[#E5D9C5] pt-3">
          <button
            type="button"
            disabled={loading}
            onClick={resetNewGuest}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4C2A5] py-2 text-[11px] font-bold text-[#6E5E4F] hover:bg-[#F7F0E2]"
          >
            <LogOut className="h-3.5 w-3.5" />
            退出当前账号并新开一局游客街区
          </button>
        </div>
      </div>
    </div>
  );
}
