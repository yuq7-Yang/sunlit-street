import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createCheckoutOrder, type PaymentProviderName } from "@/lib/payment";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "请先登录后再发起充值订单" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const packageId = String(body.packageId || "");
    const provider = (body.provider || "sandbox") as PaymentProviderName;

    const session = createCheckoutOrder({
      userId: user.id,
      packageId,
      provider,
    });

    return NextResponse.json({
      ok: true,
      checkout: session,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "创建支付订单失败",
      },
      { status: 400 }
    );
  }
}
