import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  buildOrUpgradeCell,
  collectLiveSales,
  demolishCell,
  expandLand,
  getFullGameSnapshot,
  hireStaff,
  launchFireworksFestival,
  moveOrSwapCell,
  requestEmergencyLoan,
  resolveTownEvent,
  setCellPricing,
  settleBusinessDay,
  unlockMonumentLandmark,
  unlockOrEquipTownTheme,
} from "@/lib/game-engine";
import type { PricingTier, TileKind, TownThemeId } from "@/lib/game-config";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "请先进入商店街再执行操作" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const action = String(body.action || "");
    let result: unknown = null;

    switch (action) {
      case "build":
        result = buildOrUpgradeCell({
          userId: user.id,
          cellIndex: Number(body.cellIndex),
          kind: body.kind as TileKind,
        });
        break;
      case "demolish":
        result = demolishCell(user.id, Number(body.cellIndex));
        break;
      case "move":
        result = moveOrSwapCell(
          user.id,
          Number(body.fromIndex),
          Number(body.toIndex)
        );
        break;
      case "collect_live_sales":
        result = collectLiveSales(user.id, Number(body.amount));
        break;
      case "hire_staff":
        result = hireStaff(user.id, Number(body.cellIndex));
        break;
      case "set_pricing":
        setCellPricing(
          user.id,
          Number(body.cellIndex),
          body.pricing as PricingTier
        );
        break;
      case "expand_land":
        result = expandLand(user.id, Boolean(body.useCredits));
        break;
      case "settle_day":
        result = settleBusinessDay(user.id);
        break;
      case "resolve_event":
        result = resolveTownEvent(user.id, String(body.choiceId));
        break;
      case "emergency_loan":
        result = requestEmergencyLoan(user.id);
        break;
      case "festival_fireworks":
        result = launchFireworksFestival(user.id);
        break;
      case "unlock_monument":
        result = unlockMonumentLandmark(user.id);
        break;
      case "unlock_theme":
        result = unlockOrEquipTownTheme(user.id, body.themeId as TownThemeId);
        break;
      default:
        return NextResponse.json(
          { ok: false, error: `未知操作: ${action}` },
          { status: 400 }
        );
    }

    return NextResponse.json({
      ok: true,
      result,
      snapshot: getFullGameSnapshot(user.id),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "操作失败",
      },
      { status: 400 }
    );
  }
}
