import { NextResponse } from "next/server";
import { createSession, findOrCreateTapTapPlayer } from "@/lib/auth";
import { getFullGameSnapshot } from "@/lib/game-engine";

// Official TapTap H5 / Mini Game auth.code2Session endpoint
// Exchanges client `tap.login()` code for persistent `openid` server-side.
// Security: `session_key` is NEVER sent back to the client.
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = String(body?.code || "").trim();
    const nickName =
      typeof body?.nickName === "string" ? body.nickName.trim() : undefined;

    if (!code) {
      return NextResponse.json(
        { ok: false, error: "缺少 TapTap 登录凭证 code" },
        { status: 400 }
      );
    }

    const appId = process.env.TAPTAP_MINIAPP_ID;
    const appSecret = process.env.TAPTAP_MINIAPP_SECRET;
    if (!appId || !appSecret) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "服务端尚未配置 TAPTAP_MINIAPP_ID / TAPTAP_MINIAPP_SECRET 环境变量",
        },
        { status: 503 }
      );
    }

    const qs = new URLSearchParams({
      appid: appId,
      secret: appSecret,
      js_code: code,
      grant_type: "authorization_code",
    });

    const tapRes = await fetch(
      `https://cloud-miniapp.tapapis.cn/auth/v1/jscode2session?${qs.toString()}`,
      { method: "GET", cache: "no-store" }
    );
    const tapData = (await tapRes.json()) as {
      errcode?: number;
      errmsg?: string;
      openid?: string;
      unionid?: string;
    };

    if (tapData.errcode !== 0 || !tapData.openid) {
      return NextResponse.json(
        {
          ok: false,
          error: tapData.errmsg || "TapTap 登录凭证校验失败",
          errcode: tapData.errcode,
        },
        { status: 401 }
      );
    }

    const user = findOrCreateTapTapPlayer({
      openId: tapData.openid,
      nickName,
    });
    await createSession(user.id);

    return NextResponse.json({
      ok: true,
      openId: tapData.openid,
      user,
      snapshot: { authenticated: true, ...getFullGameSnapshot(user.id) },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "TapTap 登录失败",
      },
      { status: 500 }
    );
  }
}
