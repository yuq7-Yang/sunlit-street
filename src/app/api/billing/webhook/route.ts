import { NextResponse } from "next/server";
import { fulfillPaidOrder, verifyWebhookSignature } from "@/lib/payment";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-aether-signature");

    if (!verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { ok: false, error: "支付回调签名验证失败" },
        { status: 403 }
      );
    }

    const payload = JSON.parse(rawBody) as {
      orderId?: string;
      event?: string;
      providerRef?: string;
    };

    if (!payload.orderId || payload.event !== "payment.succeeded") {
      return NextResponse.json(
        { ok: false, error: "无效的支付事件载荷" },
        { status: 400 }
      );
    }

    const result = fulfillPaidOrder({
      orderId: payload.orderId,
      providerRef: payload.providerRef,
    });

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "支付回调入账失败",
      },
      { status: 400 }
    );
  }
}
