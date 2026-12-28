import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "请先登录" },
        { status: 401 }
      );
    }
    if (user.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "仅管理员/创始人账号可查看全站商业营收大盘" },
        { status: 403 }
      );
    }

    const db = getDb();

    const userStats = db
      .prepare(
        `SELECT
           COUNT(*) as total_users,
           SUM(credits) as circulating_credits
         FROM users`
      )
      .get() as { total_users: number; circulating_credits: number };

    const revenueStats = db
      .prepare(
        `SELECT
           COUNT(*) as paid_orders,
           COUNT(DISTINCT user_id) as paying_users,
           COALESCE(SUM(amount_cents), 0) as total_gmv_cents,
           COALESCE(SUM(credits_to_grant), 0) as total_credits_sold
         FROM orders
         WHERE status = 'paid'`
      )
      .get() as {
      paid_orders: number;
      paying_users: number;
      total_gmv_cents: number;
      total_credits_sold: number;
    };

    const consumptionByReason = db
      .prepare(
        `SELECT
           reason_code,
           COUNT(*) as tx_count,
           ABS(SUM(delta)) as total_credits_spent
         FROM credit_ledger
         WHERE delta < 0
         GROUP BY reason_code
         ORDER BY total_credits_spent DESC`
      )
      .all();

    const packageBreakdown = db
      .prepare(
        `SELECT
           p.id,
           p.name,
           p.price_cents,
           COUNT(o.id) as orders_count,
           COALESCE(SUM(o.amount_cents), 0) as revenue_cents
         FROM credit_packages p
         LEFT JOIN orders o ON o.package_id = p.id AND o.status = 'paid'
         GROUP BY p.id
         ORDER BY revenue_cents DESC`
      )
      .all();

    const recentPaidOrders = db
      .prepare(
        `SELECT
           o.id,
           u.username,
           u.email,
           p.name as package_name,
           o.amount_cents,
           o.currency,
           o.credits_to_grant,
           o.provider,
           o.status,
           o.paid_at,
           o.created_at
         FROM orders o
         JOIN users u ON u.id = o.user_id
         LEFT JOIN credit_packages p ON p.id = o.package_id
         ORDER BY o.created_at DESC
         LIMIT 20`
      )
      .all();

    return NextResponse.json({
      ok: true,
      metrics: {
        totalUsers: userStats.total_users,
        circulatingCredits: userStats.circulating_credits,
        paidOrders: revenueStats.paid_orders,
        payingUsers: revenueStats.paying_users,
        conversionRatePct: userStats.total_users
          ? Number(
              ((revenueStats.paying_users / userStats.total_users) * 100).toFixed(
                1
              )
            )
          : 0,
        totalGmvUsd: Number((revenueStats.total_gmv_cents / 100).toFixed(2)),
        arpuUsd: revenueStats.paying_users
          ? Number(
              (
                revenueStats.total_gmv_cents /
                100 /
                revenueStats.paying_users
              ).toFixed(2)
            )
          : 0,
        totalCreditsSold: revenueStats.total_credits_sold,
        consumptionByReason,
        packageBreakdown,
        recentPaidOrders,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "加载营收看板失败",
      },
      { status: 500 }
    );
  }
}
