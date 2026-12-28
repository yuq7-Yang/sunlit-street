import { NextResponse } from "next/server";
import { authenticatePlayer, createSession } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const user = authenticatePlayer(
      String(body.account || ""),
      String(body.password || "")
    );
    await createSession(user.id);
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "登录失败" },
      { status: 400 }
    );
  }
}
