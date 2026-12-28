import { NextResponse } from "next/server";
import { createSession, registerNewPlayer } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const user = registerNewPlayer({
      username: String(body.username || ""),
      email: String(body.email || ""),
      password: String(body.password || ""),
      companyName: String(body.companyName || ""),
    });
    await createSession(user.id);
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "注册失败" },
      { status: 400 }
    );
  }
}
