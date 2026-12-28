import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getFullGameSnapshot } from "@/lib/game-engine";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      const db = getDb();
      const packages = db
        .prepare(
          "SELECT * FROM credit_packages WHERE active = 1 ORDER BY price_cents ASC"
        )
        .all();
      const leaderboard = db
        .prepare(
          `SELECT t.name as town_name, u.username, t.day, t.reputation, t.net_worth, t.land_tier
           FROM towns t JOIN users u ON u.id = t.user_id
           ORDER BY t.net_worth DESC LIMIT 10`
        )
        .all();
      return NextResponse.json({
        authenticated: false,
        packages,
        leaderboard,
      });
    }

    return NextResponse.json({
      authenticated: true,
      ...getFullGameSnapshot(user.id),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "读取存档失败",
      },
      { status: 500 }
    );
  }
}
