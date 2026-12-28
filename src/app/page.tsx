"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { GameSnapshot } from "@/components/types";
import { GameWorkspace } from "@/components/GameWorkspace";

async function fetchOrProvisionGame(): Promise<GameSnapshot> {
  const res = await fetch("/api/game/state", { cache: "no-store" });
  const data = (await res.json()) as GameSnapshot;
  if (data.authenticated) {
    return data;
  }
  const guestRes = await fetch("/api/auth/guest", { method: "POST" });
  const guestData = await guestRes.json();
  if (!guestRes.ok || !guestData.ok) {
    throw new Error(guestData.error || "街区初始化失败");
  }
  return guestData.snapshot as GameSnapshot;
}

export default function HomePage() {
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      const next = await fetchOrProvisionGame();
      setSnapshot(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "无法连接服务器");
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchOrProvisionGame()
      .then((next) => {
        if (active) {
          setSnapshot(next);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "无法连接服务器");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-[#E0F2FE] text-sm font-bold text-rose-700">
        <div>{error}</div>
        <button
          onClick={() => {
            setError(null);
            loadState();
          }}
          className="rounded-xl border-2 border-[#2F2A26] bg-amber-400 px-4 py-2 text-xs font-black text-[#2F2A26]"
        >
          重试进入
        </button>
      </div>
    );
  }

  if (!snapshot?.authenticated) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#7DD3FC] to-[#E0F2FE]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#2F2A26] border-t-amber-400" />
        <div className="text-xs font-black tracking-widest text-[#2F2A26]">
          正在铺设晴空商店街...
        </div>
      </div>
    );
  }

  return <GameWorkspace snapshot={snapshot} onRefresh={loadState} />;
}
