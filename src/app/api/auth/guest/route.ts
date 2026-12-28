import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSession,
  getCurrentUser,
  registerNewPlayer,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getFullGameSnapshot } from "@/lib/game-engine";

const NATURAL_TOWNS = [
  "晴空一番街",
  "南风银杏街",
  "青石花巷",
  "白鹭海滨街",
  "望海钟楼街",
  "梧桐商店街",
  "向阳坡商街",
  "秋水石板街",
];

const NATURAL_OWNERS = [
  "晴空店主",
  "花巷掌柜",
  "海滨店主",
  "小城掌柜",
  "梧桐店主",
  "南风老板",
  "石板街主",
  "向阳店主",
];

export async function POST() {
  try {
    const existing = await getCurrentUser();
    if (existing) {
      return NextResponse.json({
        ok: true,
        user: existing,
        snapshot: { authenticated: true, ...getFullGameSnapshot(existing.id) },
      });
    }

    const db = getDb();
    const uid = crypto.randomBytes(4).toString("hex");
    const countRow = db
      .prepare("SELECT COUNT(*) as cnt FROM users")
      .get() as { cnt: number };
    const idx = countRow.cnt % NATURAL_TOWNS.length;
    const round = Math.floor(countRow.cnt / NATURAL_TOWNS.length);

    let username =
      round === 0 ? NATURAL_OWNERS[idx] : `${NATURAL_OWNERS[idx]}${round + 1}`;
    // Guarantee uniqueness if an older account already used that nickname
    const taken = db
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(username);
    if (taken) {
      username = `${NATURAL_OWNERS[idx]}${Math.floor(10 + Math.random() * 89)}`;
    }

    const companyName = NATURAL_TOWNS[idx];

    const user = registerNewPlayer({
      username,
      email: `guest_${uid}@sunlit.local`,
      password: crypto.randomBytes(12).toString("hex"),
      companyName,
    });
    await createSession(user.id);

    return NextResponse.json({
      ok: true,
      user,
      snapshot: { authenticated: true, ...getFullGameSnapshot(user.id) },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "开街失败",
      },
      { status: 500 }
    );
  }
}
