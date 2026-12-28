import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, withTransaction, createStarterTownGrid } from "./db";
import type { TownThemeId } from "./game-config";

const SESSION_COOKIE_NAME = "sunlit_session";
const SESSION_TTL_DAYS = 14;

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: "player" | "admin";
  credits: number;
  activeTheme: TownThemeId;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 86400 * 1000);

  const db = getDb();
  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).run(tokenHash, userId, expires.toISOString(), now.toISOString());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires,
    secure: process.env.COOKIE_SECURE === "true",
  });
  return token;
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const db = getDb();
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(
      hashToken(token)
    );
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.email, u.role, u.credits, u.active_theme, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(hashToken(token)) as
    | {
        id: string;
        username: string;
        email: string;
        role: "player" | "admin";
        credits: number;
        active_theme: TownThemeId;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(
      hashToken(token)
    );
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    credits: row.credits,
    activeTheme: row.active_theme,
  };
}

export function registerNewPlayer(params: {
  username: string;
  email: string;
  password: string;
  companyName: string;
}): AuthUser {
  const username = params.username.trim();
  const email = params.email.trim().toLowerCase();
  const townName = params.companyName.trim() || `${username}的晴空街`;

  if (username.length < 2 || username.length > 24) {
    throw new Error("昵称长度需在 2~24 个字符之间");
  }
  if (!email.includes("@") || email.length < 5) {
    throw new Error("请输入有效的电子邮箱");
  }
  if (params.password.length < 6) {
    throw new Error("密码至少需要 6 位字符");
  }

  return withTransaction((db) => {
    const dup = db
      .prepare("SELECT id FROM users WHERE email = ? OR username = ?")
      .get(email, username);
    if (dup) {
      throw new Error("该昵称或邮箱已被注册");
    }

    const userId = `usr_${crypto.randomBytes(8).toString("hex")}`;
    const townId = `twn_${crypto.randomBytes(8).toString("hex")}`;
    const now = new Date().toISOString();
    const initialCredits = 50;

    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, role, credits, active_theme, created_at)
       VALUES (?, ?, ?, ?, 'player', ?, 'daylight', ?)`
    ).run(
      userId,
      username,
      email,
      hashPassword(params.password),
      initialCredits,
      now
    );

    db.prepare(
      `INSERT INTO towns (id, user_id, name, day, cash, reputation, weather, land_tier, festival_active, monument_unlocked, grid_json, completed_milestones_json, unlocked_themes_json, net_worth, updated_at)
       VALUES (?, ?, ?, 1, 4200, 65, 'sunny', 0, 0, 0, ?, '[]', '["daylight"]', 7200, ?)`
    ).run(townId, userId, townName, JSON.stringify(createStarterTownGrid()), now);

    db.prepare(
      `INSERT INTO credit_ledger (id, user_id, delta, balance_after, reason_code, description, ref_id, created_at)
       VALUES (?, ?, ?, ?, 'signup_grant', '新任镇长建街赠送点券', NULL, ?)`
    ).run(
      `led_${crypto.randomBytes(8).toString("hex")}`,
      userId,
      initialCredits,
      initialCredits,
      now
    );

    return {
      id: userId,
      username,
      email,
      role: "player",
      credits: initialCredits,
      activeTheme: "daylight",
    };
  });
}

export function authenticatePlayer(
  emailOrUser: string,
  password: string
): AuthUser {
  const key = emailOrUser.trim().toLowerCase();
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, username, email, password_hash, role, credits, active_theme
       FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?`
    )
    .get(key, key) as
    | {
        id: string;
        username: string;
        email: string;
        password_hash: string;
        role: "player" | "admin";
        credits: number;
        active_theme: TownThemeId;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new Error("账号或密码不正确");
  }

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    credits: row.credits,
    activeTheme: row.active_theme,
  };
}
