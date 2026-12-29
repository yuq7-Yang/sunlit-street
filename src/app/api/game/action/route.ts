import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  buildOrUpgradeCell,
  claimFishingHaul,
  claimInteractReward,
  collectLiveSales,
  demolishCell,
  dispatchFishingVoyage,
  expandLand,
  getFullGameSnapshot,
  hireStaff,
  launchFireworksFestival,
  likeRivalTown,
  moveOrSwapCell,
  requestEmergencyLoan,
  resolveTownEvent,
  setCellPricing,
  settleBusinessDay,
  switchIsland,
  unlockIsland,
  unlockMonumentLandmark,
  unlockOrEquipTownTheme,
  updateTownProfile,
  upgradeFishingBoat,
} from "@/lib/game-engine";
import type {
  FishingGroundId,
  IslandId,
  PricingTier,
  TileKind,
  TownThemeId,
} from "@/lib/game-config";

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
      case "unlock_island":
        result = unlockIsland(
          user.id,
          body.islandId as IslandId,
          Boolean(body.useCredits)
        );
        break;
      case "switch_island":
        result = switchIsland(user.id, body.islandId as IslandId);
        break;
      case "interact_reward":
        result = claimInteractReward(user.id, {
          kind: String(body.kind || "tourist"),
          cashDelta: Number(body.cashDelta || 0),
          repDelta: Number(body.repDelta || 0),
          creditDelta: Number(body.creditDelta || 0),
          label: String(body.label || ""),
        });
        break;
      case "update_town_profile":
        result = updateTownProfile(
          user.id,
          String(body.name || ""),
          String(body.motto || "")
        );
        break;
      case "like_rival_town":
        result = likeRivalTown(user.id, String(body.targetKey || ""));
        break;
      case "dispatch_fishing":
        result = dispatchFishingVoyage(
          user.id,
          body.groundId as FishingGroundId
        );
        break;
      case "claim_fishing":
        result = claimFishingHaul(user.id, Number(body.skillBonusPct || 0));
        break;
      case "upgrade_fishing_boat":
        result = upgradeFishingBoat(user.id);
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
