"use client";

import React, { useState } from "react";
import { LogOut, ShieldCheck, User, X } from "lucide-react";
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

  async function switchToFounderDemo() {
    sfx.click();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account: "founder@aetherport.io",
          password: "admin123",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "切换失败");
      sfx.cycle();
      await onSuccess();
      onClose();
    } catch (err) {
      sfx.alert();
      setError(err instanceof Error ? err.message : "切换失败");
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2F2A26]/45 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md space-y-4 rounded-3xl border-2 border-[#2F2A26] bg-[#FFFDF7] p-6 shadow-[0_8px_0_#C7B8A0]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-3">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-amber-700" />
            <h3 className="text-sm font-black text-[#2F2A26]">镇长存档与账号切换</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[#6B6258] hover:bg-[#EFE6D6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-[#D8C8AE] bg-[#FAF4E8] p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#6B6258]">当前存档：</span>
            <span className="font-bold text-[#2F2A26]">
              {currentUser.username}{" "}
              {isGuest && (
                <span className="ml-1 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] text-sky-800">
                  游客存档
                </span>
              )}
              {currentUser.role === "admin" && (
                <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">
                  创始人权限
                </span>
              )}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={switchToFounderDemo}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#2F2A26] bg-emerald-500 py-2.5 text-xs font-black text-white shadow-[0_3px_0_#2F2A26] transition hover:brightness-105 disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          一键切换「创始人演示账号」（查看营收大盘）
        </button>

        <div className="grid grid-cols-2 rounded-xl border border-[#D8C8AE] bg-[#FAF4E8] p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-lg py-1.5 font-bold ${
              mode === "login"
                ? "bg-[#FFFDF7] text-[#2F2A26] shadow-sm"
                : "text-[#786E62]"
            }`}
          >
            登录账号
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-lg py-1.5 font-bold ${
              mode === "register"
                ? "bg-amber-200 text-[#2F2A26]"
                : "text-[#786E62]"
            }`}
          >
            注册永久存档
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
              className="w-full rounded-xl border-2 border-[#D8C8AE] bg-white px-3 py-2 text-[#2F2A26] outline-none focus:border-[#2F2A26]"
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="镇长昵称"
                  className="w-full rounded-xl border-2 border-[#D8C8AE] bg-white px-3 py-2 text-[#2F2A26] outline-none focus:border-[#2F2A26]"
                />
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="商店街名号"
                  className="w-full rounded-xl border-2 border-[#D8C8AE] bg-white px-3 py-2 text-[#2F2A26] outline-none focus:border-[#2F2A26]"
                />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="电子邮箱"
                className="w-full rounded-xl border-2 border-[#D8C8AE] bg-white px-3 py-2 text-[#2F2A26] outline-none focus:border-[#2F2A26]"
              />
            </>
          )}
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="密码（至少 6 位）"
            className="w-full rounded-xl border-2 border-[#D8C8AE] bg-white px-3 py-2 text-[#2F2A26] outline-none focus:border-[#2F2A26]"
          />
          {error && (
            <div className="rounded-xl border border-rose-400 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl border-2 border-[#2F2A26] bg-[#F59E0B] py-2.5 font-black text-[#2F2A26] shadow-[0_3px_0_#2F2A26] disabled:opacity-50"
          >
            {loading ? "处理中..." : mode === "login" ? "登录并载入街区" : "注册并开街"}
          </button>
        </form>

        <div className="border-t border-[#E5D9C5] pt-3">
          <button
            type="button"
            disabled={loading}
            onClick={resetNewGuest}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8C8AE] py-2 text-[11px] font-bold text-[#6B6258] hover:bg-[#FAF4E8]"
          >
            <LogOut className="h-3.5 w-3.5" />
            重新开启一局全新商店街
          </button>
        </div>
      </div>
    </div>
  );
}
